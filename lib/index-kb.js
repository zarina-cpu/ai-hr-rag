import { chunkText } from "./chunk.js";
import { embedTexts } from "./gemini.js";
import { listDocuments } from "./kb.js";
import { persistIndex } from "./persist.js";
import { loadIndex } from "./retrieve.js";

export async function buildLocalIndex() {
  const docs = await listDocuments();
  const prepared = [];
  for (const doc of docs) {
    const pieces = chunkText(doc.body);
    pieces.forEach((text, index) => {
      prepared.push({
        id: `${doc.locale}-${doc.id}-${index}`,
        docId: doc.id,
        title: doc.title,
        category: doc.category,
        locale: doc.locale,
        path: doc.path,
        source: doc.source,
        text,
      });
    });
  }
  let embeddings = [];
  try {
    embeddings = await embedTexts(prepared.map((item) => item.text));
  } catch {
    embeddings = prepared.map(() => []);
  }
  const chunks = prepared.map((item, i) => ({
    ...item,
    embedding: embeddings[i] || [],
  }));
  await persistIndex(chunks, { source: "local" });
  return { documents: docs.length, chunks: chunks.length };
}

export async function buildIndex() {
  const { isDriveConfigured } = await import("./google-auth.js");
  if (isDriveConfigured()) {
    const { syncDriveIfNeeded } = await import("./sync-drive.js");
    return syncDriveIfNeeded();
  }
  return buildLocalIndex();
}

export async function appendDocumentsToIndex(docs) {
  const index = (await loadIndex()) || { chunks: [], source: "local" };
  const prepared = [];
  for (const doc of docs) {
    chunkText(doc.body).forEach((text, indexInDoc) => {
      prepared.push({
        id: `${doc.locale}-${doc.id}-${indexInDoc}`,
        docId: doc.id,
        title: doc.title,
        category: doc.category,
        locale: doc.locale,
        path: doc.path,
        source: doc.source || "upload",
        driveId: doc.driveId || null,
        storageKey: doc.storageKey || null,
        text,
      });
    });
  }
  if (!prepared.length) {
    return { documents: new Set(index.chunks.map((item) => item.docId)).size, chunks: index.chunks.length };
  }
  let embeddings = [];
  try {
    embeddings = await embedTexts(prepared.map((item) => item.text));
  } catch {
    embeddings = prepared.map(() => []);
  }
  const skip = new Set(prepared.map((item) => item.docId));
  const chunks = [
    ...index.chunks.filter((chunk) => !skip.has(chunk.docId)),
    ...prepared.map((item, i) => ({ ...item, embedding: embeddings[i] || [] })),
  ];
  await persistIndex(chunks, { source: index.source || "local" });
  return { documents: new Set(chunks.map((item) => item.docId)).size, chunks: chunks.length };
}

export async function removeDocumentsFromIndex(id) {
  const index = (await loadIndex()) || { chunks: [] };
  const chunks = index.chunks.filter(
    (chunk) => chunk.docId !== id && chunk.path !== id && chunk.driveId !== id
  );
  await persistIndex(chunks, { source: index.source || "local" });
  return { documents: new Set(chunks.map((item) => item.docId)).size, chunks: chunks.length };
}
