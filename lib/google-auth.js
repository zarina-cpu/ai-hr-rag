import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { google } from "googleapis";

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive";

export function isDriveConfigured() {
  return Boolean(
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

export function getDriveClient() {
  const credentials = loadServiceAccount();
  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: [DRIVE_SCOPE],
  });
  return google.drive({ version: "v3", auth });
}
