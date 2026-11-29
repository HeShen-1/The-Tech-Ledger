import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { isValidDate, snapshotDaily, utcDateString } from "@/lib/reports";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// 读取旧快照与 Wire 都走 KV 的 fetch：必须绕开 Data Cache，否则节流比较会读到旧值。
export const fetchCache = "force-no-store";
export const maxDuration = 60;

/**
 * 由「刊发」触发（ADR-0001），不是 cron。鉴权用 Authorization: Bearer，
 * 不再把 secret 放在 query string 里（旧实现把占位符提交进了公开仓库）。
 */
function authorized(request: Request): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected) return false;
  const header = request.headers.get("authorization") ?? "";
  const provided = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

async function handle(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const requested = new URL(request.url).searchParams.get("date");
  if (requested && !isValidDate(requested)) {
    return NextResponse.json({ error: "Invalid date" }, { status: 400 });
  }

  try {
    const result = await snapshotDaily(requested ?? utcDateString());
    return NextResponse.json(result, { status: result.ok ? 200 : 503 });
  } catch (error) {
    console.error("[api/reports/snapshot] Failed:", error);
    return NextResponse.json({ error: "Snapshot failed" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  return handle(request);
}

export async function GET(request: Request) {
  return handle(request);
}
