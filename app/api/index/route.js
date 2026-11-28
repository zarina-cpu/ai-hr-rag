import { NextResponse } from "next/server";
import { buildIndex } from "@/lib/index-kb.js";
import { errorPayload } from "@/lib/answer.js";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  try {
    const result = await buildIndex();
    return NextResponse.json({ status: "ok", ...result });
  } catch (error) {
    const payload = errorPayload(error, body.locale || "ru");
    return NextResponse.json(payload, { status: 502 });
  }
}
