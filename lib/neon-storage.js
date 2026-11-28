import { Files } from "files-sdk";
import { neon } from "files-sdk/neon";

const BUCKET = "uploads";

export function isStorageConfigured() {
  return Boolean(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_ENDPOINT_URL_S3);
}

function getFiles() {
  return new Files({ adapter: neon({ bucket: BUCKET }) });
}

export function objectKey(name) {
  const safe = String(name || "document")
    .replace(/[^\p{L}\p{N}._-]+/gu, "-")
    .slice(0, 80);
  return `docs/${Date.now()}-${safe || "document"}`;
}

export async function putObject(key, buffer, contentType) {
  const files = getFiles();
  await files.upload(key, buffer, { contentType: contentType || "application/octet-stream" });
  return key;
}

export async function deleteObject(key) {
  if (!key || !isStorageConfigured()) return;
  await getFiles().delete(key);
}

export async function objectExists(key) {
  if (!key || !isStorageConfigured()) return false;
  return getFiles().exists(key);
}
