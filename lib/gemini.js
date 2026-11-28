import { GoogleGenAI } from "@google/genai";
import { ANSWER_MODEL, EMBED_MODEL } from "./paths.js";

export class GeminiConfigError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

export function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new GeminiConfigError("NO_KEY", "GEMINI_API_KEY is missing");
  }
  return new GoogleGenAI({ apiKey });
}

function throwIfModelRejected(error) {
  const text = String(error?.message || error);
  if (/not found|NOT_FOUND|unsupported model|invalid model/i.test(text)) {
    throw new GeminiConfigError("MODEL", text);
  }
  throw error;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withRetry(fn, attempts = 3) {
  let lastError;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (error instanceof GeminiConfigError) throw error;
      await sleep(500 * 2 ** i);
    }
  }
  throw lastError;
}

function responseText(response) {
  if (response?.text) return response.text;
  const parts = response?.candidates?.[0]?.content?.parts || [];
  return parts.map((part) => part.text || "").join("").trim();
}

export async function embedTexts(texts) {
  const ai = getClient();
  const embeddings = [];
  const batchSize = 8;
  for (let i = 0; i < texts.length; i += batchSize) {
    const slice = texts.slice(i, i + batchSize);
    try {
      const response = await withRetry(() =>
        ai.models.embedContent({
          model: EMBED_MODEL,
          contents: slice,
        })
      );
      const vectors = response.embeddings || [];
      if (vectors.length !== slice.length) {
        for (const text of slice) {
          const one = await withRetry(() =>
            ai.models.embedContent({
              model: EMBED_MODEL,
              contents: text,
            })
          );
          embeddings.push(one.embeddings?.[0]?.values || []);
        }
      } else {
        for (const item of vectors) {
          embeddings.push(item.values || []);
        }
      }
    } catch (error) {
      throwIfModelRejected(error);
    }
  }
  return embeddings;
}

export async function embedQuery(text) {
  const [vector] = await embedTexts([text]);
  return vector;
}

export async function generateGroundedAnswer({ question, locale, fragments, history }) {
  const ai = getClient();
  const context = fragments
    .map(
      (item) =>
        `[id=${item.id}]\ntitle: ${item.title}\nlocale: ${item.locale}\n${item.text}`
    )
    .join("\n\n---\n\n");
  const historyBlock = (history || [])
    .slice(-4)
    .map((turn) => `${turn.role}: ${turn.text}`)
    .join("\n");

  const prompt = `You are the HR consultant of textile company Saflor LLC.
Answer ONLY from CONTEXT. Do not use world knowledge, law, or guesses.
Do not invent dates, sums, contacts, names, or procedures.
If CONTEXT does not contain the answer, set sourceIds to [] and write a one-sentence refusal in the answer language.
Write the answer in this language code: ${locale}.
Use prior chat only to resolve pronouns. Prior chat is not a source of facts.
Return JSON only: {"answer": string, "sourceIds": string[]}
sourceIds must be copied from CONTEXT ids that you actually used.

PRIOR CHAT:
${historyBlock || "(none)"}

CONTEXT:
${context}

QUESTION:
${question}`;

  try {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: ANSWER_MODEL,
        contents: prompt,
        config: {
          temperature: 0,
          thinkingConfig: { thinkingLevel: "minimal" },
          responseMimeType: "application/json",
        },
      })
    );
    const raw = responseText(response) || "{}";
    try {
      return JSON.parse(raw);
    } catch {
      const match = raw.match(/\{[\s\S]*\}/);
      return match ? JSON.parse(match[0]) : { answer: "", sourceIds: [] };
    }
  } catch (error) {
    throwIfModelRejected(error);
  }
}
