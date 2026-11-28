import { mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { existsSync } from "node:fs";
import { parseFrontmatter } from "./chunk.js";
import { KB_DIR, LOCALES, UPLOAD_DIR } from "./paths.js";

function isDocFile(name) {
  return /\.(md|txt|pdf)$/i.test(name);
}

async function walkLocaleDir(dir, locale, source) {
  if (!existsSync(dir)) return [];
  const names = await readdir(dir);
  const docs = [];
  for (const name of names) {
    if (!isDocFile(name) || name.toLowerCase().endsWith(".pdf")) continue;
    const filePath = path.join(dir, name);
    const raw = await readFile(filePath, "utf8");
    const { meta, body } = parseFrontmatter(raw);
    docs.push({
      id: path.parse(name).name,
      title: meta.title || name,
      category: meta.category || "other",
      locale: meta.locale || locale,
      path: path.relative(process.cwd(), filePath).replaceAll("\\", "/"),
      source,
      body,
    });
  }
  return docs;
}

export async function listDocuments() {
  const docs = [];
  for (const locale of LOCALES) {
    docs.push(...(await walkLocaleDir(path.join(KB_DIR, locale), locale, "kb")));
    docs.push(
      ...(await walkLocaleDir(path.join(UPLOAD_DIR, locale), locale, "upload"))
    );
  }
  return docs.sort((a, b) => a.path.localeCompare(b.path));
}

export async function saveUploadedText({ locale, title, category, filename, text }) {
  const safeLocale = LOCALES.includes(locale) ? locale : "ru";
  const dir = path.join(UPLOAD_DIR, safeLocale);
  await mkdir(dir, { recursive: true });
  const base = filename
    .replace(/\.[^.]+$/, "")
    .replace(/[^\w.-]+/g, "-")
    .slice(0, 60);
  const stamp = Date.now();
  const filePath = path.join(dir, `${base || "doc"}-${stamp}.md`);
  const body = [
    "---",
    `title: ${title || base || "Uploaded document"}`,
    `category: ${category || "upload"}`,
    `locale: ${safeLocale}`,
    "---",
    "",
    text.trim(),
    "",
  ].join("\n");
  await writeFile(filePath, body, "utf8");
  const relative = path.relative(process.cwd(), filePath).replaceAll("\\", "/");
  return {
    id: path.parse(filePath).name,
    path: relative,
    title: title || base || "Uploaded document",
    category: category || "upload",
    locale: safeLocale,
    source: "upload",
    body: text.trim(),
  };
}

export async function deleteLocalDocument(id) {
  const docs = await listDocuments();
  const doc = docs.find((item) => item.id === id || item.path === id);
  if (!doc || doc.source !== "upload") {
    throw new Error("NOT_FOUND");
  }
  const filePath = path.isAbsolute(doc.path) ? doc.path : path.join(process.cwd(), doc.path);
  if (existsSync(filePath)) await unlink(filePath);
  return doc.path;
}
