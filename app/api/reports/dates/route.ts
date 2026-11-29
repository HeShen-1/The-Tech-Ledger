import { NextResponse } from "next/server";
import { getReportDates } from "@/lib/reports";

export async function GET() {
  try {
    const dates = await getReportDates();
    return NextResponse.json({ dates });
  } catch (error) {
    console.error("[api/reports/dates] Failed:", error);
    return NextResponse.json({ dates: [] });
  }
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// KV 读写走 fetch；不关掉 Data Cache 的话，早先缓存住的空结果会跨部署一直命中
export const fetchCache = "force-no-store";
