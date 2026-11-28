import { PutBucketCorsCommand, PutObjectCommand, GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Files } from "files-sdk";
import { neon } from "files-sdk/neon";

const BUCKET = "uploads";

function getS3() {
  return new S3Client({
    forcePathStyle: true,
    region: process.env.AWS_REGION || "us-east-2",
    endpoint: process.env.AWS_ENDPOINT_URL_S3,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
  });
}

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

let corsReady = false;

export async function ensureUploadCors() {
  if (corsReady || !isStorageConfigured()) return;
  try {
    await getS3().send(
      new PutBucketCorsCommand({
        Bucket: BUCKET,
        CORSConfiguration: {
          CORSRules: [
            {
              AllowedHeaders: ["*"],
              AllowedMethods: ["GET", "PUT", "HEAD"],
              AllowedOrigins: ["*"],
              ExposeHeaders: ["ETag", "Location"],
              MaxAgeSeconds: 3600,
            },
          ],
        },
      })
    );
    corsReady = true;
  } catch (error) {
    console.error("bucket cors failed", error);
  }
}

export async function signedPutUrl(key, contentType) {
  await ensureUploadCors();
  return getSignedUrl(
    getS3(),
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      ContentType: contentType || "application/octet-stream",
    }),
    { expiresIn: 600 }
  );
}

export async function getObjectBuffer(key) {
  const response = await getS3().send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
  const bytes = await response.Body?.transformToByteArray();
  return Buffer.from(bytes || []);
}
