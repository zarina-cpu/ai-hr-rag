import { Readable } from "node:stream";
import { getDriveClient } from "./google-auth.js";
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
  return reason === "storageQuotaExceeded" || /storage quota|storageQuotaExceeded/i.test(message);
}

async function folderContext(drive, folderId) {
  if (!folderId) return { parents: undefined, driveId: undefined };
  try {
    const { data } = await drive.files.get({
      fileId: folderId,
      fields: "id, driveId",
      supportsAllDrives: true,
    });
    return { parents: [folderId], driveId: data.driveId || undefined };
  } catch {
    return { parents: [folderId], driveId: undefined };
  }
}

export async function uploadDriveBuffer({ name, mimeType, buffer, folderId }) {
  const drive = getDriveClient();
  const { parents, driveId } = await folderContext(drive, folderId);
  const sourceMime = mimeType || "application/octet-stream";
  const extra = { supportsAllDrives: true, ...(driveId ? { driveId } : {}) };

  async function create(requestBody) {
    const response = await drive.files.create({
      requestBody,
      media: {
        mimeType: sourceMime,
        body: Readable.from(buffer),
      },
      fields: "id,name,mimeType,modifiedTime",
      ...extra,
    });
    return response.data;
  }

  try {
    return await create({ name, parents });
  } catch (error) {
    if (isDriveQuotaError(error)) throw error;
    if (error?.code !== 403 && error?.status !== 403) throw error;
    const nativeMime =
      /\.xlsx$/i.test(name) || /spreadsheet|excel/i.test(sourceMime)
        ? OFFICE_MIME.GSHEET
        : OFFICE_MIME.GDOC;
    return create({ name, parents, mimeType: nativeMime });
  }
}

export async function trashDriveFile(fileId) {
  const drive = getDriveClient();
  await drive.files.update({
    fileId,
    requestBody: { trashed: true },
    supportsAllDrives: true,
  });
}

export function isDriveWriteDenied(error) {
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
