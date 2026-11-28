import mammoth from "mammoth";
import * as XLSX from "xlsx";

const DOC_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const SHEET_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const GDOC = "application/vnd.google-apps.document";
const GSHEET = "application/vnd.google-apps.spreadsheet";

export const OFFICE_MIME = { DOC_MIME, SHEET_MIME, GDOC, GSHEET };

export function inferLocale(name) {
  const lower = String(name || "").toLowerCase();
  if (/(^|[-_\s.])uz($|[-_\s.])/i.test(lower) || lower.includes("uzbek")) return "uz";
  if (/(^|[-_\s.])en($|[-_\s.])/i.test(lower) || lower.includes("english")) return "en";
  return "ru";
}

export function inferCategory(name) {
  const lower = String(name || "").toLowerCase();
  if (/otpusk|leave|tatil|ta’til/.test(lower)) return "otpusk";
  if (/bolnich|sick|kasall/.test(lower)) return "bolnichny";
  if (/zarplat|payroll|ish.haqi|salary/.test(lower)) return "zarplata";
  if (/dress|kiyim|дресс/.test(lower)) return "dress-code";
  if (/instruk|guide|yo.?riq|spravka|ma.?lumot/.test(lower)) return "instrukciya";
  if (/price|tkani|mato|forma|прайс|narx/.test(lower)) return "price";
  if (/staff|sotrud|xodim|kontakt|schedule|grafik|smen/.test(lower)) return "kontakty";
  if (/reglament|internal|ichki/.test(lower)) return "reglament";
  return "drive";
}

export function isSpreadsheet(file) {
  return file.mimeType === GSHEET || file.mimeType === SHEET_MIME || /\.xlsx$/i.test(file.name || "");
}

export function isWord(file) {
  return file.mimeType === GDOC || file.mimeType === DOC_MIME || /\.docx$/i.test(file.name || "");
}

export function isPlain(file) {
  const name = file.name || "";
  const mime = file.mimeType || "";
  return (
    mime === "application/pdf" ||
    mime === "text/plain" ||
    mime === "text/markdown" ||
    mime === "text/x-markdown" ||
    /\.(pdf|txt|md)$/i.test(name)
  );
}

export function isDriveDocument(file) {
  return isWord(file) || isSpreadsheet(file) || isPlain(file);
}

export async function docxToText(buffer) {
  const result = await mammoth.extractRawText({ buffer });
  return String(result.value || "").replace(/\r\n/g, "\n").trim();
}

function cell(value) {
  if (value == null) return "";
  return String(value).trim();
}

function sheetRows(workbook, name) {
  const sheet = workbook.Sheets[name];
  if (!sheet) return [];
  return XLSX.utils.sheet_to_json(sheet, { defval: "" });
}

function findSheet(workbook, patterns) {
  return workbook.SheetNames.find((name) => patterns.some((re) => re.test(name))) || null;
}

function rowLocale(row) {
  const value = cell(row.locale || row.Locale || row.язык || row.til);
  if (["ru", "uz", "en"].includes(value.toLowerCase())) return value.toLowerCase();
  return null;
}

function formatRow(row) {
  return Object.entries(row)
    .filter(([, value]) => cell(value))
    .map(([key, value]) => `${key}: ${cell(value)}`)
    .join("\n");
}

export function xlsxToDocuments(buffer, file) {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const scheduleName = findSheet(workbook, [/grafik|schedule|смен|shift/i]);
  const staffName = findSheet(workbook, [/staff|sotrud|xodim|сотруд/i]);
  const docs = [];
  const groups = [
    {
      sheet: scheduleName,
      id: "schedule",
      titles: {
        ru: "График работы и смен отделов",
        uz: "Bo‘limlar ish grafigi va smenalari",
        en: "Department hours and shifts",
      },
      category: "reglament",
    },
    {
      sheet: staffName,
      id: "staff",
      titles: {
        ru: "Ответственные сотрудники",
        uz: "Mas’ul xodimlar",
        en: "Responsible staff",
      },
      category: "kontakty",
    },
  ];

  for (const group of groups) {
    if (!group.sheet) continue;
    const rows = sheetRows(workbook, group.sheet);
    if (!rows.length) continue;
    const byLocale = { ru: [], uz: [], en: [] };
    for (const row of rows) {
      const locale = rowLocale(row);
      if (locale) byLocale[locale].push(row);
      else {
        byLocale.ru.push(row);
        byLocale.uz.push(row);
        byLocale.en.push(row);
      }
    }
    for (const locale of ["ru", "uz", "en"]) {
      if (!byLocale[locale].length) continue;
      docs.push({
        id: `${group.id}-${locale}`,
        title: group.titles[locale],
        category: group.category,
        locale,
        path: `drive:${file.id}:${group.id}:${locale}`,
        source: "drive",
        driveId: file.id,
        modifiedTime: file.modifiedTime,
        body: byLocale[locale].map(formatRow).join("\n\n"),
      });
    }
  }
  return docs;
}

function asDocuments(file, text) {
  if (!text) return [];
  const locale = inferLocale(file.name);
  return [
    {
      id: `${file.id}-${locale}`,
      title: String(file.name || "Google Document").replace(/\.[a-z0-9]+$/i, ""),
      category: inferCategory(file.name),
      locale,
      path: `drive:${file.id}`,
      source: "drive",
      driveId: file.id,
      modifiedTime: file.modifiedTime,
      body: text,
    },
  ];
}

export async function wordToDocuments(buffer, file) {
  return asDocuments(file, await docxToText(buffer));
}

export function textToDocuments(buffer, file) {
  return asDocuments(file, Buffer.from(buffer).toString("utf8").replace(/\r\n/g, "\n").trim());
}
