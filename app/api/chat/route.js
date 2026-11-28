import { NextResponse } from "next/server";
import { answerQuestion, errorPayload } from "@/lib/answer.js";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const question = String(body.question || "").trim();
  const locale = body.locale || "ru";
  const history = Array.isArray(body.history) ? body.history : [];

  if (!question) {
    return NextResponse.json({ status: "error", answer: "", sources: [] }, { status: 400 });
  }

  try {
    const result = await answerQuestion({ question, locale, history });
    return NextResponse.json(result);
  } catch (error) {
    console.error("chat failed", error);
    try {
      const { loadIndex, keywordRetrieve } = await import("@/lib/retrieve.js");
      const index = await loadIndex();
      if (index?.chunks?.length) {
        const hits = keywordRetrieve(index, question, locale).slice(0, 2);
        if (hits.length) {
          return NextResponse.json({
            status: "ok",
            answer: hits.map((item) => item.text).join("\n\n").slice(0, 1200),
            sources: hits.map((item) => ({
              id: item.id,
              title: item.title,
              path: item.path,
              quote: String(item.text || ""),
              driveId: item.driveId || null,
            })),
            model: "gemini-3.5-flash-lite",
          });
        }
      }
    } catch (fallbackError) {
      console.error("chat fallback failed", fallbackError);
    }
    const payload = errorPayload(error, locale);
    return NextResponse.json(payload, { status: 200 });
  }
}
