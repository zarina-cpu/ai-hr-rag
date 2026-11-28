import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { google } from "googleapis";

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive";

export function isDriveConfigured() {
  return Boolean(
    process.env.GOOGLE_OAUTH_REFRESH_TOKEN ||
      process.env.GOOGLE_SERVICE_ACCOUNT_JSON ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS ||
      existsSync(path.join(process.cwd(), "google-service-account.json"))
  );
}

export function loadServiceAccount() {
  if (process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
    const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON.trim();
    if (raw.startsWith("{")) return JSON.parse(raw);
    if (existsSync(raw)) return JSON.parse(readFileSync(raw, "utf8"));
  }
  const file =
    process.env.GOOGLE_APPLICATION_CREDENTIALS ||
    path.join(process.cwd(), "google-service-account.json");
  if (!existsSync(file)) {
    throw new Error("NO_DRIVE_CREDENTIALS");
  }
  return JSON.parse(readFileSync(file, "utf8"));
}

function serviceAccountAuth(subject) {
  const credentials = loadServiceAccount();
  if (subject) {
    return new google.auth.JWT({
      email: credentials.client_email,
      key: credentials.private_key,
      scopes: [DRIVE_SCOPE],
      subject,
    });
  }
  return new google.auth.GoogleAuth({
    credentials,
    scopes: [DRIVE_SCOPE],
  });
}

function oauthAuth(refreshToken) {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  if (!clientId || !clientSecret || !refreshToken) return null;
  const auth = new google.auth.OAuth2(clientId, clientSecret);
  auth.setCredentials({ refresh_token: refreshToken });
  return auth;
}

export function getDriveClient(options = {}) {
  const oauth = oauthAuth(options.refreshToken || process.env.GOOGLE_OAUTH_REFRESH_TOKEN);
  const auth = oauth || serviceAccountAuth(options.subject);
  return google.drive({ version: "v3", auth });
}

export async function getDriveWriteClient(folderId) {
  const oauth = oauthAuth(process.env.GOOGLE_OAUTH_REFRESH_TOKEN);
  if (oauth) {
    return { drive: google.drive({ version: "v3", auth: oauth }), mode: "oauth" };
  }

  const readDrive = getDriveClient();
  let driveId;
  let ownerEmail = process.env.GOOGLE_DRIVE_OWNER_EMAIL || "";
  if (folderId) {
    try {
      const { data } = await readDrive.files.get({
        fileId: folderId,
        fields: "id, driveId, owners(emailAddress)",
        supportsAllDrives: true,
      });
      driveId = data.driveId || undefined;
      ownerEmail = ownerEmail || data.owners?.[0]?.emailAddress || "";
    } catch {
      driveId = undefined;
    }
  }

  if (driveId) {
    return { drive: readDrive, mode: "shared", driveId };
  }

  if (ownerEmail) {
    try {
      const userDrive = getDriveClient({ subject: ownerEmail });
      await userDrive.about.get({ fields: "user(emailAddress)" });
      return { drive: userDrive, mode: "impersonate", driveId };
    } catch {
      return { drive: readDrive, mode: "service", driveId, ownerEmail };
    }
  }

  return { drive: readDrive, mode: "service", driveId };
}
