import { readFileSync } from "node:fs";
import { google } from "googleapis";

const credentials = JSON.parse(readFileSync("google-service-account.json", "utf8"));
const auth = new google.auth.GoogleAuth({
  credentials,
  scopes: ["https://www.googleapis.com/auth/drive.readonly"],
});
const drive = google.drive({ version: "v3", auth });
const file = await drive.files.get({
  fileId: "1ne-d1ZFW7Eil6Fx3i-bcPxsssc8kVMDH",
  fields: "id,name,parents",
  supportsAllDrives: true,
});
console.log(JSON.stringify(file.data, null, 2));
if (file.data.parents?.[0]) {
  const folder = await drive.files.get({
    fileId: file.data.parents[0],
    fields: "id,name",
    supportsAllDrives: true,
  });
  console.log("FOLDER", JSON.stringify(folder.data, null, 2));
}
