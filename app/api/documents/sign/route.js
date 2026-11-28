import { NextResponse } from "next/server";
import { MAX_UPLOAD_BYTES } from "@/lib/paths.js";
import { isStorageConfigured, objectKey, signedPutUrl } from "@/lib/neon-storage.js";

export const runtime = "nodejs";

export async function POST(request) {
  if (!isStorageConfigured()) {
    return NextResponse.json({ error: "storage_missing", direct: true }, { status: 400 });
  }
  const body = await request.json().catch(() => ({}));
  const filename = String(body.filename || "document");
  const size = Number(body.size || 0);
  if (size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "too_large" }, { status: 413 });
  }
  const contentType = String(body.contentType || "application/octet-stream");
  const key = objectKey(filename);
  const url = await signedPutUrl(key, contentType);
  return NextResponse.json({ url, key, contentType });
}
