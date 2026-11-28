import { installPdfDomPolyfill } from "./pdf-dom-polyfill.js";

export async function pdfBufferToText(buffer) {
  installPdfDomPolyfill();
  const data = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data });
  try {
    const result = await parser.getText();
    return String(result?.text || "");
  } finally {
    await parser.destroy?.();
  }
}
