import { Readable } from "node:stream";
import { getDriveClient, getDriveWriteClient } from "./google-auth.js";
import { OFFICE_MIME, isDriveDocument } from "./parse-office.js";

async function listPage(drive, q) {
  const files = [];
  let pageToken;
  do {
    const response = await drive.files.list({
      q,
      fields: "nextPageToken, files(id, name, mimeType, modifiedTime, md5Checksum)",
      pageSize: 100,
      pageToken,
      supportsAllDrives: true,
      includeItemsFromAllDrives: true,
    });
    files.push(...(response.data.files || []));
    pageToken = response.data.nextPageToken;
  } while (pageToken);
  return files.filter((file) => isDriveDocument(file));
}

export async function listDriveFiles(folderId) {
  const drive = getDriveClient();
  if (folderId) {
    return listPage(drive, `'${folderId}' in parents and trashed = false`);
  }
  return listPage(drive, "trashed = false");
}

async function downloadBinary(drive, fileId) {
  const response = await drive.files.get(
    { fileId, alt: "media", supportsAllDrives: true },
    { responseType: "arraybuffer" }
  );
  return Buffer.from(response.data);
}

async function exportBinary(drive, fileId, mimeType) {
  const response = await drive.files.export(
    { fileId, mimeType },
    { responseType: "arraybuffer" }
  );
  return Buffer.from(response.data);
}

export async function downloadDriveFile(file) {
  const drive = getDriveClient();
  if (file.mimeType === OFFICE_MIME.GDOC) {
    return exportBinary(drive, file.id, OFFICE_MIME.DOC_MIME);
  }
  if (file.mimeType === OFFICE_MIME.GSHEET) {
    return exportBinary(drive, file.id, OFFICE_MIME.SHEET_MIME);
  }
  return downloadBinary(drive, file.id);
}

function driveErrorInfo(error) {
  const data = error?.response?.data?.error;
  return {
    status: error?.code || error?.status || error?.response?.status,
    message: String(data?.message || error?.message || ""),
    reason: String(data?.errors?.[0]?.reason || error?.errors?.[0]?.reason || ""),
  };
}

export function isDriveQuotaError(error) {
  const { message, reason } = driveErrorInfo(error);
  return (
    message === "DRIVE_SA_QUOTA" ||
    reason === "storageQuotaExceeded" ||
    /storage quota|storageQuotaExceeded|DRIVE_SA_QUOTA/i.test(message)
  );
}

export async function uploadDriveBuffer({ name, mimeType, buffer, folderId }) {
  const { drive, mode, driveId } = await getDriveWriteClient(folderId);
  if (mode === "service" && !driveId) {
    const error = new Error("DRIVE_SA_QUOTA");
    error.code = 403;
    error.status = 403;
    throw error;
  }

  const sourceMime = mimeType || "application/octet-stream";
  const parents = folderId ? [folderId] : undefined;
  const extra = { supportsAllDrives: true, ...(driveId ? { driveId } : {}) };

  const response = await drive.files.create({
    requestBody: { name, parents },
    media: {
      mimeType: sourceMime,
      body: Readable.from(buffer),
    },
    fields: "id,name,mimeType,modifiedTime",
    ...extra,
  });
  return response.data;
}

export async function trashDriveFile(fileId) {
  const { drive, mode, driveId } = await getDriveWriteClient(process.env.GOOGLE_DRIVE_FOLDER_ID);
  if (mode === "service" && !driveId) {
    const error = new Error("DRIVE_SA_QUOTA");
    error.code = 403;
    throw error;
  }
  await drive.files.update({
    fileId,
    requestBody: { trashed: true },
    supportsAllDrives: true,
  });
}

export function isDriveWriteDenied(error) {
  if (String(error?.message) === "DRIVE_SA_QUOTA") return true;
  if (isDriveQuotaError(error)) return true;
  const { status, message } = driveErrorInfo(error);
  return status === 403 || /insufficient|permission|forbidden/i.test(message);
}

export function fingerprint(files) {
  return files
    .map((file) => `${file.id}:${file.modifiedTime}`)
    .sort()
    .join("|");
}
