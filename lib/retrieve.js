import { existsSync } from "node:fs";
import { FALLBACK_THRESHOLD, INDEX_PATH, SCORE_THRESHOLD, TOP_K } from "./paths.js";
import { neonIndexExists, neonLoadIndex } from "./persist.js";

export function cosine(a, b) {
  if (!a?.length || !b?.length || a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (!na || !nb) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export async function indexExists() {
  return neonIndexExists();
}

export async function loadIndex() {
  return neonLoadIndex();
}

export function localIndexFileExists() {
  return existsSync(INDEX_PATH);
}

function rank(chunks, vector, minScore) {
  return chunks
    .map((chunk) => ({
      ...chunk,
      score: cosine(vector, chunk.embedding),
    }))
    .filter((chunk) => chunk.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, TOP_K);
}

export function retrieveChunks(index, queryVector, locale) {
  const sameLocale = index.chunks.filter((chunk) => chunk.locale === locale);
  let hits = rank(sameLocale, queryVector, SCORE_THRESHOLD);
  if (!hits.length) {
    hits = rank(index.chunks, queryVector, FALLBACK_THRESHOLD);
  }
  return hits.map(({ embedding, ...rest }) => rest);
}

function tokenize(text) {
  return String(text)
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length > 3);
}

export function keywordRetrieve(index, question, locale) {
  const terms = tokenize(question);
  if (!terms.length) return [];
  const pool = index.chunks.filter((chunk) => chunk.locale === locale);
  const scored = (pool.length ? pool : index.chunks)
    .map((chunk) => {
      const hay = tokenize(chunk.text + " " + chunk.title);
      const overlap = terms.filter((term) => hay.includes(term)).length;
      return { ...chunk, score: overlap / terms.length };
    })
    .filter((chunk) => chunk.score >= 0.2)
    .sort((a, b) => b.score - a.score)
    .slice(0, TOP_K);
  return scored;
}

export function retrieveForQuestion(index, queryVector, question, locale) {
  let hits = [];
  if (queryVector?.length) {
    hits = retrieveChunks(index, queryVector, locale);
  }
  if (!hits.length) {
    hits = keywordRetrieve(index, question, locale).map(({ embedding, ...rest }) => rest);
  }
  return hits;
}
