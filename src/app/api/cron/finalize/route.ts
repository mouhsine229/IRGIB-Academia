import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { finalizeDueAttempts } from "@/lib/finalize";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  const expected = process.env.CRON_SECRET;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!expected || supplied.length !== expected.length || !timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try { const result = await finalizeDueAttempts(); return NextResponse.json({ status: "ok", ...result }, { headers: { "Cache-Control": "no-store" } }); }
  catch { return NextResponse.json({ status: "error" }, { status: 500, headers: { "Cache-Control": "no-store" } }); }
}
