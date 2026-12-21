import {
  getCachedMarkets,
  getLastGoodMarkets,
  setCachedMarkets,
  setLastGoodMarkets,
} from "./cache.ts";
import { fetchGbkText, fetchJson } from "./http.ts";
import {
  parseTencentQuotes,
  parseThsHotList,
  type IndexDescriptor,
  type TechStockDescriptor,
} from "./markets/parsers.ts";
import { createSingleFlight } from "./single-flight.ts";
import type {
  LocalizedText,
  MarketHotName,
  MarketIndexQuote,
  MarketsResponse,
  MarketTechStock,
} from "./types.ts";
import marketsConfig from "../content/markets.json" with { type: "json" };

/**
 * The Markets feed:
 * - Global tech & benchmark indices (CN / HK / US) + global AI core tech stocks
 *   from Tencent Finance public quotes (`qt.gtimg.cn`), one batched request.
 * - A-share AI-chain hot names from THS, filtered by a reviewable concept
 *   allow-list kept as content (`content/markets.json`).
 *
 * Both endpoints are unofficial. Mitigations: dynamic session-aware KV cache
 * (3 min during CN/HK/US trading hours, 30 min off-hours), single-flight
 * deduplication, factual fields only, visible attribution + disclaimer, and
 * graceful degradation. Keep live rows from whichever feed succeeded, falling
 * back to the last complete snapshot only when every feed fails.
 */

interface MarketsConfig {
  hotLimit: number;
  indices: IndexDescriptor[];
  techStocks: TechStockDescriptor[];
  conceptAllowList: string[];
  /** Both editions read the same feed; the legal copy is the one localized field. */
  attribution: LocalizedText;
  disclaimer: LocalizedText;
}

const config = marketsConfig as MarketsConfig;
const indexCodes = config.indices.map((entry) => entry.code);
const stockCodes = config.techStocks.map((entry) => entry.code);

function hasCompleteQuotes(
  indices: MarketIndexQuote[],
  techStocks: MarketTechStock[],
): boolean {
  return (
    indexCodes.every((code) => indices.some((quote) => quote.code === code)) &&
    stockCodes.every((code) => techStocks.some((quote) => quote.code === code))
  );
}

const ALL_TENCENT_SYMBOLS = [
  ...config.indices.map((entry) => entry.symbol),
  ...config.techStocks.map((entry) => entry.symbol),
].join(",");

const TENCENT_QUOTE_URL = `https://qt.gtimg.cn/q=${ALL_TENCENT_SYMBOLS}`;
const THS_HOT_URL =
  "https://dq.10jqka.com.cn/fuyao/hot_list_data/out/hot_list/v1/stock?stock_type=a&type=hour&list_type=normal";

async function fetchGlobalQuotes(): Promise<{
  indices: MarketIndexQuote[];
  techStocks: MarketTechStock[];
}> {
  const raw = await fetchGbkText(TENCENT_QUOTE_URL, "https://gu.qq.com/");
  const parsed = parseTencentQuotes(raw, config.indices, config.techStocks);
  if (parsed.indices.length === 0 && parsed.techStocks.length === 0) {
    throw new Error("腾讯财经没有返回有效指数或科技股报价");
  }
  return parsed;
}

async function fetchHotNames(): Promise<MarketHotName[]> {
  const payload = await fetchJson(THS_HOT_URL, "https://eq.10jqka.com.cn/");
  const hot = parseThsHotList(payload, config.conceptAllowList, config.hotLimit);
  if (hot.length === 0) {
    throw new Error("THS 热度榜没有匹配 AI 产业链概念的个股");
  }
  return hot;
}

async function buildMarkets(): Promise<MarketsResponse> {
  const [quotesResult, hotResult] = await Promise.allSettled([
    fetchGlobalQuotes(),
    fetchHotNames(),
  ]);

  if (quotesResult.status === "rejected") {
    console.error("[markets] global quotes failed:", quotesResult.reason);
  }
  if (hotResult.status === "rejected") {
    console.error("[markets] hot names failed:", hotResult.reason);
  }

  const indices = quotesResult.status === "fulfilled" ? quotesResult.value.indices : [];
  const techStocks = quotesResult.status === "fulfilled" ? quotesResult.value.techStocks : [];
  const hot = hotResult.status === "fulfilled" ? hotResult.value : [];
  const hasRows = indices.length > 0 || techStocks.length > 0 || hot.length > 0;
  const healthy = hasCompleteQuotes(indices, techStocks) && hot.length > 0;
  if (!hasRows) {
    const lastGood = await getLastGoodMarkets();
    if (lastGood) return { ...lastGood, healthy: false, partial: false, stale: true };
  }

  const response: MarketsResponse = {
    indices,
    techStocks,
    hot,
    updatedAt: new Date().toISOString(),
    healthy,
    partial: hasRows && !healthy,
    stale: false,
    attribution: config.attribution,
    disclaimer: config.disclaimer,
  };

  // A partial response can render but must retry the missing feed next time.
  if (healthy) {
    await Promise.all([setCachedMarkets(response), setLastGoodMarkets(response)]);
  }
  return response;
}

const coldPath = createSingleFlight<MarketsResponse>();

export async function getMarkets(): Promise<MarketsResponse> {
  const cached = await getCachedMarkets();
  if (
    cached?.healthy &&
    !cached.stale &&
    !cached.partial &&
    hasCompleteQuotes(cached.indices, cached.techStocks ?? []) &&
    cached.hot.length > 0
  ) {
    return cached;
  }
  return coldPath(buildMarkets);
}
