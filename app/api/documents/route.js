import { NextResponse } from "next/server";
import { indexExists, loadIndex } from "@/lib/retrieve.js";
import { deleteLocalDocument, listDocuments, saveUploadedText } from "@/lib/kb.js";
import { LOCALES, MAX_UPLOAD_BYTES } from "@/lib/paths.js";
import { parseFrontmatter } from "@/lib/chunk.js";
import { appendDocumentsToIndex, buildIndex, removeDocumentsFromIndex } from "@/lib/index-kb.js";
import { isDriveConfigured } from "@/lib/google-auth.js";
import { loadMeta, syncDriveIfNeeded } from "@/lib/sync-drive.js";
import {
  isDriveQuotaError,
  isDriveWriteDenied,
  trashDriveFile,
  uploadDriveBuffer,
} from "@/lib/google-drive.js";
import { docxToText, OFFICE_MIME, xlsxToDocuments } from "@/lib/parse-office.js";
import { findDocumentStorage, isNeonConfigured, setDocumentStorage } from "@/lib/neon-db.js";
import { neonListDocuments } from "@/lib/persist.js";
import {
  deleteObject,
  getObjectBuffer,
  isStorageConfigured,
  objectKey,
  putObject,
} from "@/lib/neon-storage.js";

export const runtime = "nodejs";
export const maxDuration = 120;

const MIME_BY_EXT = {
  ".docx": OFFICE_MIME.DOC_MIME,
  ".xlsx": OFFICE_MIME.SHEET_MIME,
  ".pdf": "application/pdf",
  ".txt": "text/plain",
  ".md": "text/markdown",
};

function uniqueFiles(chunks) {
  const seen = new Map();
  for (const chunk of chunks || []) {
    const id = chunk.driveId || chunk.docId;
    if (!id || seen.has(id)) continue;
    seen.set(id, {
      id,
      title: chunk.title,
      category: chunk.category,
      locale: chunk.locale,
      path: chunk.path,
      source: chunk.source || "drive",
      driveId: chunk.driveId || null,
    });
  }
  return [...seen.values()];
}

function driveFileName(title, locale, originalName) {
  const extMatch = String(originalName || "").toLowerCase().match(/\.[a-z0-9]+$/);
  const ext = extMatch && MIME_BY_EXT[extMatch[0]] ? extMatch[0] : ".md";
  const base = String(title || originalName || "document")
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[^\p{L}\p{N}._-]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "document";
  const suffix = locale && !base.toLowerCase().endsWith(`-${locale}`) ? `-${locale}` : "";
  return `${base}${suffix}${ext}`;
}

export async function GET() {
  const driveConfigured = isDriveConfigured();
  const indexed = await indexExists();
  let documents = (await neonListDocuments()) || [];
  if (!documents.length && indexed) {
    const index = await loadIndex();
    documents = uniqueFiles(index?.chunks);
  }
  if (!documents.length) {
    documents = (await listDocuments()).map(({ body, ...rest }) => rest);
  }
  const meta = driveConfigured ? await loadMeta() : {};
  return NextResponse.json({
    indexed,
    driveConfigured,
    neonConfigured: isNeonConfigured(),
    driveUpdatedAt: meta.updatedAt || null,
    documents,
  });
}

async function extractFromBuffer(name, buffer) {
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error("TOO_LARGE");
  }
  const lower = String(name || "document").toLowerCase();
  if (lower.endsWith(".pdf")) {
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      return { buffer, text: result?.text || "", ext: ".pdf" };
    } finally {
      await parser.destroy();
    }
  }
  if (lower.endsWith(".docx")) {
    return { buffer, text: await docxToText(buffer), ext: ".docx" };
  }
  if (lower.endsWith(".xlsx")) {
    const docs = xlsxToDocuments(buffer, {
      id: "upload",
      name,
      mimeType: OFFICE_MIME.SHEET_MIME,
    });
    return { buffer, text: docs.map((doc) => doc.body).join("\n\n"), ext: ".xlsx" };
  }
  const raw = buffer.toString("utf8");
  const { body } = parseFrontmatter(raw);
  const ext = lower.endsWith(".md") ? ".md" : ".txt";
  return { buffer, text: body || raw, ext };
}

async function extractText(file) {
  const name = file.name || "document";
  const buffer = Buffer.from(await file.arrayBuffer());
  return extractFromBuffer(name, buffer);
}

async function saveLocalAndIndex({ locale, title, category, filename, text, storageKey, mimeType, driveId }) {
  const saved = await saveUploadedText({ locale, title, category, filename, text });
  saved.storageKey = storageKey || null;
  saved.driveId = driveId || null;
  const index = await appendDocumentsToIndex([saved]);
  if (storageKey && saved.id) {
    await setDocumentStorage(saved.id, storageKey, mimeType);
  }
  return { path: saved.path, id: saved.id, index, storageKey, driveId: driveId || null };
}

async function storeOriginal(file, extracted) {
  if (!isStorageConfigured()) return { storageKey: null, mimeType: null };
  const mimeType =
    file.type && file.type !== "application/octet-stream"
      ? file.type
      : MIME_BY_EXT[extracted.ext] || "application/octet-stream";
  const storageKey = objectKey(file.name);
  await putObject(storageKey, extracted.buffer, mimeType);
  return { storageKey, mimeType };
}

async function ingest({ extracted, locale, title, category, filename, stored, mimeType }) {
  const text = String(extracted.text || "").trim();
  let driveFile = null;
  if (isDriveConfigured()) {
    try {
      driveFile = await uploadDriveBuffer({
        name: driveFileName(title, locale, filename),
        mimeType: mimeType || "application/octet-stream",
        buffer: extracted.buffer,
        folderId: process.env.GOOGLE_DRIVE_FOLDER_ID,
      });
    } catch (driveError) {
      console.error("upload failed", driveError);
      if (!isDriveWriteDenied(driveError) && !isDriveQuotaError(driveError)) {
        throw driveError;
      }
    }
  }
  if (!text) {
    if (driveFile?.id) {
      return { path: `drive:${driveFile.id}`, driveId: driveFile.id, stored: "drive" };
    }
    const error = new Error("EMPTY");
    error.code = "empty";
    throw error;
  }
  const saved = await saveLocalAndIndex({
    locale,
    title,
    category,
    filename,
    text,
    driveId: driveFile?.id || null,
    ...stored,
  });
  return {
    ...saved,
    stored: driveFile?.id ? "drive" : stored.storageKey ? "neon" : "local",
    warning: driveFile?.id ? undefined : isDriveConfigured() ? "drive_write" : undefined,
  };
}

export async function POST(request) {
  const contentType = request.headers.get("content-type") || "";
  try {
    if (contentType.includes("application/json")) {
      const body = await request.json();
      const locale = String(body.locale || "ru");
      const filename = String(body.filename || "document");
      const title = String(body.title || filename);
      const category = String(body.category || "upload");
      const storageKey = String(body.storageKey || "");
      if (!LOCALES.includes(locale)) {
        return NextResponse.json({ error: "locale" }, { status: 400 });
      }
      if (!storageKey || !isStorageConfigured()) {
        return NextResponse.json({ error: "file required" }, { status: 400 });
      }
      const buffer = await getObjectBuffer(storageKey);
      const extracted = await extractFromBuffer(filename, buffer);
      const mimeType =
        body.mimeType && body.mimeType !== "application/octet-stream"
          ? body.mimeType
          : MIME_BY_EXT[extracted.ext] || "application/octet-stream";
      const result = await ingest({
        extracted,
        locale,
        title,
        category,
        filename,
        mimeType,
        stored: { storageKey, mimeType },
      });
      return NextResponse.json(result);
    }

    const form = await request.formData();
    const file = form.get("file");
    if (!file || typeof file === "string") {
      return NextResponse.json({ error: "file required" }, { status: 400 });
    }
    const locale = String(form.get("locale") || "ru");
    const title = String(form.get("title") || file.name || "Uploaded document");
    const category = String(form.get("category") || "upload");
    if (!LOCALES.includes(locale)) {
      return NextResponse.json({ error: "locale" }, { status: 400 });
    }
    const extracted = await extractText(file);
    let stored = { storageKey: null, mimeType: null };
    try {
      stored = await storeOriginal(file, extracted);
    } catch (storageError) {
      console.error("storage failed", storageError);
    }
    const mimeType =
      file.type && file.type !== "application/octet-stream"
        ? file.type
        : MIME_BY_EXT[extracted.ext] || "application/octet-stream";
    const result = await ingest({
      extracted,
      locale,
      title,
      category,
      filename: file.name,
      mimeType,
      stored,
    });
    return NextResponse.json(result);
  } catch (error) {
    console.error("upload failed", error);
    if (String(error.message) === "TOO_LARGE") {
      return NextResponse.json({ error: "too_large" }, { status: 413 });
    }
    if (error.code === "empty") {
      return NextResponse.json({ error: "empty" }, { status: 400 });
    }
    if (isDriveWriteDenied(error)) {
      return NextResponse.json({ error: "drive_write" }, { status: 403 });
    }
    return NextResponse.json({ error: "upload_failed" }, { status: 500 });
  }
}

export async function DELETE(request) {
  const { searchParams } = new URL(request.url);
  const id = String(searchParams.get("id") || "").trim();
  if (!id) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }
  try {
    const storageKey = isNeonConfigured() ? await findDocumentStorage(id) : null;
    if (storageKey) await deleteObject(storageKey);
    if (isDriveConfigured()) {
      try {
        await trashDriveFile(id);
        const index = await syncDriveIfNeeded({ force: true });
        return NextResponse.json({ status: "ok", index, stored: "drive" });
      } catch (driveError) {
        try {
          await deleteLocalDocument(id);
          const index = await removeDocumentsFromIndex(id);
          return NextResponse.json({ status: "ok", stored: "local", index });
        } catch {
          throw driveError;
        }
      }
    }
    await deleteLocalDocument(id);
    const index = await buildIndex();
    return NextResponse.json({ status: "ok", index });
  } catch (error) {
    console.error("delete failed", error);
    if (String(error.message) === "NOT_FOUND") {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }
    if (isDriveWriteDenied(error)) {
      return NextResponse.json({ error: "drive_write" }, { status: 403 });
    }
    return NextResponse.json({ error: "delete_failed" }, { status: 500 });
  }
}
