import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { DATA_DIR } from "./paths.js";
import { chunkText } from "./chunk.js";
import { embedTexts } from "./gemini.js";
import { isDriveConfigured } from "./google-auth.js";
import { downloadDriveFile, fingerprint, listDriveFiles } from "./google-drive.js";
import { isPlain, isSpreadsheet, isWord, textToDocuments, wordToDocuments, xlsxToDocuments } from "./parse-office.js";
import { neonLoadDriveMeta, neonSaveDriveMeta, persistIndex } from "./persist.js";
import { indexExists, loadIndex } from "./retrieve.js";

let inflight = null;

function metaPath() {
  return `${process.cwd()}/data/drive-sync.json`;
}

async function loadMeta() {
  const fromNeon = await neonLoadDriveMeta();
  if (fromNeon) return fromNeon;
  if (!existsSync(metaPath())) return { fingerprint: "", files: {} };
  try {
    return JSON.parse(await readFile(metaPath(), "utf8"));
  } catch {
    return { fingerprint: "", files: {} };
  }
}

async function saveMeta(meta) {
  await neonSaveDriveMeta(meta);
  if (process.env.VERCEL) return;
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(metaPath(), JSON.stringify(meta, null, 2), "utf8");
}

async function fileToDocs(file) {
  const buffer = await downloadDriveFile(file);
  if (isSpreadsheet(file)) return xlsxToDocuments(buffer, file);
  if (isWord(file)) return wordToDocuments(buffer, file);
  const name = String(file.name || "").toLowerCase();
  if (file.mimeType === "application/pdf" || name.endsWith(".pdf")) {
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      return textToDocuments(Buffer.from(result?.text || "", "utf8"), file);
    } finally {
      await parser.destroy();
    }
  }
  if (isPlain(file)) return textToDocuments(buffer, file);
  return [];
}

function chunkDocs(docs) {
  const prepared = [];
  for (const doc of docs) {
    chunkText(doc.body).forEach((text, index) => {
      prepared.push({
        id: `${doc.locale}-${doc.id}-${index}`,
        docId: doc.id,
        title: doc.title,
        category: doc.category,
        locale: doc.locale,
        path: doc.path,
        source: doc.source,
        driveId: doc.driveId || null,
        text,
      });
    });
  }
  return prepared;
}

async function writeIndex(chunks, extra = {}) {
  return persistIndex(chunks, extra);
}

export async function syncDriveIfNeeded(options = {}) {
  if (!isDriveConfigured()) {
    return { configured: false, changed: false };
  }
  if (inflight) return inflight;
  inflight = (async () => {
    const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;
    const files = await listDriveFiles(folderId);
    if (!files.length) {
      if (folderId && !options.force) {
        throw new Error("DRIVE_FOLDER_EMPTY");
      }
      const kept = await writeIndex([], { source: "google-drive", folderId, allowEmpty: true });
      if (kept?.preserved) {
        return { configured: true, changed: false, files: 0, ...kept };
      }
      await saveMeta({ fingerprint: "", folderId, updatedAt: new Date().toISOString(), files: {} });
      return { configured: true, changed: true, files: 0, chunks: 0 };
    }
    const stamp = fingerprint(files);
    const meta = await loadMeta();
    if (!options.force && stamp && stamp === meta.fingerprint && (await indexExists())) {
      return { configured: true, changed: false, files: files.length };
    }

    const old = (await loadIndex()) || { chunks: [] };
    const unchangedIds = new Set(
      files.filter((file) => meta.files?.[file.id] === file.modifiedTime).map((file) => file.id)
    );
    const localChunks = old.chunks.filter((chunk) => !chunk.driveId);
    let chunks = old.chunks.filter((chunk) => chunk.driveId && unchangedIds.has(chunk.driveId));
    const changed = files.filter((file) => meta.files?.[file.id] !== file.modifiedTime);

    for (const file of changed) {
      const docs = await fileToDocs(file);
      const prepared = chunkDocs(docs);
      if (!prepared.length) continue;
      const embeddings = await embedTexts(prepared.map((item) => item.text));
      prepared.forEach((item, i) => {
        chunks.push({ ...item, embedding: embeddings[i] });
      });
    }

    const live = new Set(files.map((file) => file.id));
    chunks = [
      ...localChunks,
      ...chunks.filter((chunk) => !chunk.driveId || live.has(chunk.driveId)),
    ];

    const stats = await writeIndex(chunks, { source: "google-drive", folderId });
    await saveMeta({
      fingerprint: stamp,
      folderId,
      updatedAt: new Date().toISOString(),
      files: Object.fromEntries(files.map((file) => [file.id, file.modifiedTime])),
    });
    return { configured: true, changed: true, files: files.length, ...stats };
  })().finally(() => {
    inflight = null;
  });
  return inflight;
}

export { loadMeta };
