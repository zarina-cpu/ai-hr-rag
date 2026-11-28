import PDFParser from "pdf2json";

function decodePdfText(value) {
  try {
    return decodeURIComponent(String(value || "").replaceAll("\\u", "%"));
  } catch {
    return String(value || "");
  }
}

function textFromPages(data) {
  const pages = data?.Pages || data?.formImage?.Pages || [];
  const lines = [];
  for (const page of pages) {
    for (const item of page.Texts || []) {
      const piece = (item.R || []).map((run) => decodePdfText(run.T)).join("");
      if (piece.trim()) lines.push(piece);
    }
  }
  return lines.join("\n");
}

export async function pdfBufferToText(buffer) {
  const bytes = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  const parser = new PDFParser(null, true);
  try {
    const text = await new Promise((resolve, reject) => {
      parser.on("pdfParser_dataError", (error) => {
        reject(error?.parserError || error);
      });
      parser.on("pdfParser_dataReady", (data) => {
        const raw = String(parser.getRawTextContent?.() || "");
        resolve(raw.trim() ? raw : textFromPages(data));
      });
      parser.parseBuffer(bytes);
    });
    return String(text || "");
  } finally {
    parser.destroy?.();
  }
}
