import { NextResponse } from "next/server";
import { getSourceStatuses } from "@/lib/sources";
import { getCachedSources, setCachedSources } from "@/lib/cache";

export async function GET() {
  try {
    const cached = await getCachedSources();
    const response = cached ?? {
      sources: await getSourceStatuses(),
      updatedAt: new Date().toISOString(),
    };
    const unknown = response.sources.every((source) => source.status === "unknown");
    if (!cached && !unknown) await setCachedSources(response);
    return NextResponse.json(response, {
      headers: {
        "Cache-Control": unknown ? "no-store" : "public, s-maxage=60, stale-while-revalidate=300",
      },
    });
  } catch (error) {
    console.error("[api/sources] Failed:", error);
    return NextResponse.json(
      { error: "Failed to fetch source status" },
      { status: 503 }
    );
  }
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// KV 走 fetch，必须绕开 Next 的 Data Cache
export const fetchCache = "force-no-store";
