import { NextResponse } from "next/server";
import { countChunks, isNeonConfigured, pingDatabase } from "@/lib/neon-db.js";
import { isStorageConfigured, objectExists, objectKey, putObject, deleteObject } from "@/lib/neon-storage.js";

export const runtime = "nodejs";

export async function GET(request) {
  const probe = new URL(request.url).searchParams.get("probe") === "1";
  const postgres = isNeonConfigured() ? await pingDatabase().catch(() => false) : false;
  let storage = isStorageConfigured();
  if (probe && storage) {
    const key = objectKey("health.txt");
    try {
      await putObject(key, Buffer.from("ok"), "text/plain");
      storage = await objectExists(key);
      await deleteObject(key);
    } catch (error) {
      console.error("storage health failed", error);
      storage = false;
    }
  }
  const chunks = postgres ? await countChunks().catch(() => 0) : 0;
  const ok = Boolean(postgres && storage);
  return NextResponse.json({ ok, postgres, storage, chunks, probed: probe }, { status: ok ? 200 : 503 });
}
