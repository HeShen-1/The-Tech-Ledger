import { NextResponse } from "next/server";
import { getMarkets } from "@/lib/markets";

/**
 * Independently verifiable Markets feed. A healthy payload is cacheable for a
 * minute at the CDN on top of the session-aware KV window (3 min open / 30 min
 * closed); a failed or partial fetch is `no-store` so it cannot stick.
 */
export async function GET() {
  try {
    const data = await getMarkets();
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": !data.healthy || data.stale || data.partial
          ? "no-store"
          : "public, s-maxage=60, stale-while-revalidate=120",
      },
    });
  } catch (error) {
    console.error("[api/markets] Failed:", error);
    return NextResponse.json(
      { error: "Failed to fetch markets" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// KV 走 fetch，必须绕开 Next 的 Data Cache
export const fetchCache = "force-no-store";
export const maxDuration = 30;
