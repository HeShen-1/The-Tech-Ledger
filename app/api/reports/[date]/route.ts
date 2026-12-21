import { NextResponse } from "next/server";
import { getDailyReport } from "@/lib/reports";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ date: string }> },
) {
  try {
    const { date } = await params;
    const report = await getDailyReport(date);
    if (!report) {
      return NextResponse.json({ error: "Not found" }, {
        status: 404, headers: { "Cache-Control": "no-store" },
      });
    }
    return NextResponse.json(report, {
      headers: { "Cache-Control": "public, s-maxage=60" },
    });
  } catch (error) {
    console.error("[api/reports/date] Failed:", error);
    return NextResponse.json({ error: "Failed" }, {
      status: 500, headers: { "Cache-Control": "no-store" },
    });
  }
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
