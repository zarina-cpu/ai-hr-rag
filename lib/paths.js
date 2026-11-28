import path from "node:path";

export const DATA_DIR = path.join(process.cwd(), "data");
export const KB_DIR = path.join(DATA_DIR, "kb");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
export const INDEX_PATH = path.join(DATA_DIR, "index.json");

export const LOCALES = ["ru", "uz", "en"];
export const ANSWER_MODEL = "gemini-3.5-flash-lite";
export const EMBED_MODEL = "gemini-embedding-001";
export const SCORE_THRESHOLD = 0.48;
export const FALLBACK_THRESHOLD = 0.42;
export const TOP_K = 5;
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
