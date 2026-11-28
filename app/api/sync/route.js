import { NextResponse } from "next/server";
import { isDriveConfigured } from "@/lib/google-auth.js";
import { syncDriveIfNeeded } from "@/lib/sync-drive.js";
import { errorPayload } from "@/lib/answer.js";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  if (!isDriveConfigured()) {
    return NextResponse.json({ status: "error", configured: false, answer: "drive_not_configured" }, { status: 400 });
  }
  try {
    const result = await syncDriveIfNeeded();
    return NextResponse.json({ status: "ok", ...result });
  } catch (error) {
    const payload = errorPayload(error, body.locale || "ru");
    return NextResponse.json(payload, { status: 502 });
  }
}
