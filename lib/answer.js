import { generateGroundedAnswer, embedQuery, GeminiConfigError } from "./gemini.js";
import { t } from "./i18n.js";
import { indexExists, loadIndex, retrieveChunks, keywordRetrieve } from "./retrieve.js";
import { LOCALES } from "./paths.js";
import { isDriveConfigured } from "./google-auth.js";
import { syncDriveIfNeeded } from "./sync-drive.js";

function toSources(fragments) {
  return fragments.map((item) => ({
    id: item.id,
    title: item.title,
    path: item.path,
    quote: item.text.slice(0, 280),
    score: item.score,
  }));
}

function extractiveAnswer(fragments) {
  const top = fragments.slice(0, 2);
  return {
    status: "ok",
    answer: top.map((item) => item.text).join("\n\n").slice(0, 1200),
    sources: toSources(top),
    model: "gemini-3.5-flash-lite",
  };
}

function isRefusal(text) {
  return /нет в базе|not in the loaded|yuklangan bazada|this is not in/i.test(text || "");
}

export async function answerQuestion({ question, locale, history }) {
  const lang = LOCALES.includes(locale) ? locale : "ru";
  const phrases = t(lang);

  if (isDriveConfigured()) {
    try {
      await syncDriveIfNeeded();
    } catch (error) {
      if (error instanceof GeminiConfigError) throw error;
      return { status: "error", answer: phrases.driveError, sources: [] };
    }
  }

  if (!(await indexExists())) {
    return { status: "no_index", answer: phrases.missingIndex, sources: [] };
  }

  const index = await loadIndex();
  if (!index?.chunks?.length) {
    return { status: "no_index", answer: phrases.missingIndex, sources: [] };
  }

  let fragments = [];
  try {
    const vector = await embedQuery(question);
    fragments = retrieveChunks(index, vector, lang);
  } catch (error) {
    if (error instanceof GeminiConfigError) throw error;
  }
  if (!fragments.length) {
    fragments = keywordRetrieve(index, question, lang).map(({ embedding, ...rest }) => rest);
  }
  if (!fragments.length) {
    return { status: "ok", answer: phrases.noAnswer, sources: [] };
  }

  const allowed = new Set(fragments.map((item) => item.id));
  let generated;
  try {
    generated = await generateGroundedAnswer({
      question,
      locale: lang,
      fragments,
      history,
    });
  } catch (error) {
    if (error instanceof GeminiConfigError) throw error;
    return extractiveAnswer(fragments);
  }

  let sourceIds = Array.isArray(generated.sourceIds)
    ? generated.sourceIds.filter((id) => allowed.has(id))
    : [];

  if (!sourceIds.length && generated.answer && !isRefusal(generated.answer)) {
    sourceIds = fragments.map((item) => item.id);
  }

  if (!sourceIds.length) {
    return extractiveAnswer(fragments);
  }

  const sources = fragments
    .filter((item) => sourceIds.includes(item.id))
    .map((item) => ({
      id: item.id,
      title: item.title,
      path: item.path,
      quote: item.text.slice(0, 280),
      score: item.score,
    }));

  return {
    status: "ok",
    answer: String(generated.answer || phrases.noAnswer),
    sources,
    model: "gemini-3.5-flash-lite",
  };
}

export function errorPayload(error, locale) {
  const phrases = t(LOCALES.includes(locale) ? locale : "ru");
  if (error instanceof GeminiConfigError && error.code === "NO_KEY") {
    return { status: "error", code: "NO_KEY", answer: phrases.errorKey, sources: [] };
  }
  if (error instanceof GeminiConfigError && error.code === "MODEL") {
    return { status: "error", code: "MODEL", answer: phrases.errorModel, sources: [] };
  }
  return { status: "error", code: "GENERIC", answer: phrases.errorGeneric, sources: [] };
}
