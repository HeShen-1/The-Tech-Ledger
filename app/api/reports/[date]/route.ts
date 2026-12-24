import { recordRouteError } from "@/lib/request-errors";
import { NextResponse } from "next/server";
import { getDailyReport } from "@/lib/reports";

export async function GET(
  request: Request,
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
    recordRouteError(request, error);
    return NextResponse.json({ error: "Failed" }, {
      status: 500, headers: { "Cache-Control": "no-store" },
    });
  }
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
