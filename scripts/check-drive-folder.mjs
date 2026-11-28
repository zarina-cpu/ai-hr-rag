import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

function loadDotEnv() {
  for (const name of [".env.local", ".env"]) {
    const file = path.join(process.cwd(), name);
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (!match) continue;
      const value = match[2].replace(/^["']|["']$/g, "");
      if (!process.env[match[1]]) process.env[match[1]] = value;
    }
  }
}

loadDotEnv();

const { getDriveClient } = await import("../lib/google-auth.js");
const { listDriveFiles } = await import("../lib/google-drive.js");

const id = process.env.GOOGLE_DRIVE_FOLDER_ID;
const drive = getDriveClient();

try {
  const meta = await drive.files.get({
    fileId: id,
    fields: "id,name,mimeType",
    supportsAllDrives: true,
  });
  console.log(`FOLDER_OK ${meta.data.name}`);
} catch (error) {
  console.log(`FOLDER_ERR ${error.code || error.status} ${error.message}`);
}

const files = await listDriveFiles(id);
console.log(`FILES ${files.length}`);
for (const file of files) {
  console.log(`- ${file.name}`);
}
