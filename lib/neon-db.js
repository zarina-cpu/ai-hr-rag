import pg from "pg";

const { Pool } = pg;

let pool;
let schemaPromise;

export function isNeonConfigured() {
  return Boolean(process.env.DATABASE_URL);
}

function getPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error("NO_DATABASE_URL");
  }
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 10,
      ssl: process.env.DATABASE_URL.includes("sslmode=require") ? { rejectUnauthorized: true } : undefined,
    });
    if (process.env.VERCEL) {
      import("@vercel/functions")
        .then(({ attachDatabasePool }) => attachDatabasePool(pool))
        .catch(() => {});
    }
  }
  return pool;
}

export async function query(text, params = []) {
  await ensureSchema();
  return getPool().query(text, params);
}

export async function ensureSchema() {
  if (!schemaPromise) {
    schemaPromise = getPool().query(`
    CREATE TABLE IF NOT EXISTS kb_documents (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT,
      locale TEXT NOT NULL DEFAULT 'ru',
      source TEXT NOT NULL DEFAULT 'upload',
      drive_id TEXT,
      storage_key TEXT,
      mime_type TEXT,
      path TEXT,
      body TEXT,
      updated_at TIMESTAMPTZ DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS kb_chunks (
      id TEXT PRIMARY KEY,
      doc_id TEXT NOT NULL,
      title TEXT,
      category TEXT,
      locale TEXT,
      path TEXT,
      source TEXT,
      drive_id TEXT,
      text TEXT NOT NULL,
      embedding JSONB NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS kb_chunks_locale_idx ON kb_chunks (locale);
    CREATE INDEX IF NOT EXISTS kb_chunks_doc_idx ON kb_chunks (doc_id);
    CREATE TABLE IF NOT EXISTS kb_meta (
      key TEXT PRIMARY KEY,
      value JSONB NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT now()
    );
  `).then(() => undefined);
  }
  await schemaPromise;
}

function parseEmbedding(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return [];
    }
  }
  return value;
}

export async function countChunks() {
  const result = await query("SELECT COUNT(*)::int AS n FROM kb_chunks");
  return result.rows[0]?.n || 0;
}

export async function loadChunks() {
  const result = await query(
    `SELECT id, doc_id, title, category, locale, path, source, drive_id, text, embedding
     FROM kb_chunks`
  );
  return result.rows.map((row) => ({
    id: row.id,
    docId: row.doc_id,
    title: row.title,
    category: row.category,
    locale: row.locale,
    path: row.path,
    source: row.source,
    driveId: row.drive_id || null,
    text: row.text,
    embedding: parseEmbedding(row.embedding),
  }));
}

export async function loadDocuments() {
  const result = await query(
    `SELECT id, title, category, locale, source, drive_id, storage_key, mime_type, path, body
     FROM kb_documents
     ORDER BY updated_at DESC`
  );
  return result.rows.map((row) => ({
    id: row.id,
    title: row.title,
    category: row.category,
    locale: row.locale,
    source: row.source,
    driveId: row.drive_id || null,
    storageKey: row.storage_key || null,
    mimeType: row.mime_type || null,
    path: row.path,
    body: row.body || "",
  }));
}

export async function loadDocumentText(id) {
  const doc = await query(
    `SELECT id, title, drive_id, path, body FROM kb_documents
     WHERE id = $1 OR drive_id = $1 OR path = $1
     LIMIT 1`,
    [id]
  );
  const row = doc.rows[0];
  if (row?.body?.trim()) {
    return { id: row.id, title: row.title, driveId: row.drive_id || null, path: row.path, body: row.body };
  }
  const chunks = await query(
    `SELECT title, drive_id, path, text FROM kb_chunks
     WHERE doc_id = $1 OR drive_id = $1 OR path = $1
     ORDER BY id`,
    [id]
  );
  if (!chunks.rows.length) return row ? { id: row.id, title: row.title, driveId: row.drive_id, path: row.path, body: "" } : null;
  return {
    id,
    title: chunks.rows[0].title,
    driveId: chunks.rows[0].drive_id || row?.drive_id || null,
    path: chunks.rows[0].path || row?.path || null,
    body: chunks.rows.map((item) => item.text).filter(Boolean).join("\n\n"),
  };
}

export async function saveIndexPayload(payload) {
  const chunks = payload.chunks || [];
  const existing = await query("SELECT id, storage_key FROM kb_documents");
  const storageById = Object.fromEntries(existing.rows.map((row) => [row.id, row.storage_key]));
  const client = getPool();
  const tx = await client.connect();
  try {
    await tx.query("BEGIN");
    await tx.query("DELETE FROM kb_chunks");
    await tx.query("DELETE FROM kb_documents");
    const docs = new Map();
    for (const chunk of chunks) {
      const id = chunk.docId || chunk.id;
      if (!id || docs.has(id)) continue;
      docs.set(id, {
        id,
        title: chunk.title || id,
        category: chunk.category || "other",
        locale: chunk.locale || "ru",
        source: chunk.source || "upload",
        driveId: chunk.driveId || null,
        storageKey: chunk.storageKey || storageById[id] || null,
        path: chunk.path || null,
        body: chunk.text || "",
      });
    }
    for (const doc of docs.values()) {
      await tx.query(
        `INSERT INTO kb_documents
          (id, title, category, locale, source, drive_id, storage_key, path, body, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, now())`,
        [
          doc.id,
          doc.title,
          doc.category,
          doc.locale,
          doc.source,
          doc.driveId,
          doc.storageKey,
          doc.path,
          doc.body,
        ]
      );
    }
    for (const chunk of chunks) {
      await tx.query(
        `INSERT INTO kb_chunks
          (id, doc_id, title, category, locale, path, source, drive_id, text, embedding, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb, now())`,
        [
          chunk.id,
          chunk.docId,
          chunk.title || "",
          chunk.category || "",
          chunk.locale || "ru",
          chunk.path || "",
          chunk.source || "upload",
          chunk.driveId || null,
          chunk.text,
          JSON.stringify(chunk.embedding || []),
        ]
      );
    }
    await tx.query(
      `INSERT INTO kb_meta (key, value, updated_at)
       VALUES ('index', $1::jsonb, now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [
        JSON.stringify({
          model: payload.model || null,
          source: payload.source || null,
          folderId: payload.folderId || null,
          updatedAt: payload.updatedAt || new Date().toISOString(),
          documents: docs.size,
          chunkCount: chunks.length,
        }),
      ]
    );
    await tx.query("COMMIT");
  } catch (error) {
    await tx.query("ROLLBACK");
    throw error;
  } finally {
    tx.release();
  }
  return { documents: new Set(chunks.map((item) => item.docId)).size, chunks: chunks.length };
}

export async function findDocumentStorage(id) {
  const result = await query(
    `SELECT storage_key FROM kb_documents
     WHERE id = $1 OR drive_id = $1 OR path = $1
     LIMIT 1`,
    [id]
  );
  return result.rows[0]?.storage_key || null;
}

export async function setDocumentStorage(id, storageKey, mimeType) {
  await query(
    `UPDATE kb_documents SET storage_key = $2, mime_type = $3, updated_at = now() WHERE id = $1`,
    [id, storageKey, mimeType || null]
  );
}

export async function loadMetaValue(key, fallback) {
  const result = await query("SELECT value FROM kb_meta WHERE key = $1", [key]);
  return result.rows[0]?.value || fallback;
}

export async function saveMetaValue(key, value) {
  await query(
    `INSERT INTO kb_meta (key, value, updated_at)
     VALUES ($1, $2::jsonb, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [key, JSON.stringify(value)]
  );
}

export async function pingDatabase() {
  const result = await query("SELECT 1::int AS ok");
  return Number(result.rows[0]?.ok) === 1;
}
