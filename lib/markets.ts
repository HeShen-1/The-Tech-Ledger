import {
  getCachedMarkets,
  getLastGoodMarkets,
  setCachedMarkets,
  setLastGoodMarkets,
} from "./cache.ts";
import { fetchJson } from "./http.ts";
import { parseEastmoneyIndices, parseThsHotList } from "./markets/parsers.ts";
import { createSingleFlight } from "./single-flight.ts";
import type {
  LocalizedText,
  MarketHotName,
  MarketIndexQuote,
  MarketsResponse,
} from "./types.ts";
import marketsConfig from "../content/markets.json" with { type: "json" };

/**
 * The Markets feed: three index quotes from Eastmoney and the AI-chain hot
 * names from THS, filtered by a reviewable concept allow-list kept as content
 * (`content/markets.json`) so the strip can be retargeted without a code change.
 *
 * Both endpoints are unofficial. Mitigations: hourly UTC cache, factual fields
 * only, visible attribution + disclaimer, and graceful degradation. Keep live
 * rows from either feed, falling back to the last complete snapshot only if both fail.
 */

interface MarketsConfig {
  hotLimit: number;
  indexCodes: string[];
  conceptAllowList: string[];
  /** Both editions read the same feed; the legal copy is the one localized field. */
  attribution: LocalizedText;
  disclaimer: LocalizedText;
}

const config = marketsConfig as MarketsConfig;
const indexCodes = config.indexCodes.map((id) => id.split(".")[1]);

function hasCompleteQuotes(indices: MarketIndexQuote[]): boolean {
  return indexCodes.every((code) => indices.some((quote) => quote.code === code));
}

const EASTMONEY_FIELDS = "f2,f3,f4,f12,f14";

const EASTMONEY_INDEX_URL = `https://push2.eastmoney.com/api/qt/ulist.np/get?fltt=2&secids=${config.indexCodes.join(
  ",",
)}&fields=${EASTMONEY_FIELDS}`;
const THS_HOT_URL =
  "https://dq.10jqka.com.cn/fuyao/hot_list_data/out/hot_list/v1/stock?stock_type=a&type=hour&list_type=normal";

async function fetchIndexQuotes(): Promise<MarketIndexQuote[]> {
  const payload = await fetchJson(EASTMONEY_INDEX_URL, "https://quote.eastmoney.com/");
  const quotes = parseEastmoneyIndices(payload);
  if (quotes.length === 0) {
    throw new Error("Eastmoney 没有返回有效指数报价");
  }
  return quotes;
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
  const [indexResult, hotResult] = await Promise.allSettled([
    fetchIndexQuotes(),
    fetchHotNames(),
  ]);

  if (indexResult.status === "rejected") {
    console.error("[markets] index quotes failed:", indexResult.reason);
  }
  if (hotResult.status === "rejected") {
    console.error("[markets] hot names failed:", hotResult.reason);
  }

  const indices = indexResult.status === "fulfilled" ? indexResult.value : [];
  const hot = hotResult.status === "fulfilled" ? hotResult.value : [];
  const hasRows = indices.length > 0 || hot.length > 0;
  const healthy = hasCompleteQuotes(indices) && hot.length > 0;
  if (!hasRows) {
    const lastGood = await getLastGoodMarkets();
    if (lastGood) return { ...lastGood, healthy: false, partial: false, stale: true };
  }

  const response: MarketsResponse = {
    indices,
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
    cached?.healthy && !cached.stale && !cached.partial &&
    hasCompleteQuotes(cached.indices) && cached.hot.length > 0
  ) {
    return cached;
  }
  return coldPath(buildMarkets);
}
