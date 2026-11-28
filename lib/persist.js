import { mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { DATA_DIR, EMBED_MODEL, INDEX_PATH } from "./paths.js";
import {
  countChunks,
  isNeonConfigured,
  loadChunks,
  loadDocuments,
  loadMetaValue,
  saveIndexPayload,
  saveMetaValue,
} from "./neon-db.js";

export async function persistIndex(chunks, extra = {}) {
  const payload = {
    model: EMBED_MODEL,
    updatedAt: new Date().toISOString(),
    chunks,
    ...extra,
  };
  if (isNeonConfigured()) {
    await saveIndexPayload(payload);
  }
  if (!process.env.VERCEL) {
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(INDEX_PATH, JSON.stringify(payload), "utf8");
  }
  return {
    documents: new Set(chunks.map((item) => item.docId)).size,
    chunks: chunks.length,
  };
}

export async function neonIndexExists() {
  if (!isNeonConfigured()) return existsSync(INDEX_PATH);
  try {
    return (await countChunks()) > 0;
  } catch {
    return existsSync(INDEX_PATH);
  }
}

export async function neonLoadIndex() {
  if (isNeonConfigured()) {
    const chunks = await loadChunks();
    if (chunks.length) {
      const meta = await loadMetaValue("index", {});
      return { chunks, ...meta };
    }
  }
  if (!existsSync(INDEX_PATH)) return null;
  const { readFile } = await import("node:fs/promises");
  return JSON.parse(await readFile(INDEX_PATH, "utf8"));
}

export async function neonListDocuments() {
  if (isNeonConfigured()) {
    const rows = await loadDocuments();
    if (rows.length) return rows;
  }
  return null;
}

export async function neonLoadDriveMeta() {
  if (!isNeonConfigured()) return null;
  return loadMetaValue("drive-sync", null);
}

export async function neonSaveDriveMeta(meta) {
  if (!isNeonConfigured()) return;
  await saveMetaValue("drive-sync", meta);
}
