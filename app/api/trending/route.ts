import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getTrending, refreshTrending } from "@/lib/aggregator";

function tokenMatches(candidate: string | null): boolean {
  const expected = process.env.REFRESH_TOKEN;
  if (!expected || !candidate) return false;
  const provided = Buffer.from(candidate);
  const wanted = Buffer.from(expected);
  if (provided.length !== wanted.length) return false;
  return timingSafeEqual(provided, wanted);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const refreshToken = request.headers.get("x-refresh-token") ?? searchParams.get("refresh");

  try {
    if (refreshToken) {
      if (!tokenMatches(refreshToken)) {
        return NextResponse.json({ error: "Invalid refresh token" }, { status: 401 });
      }
      const data = await refreshTrending();
      return NextResponse.json(data, {
        headers: { "Cache-Control": "no-store" },
      });
    }

    const data = await getTrending();
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": data.signals.length === 0 || data.stale
          ? "no-store"
          : "public, s-maxage=60, stale-while-revalidate=300",
      },
    });
  } catch (error) {
    console.error("[api/trending] Failed:", error);
    return NextResponse.json({ error: "Failed to fetch trending signals" }, { status: 503 });
  }
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// KV 走 fetch，必须绕开 Next 的 Data Cache
export const fetchCache = "force-no-store";
export const maxDuration = 30;
