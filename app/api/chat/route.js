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
    const payload = errorPayload(error, locale);
    const http = payload.code === "NO_KEY" ? 503 : 502;
    return NextResponse.json(payload, { status: http });
  }
}
