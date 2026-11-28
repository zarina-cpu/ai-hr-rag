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

let indexCache = { at: 0, value: null };

export async function persistIndex(chunks, extra = {}) {
  if (!chunks.length && extra.allowEmpty !== true) {
    const existing = isNeonConfigured() ? await countChunks().catch(() => 0) : 0;
    if (existing > 0 || existsSync(INDEX_PATH)) {
      return { documents: existing, chunks: existing, preserved: true };
    }
  }
  const payload = {
    model: EMBED_MODEL,
    updatedAt: new Date().toISOString(),
    chunks,
    ...extra,
  };
  if (isNeonConfigured()) {
    await saveIndexPayload(payload);
  }
  indexCache = { at: 0, value: null };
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
  if (isNeonConfigured()) {
    try {
      if ((await countChunks()) > 0) return true;
    } catch {
      /* fall through to local file */
    }
  }
  return existsSync(INDEX_PATH);
}

export async function neonLoadIndex() {
  if (indexCache.value && Date.now() - indexCache.at < 60_000) {
    return indexCache.value;
  }
  const loaded = await readIndexFromStore();
  if (loaded?.chunks?.length) {
    indexCache = { at: Date.now(), value: loaded };
  }
  return loaded;
}

async function readIndexFromStore() {
  if (isNeonConfigured()) {
    try {
      const chunks = await loadChunks();
      if (chunks.length) {
        const meta = await loadMetaValue("index", {});
        return { ...meta, chunks };
      }
    } catch {
      /* fall through to local file */
    }
  }
  if (!existsSync(INDEX_PATH)) return null;
  const { readFile } = await import("node:fs/promises");
  const payload = JSON.parse(await readFile(INDEX_PATH, "utf8"));
  if (isNeonConfigured() && payload.chunks?.length) {
    await saveIndexPayload(payload).catch(() => {});
  }
  return payload;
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
