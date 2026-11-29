import { getCachedMarkets, setCachedMarkets } from "./cache";
import { parseEastmoneyIndices, parseThsHotList } from "./markets/parsers";
import type {
  LocalizedText,
  MarketHotName,
  MarketIndexQuote,
  MarketsResponse,
} from "./types";
import marketsConfig from "@/content/markets.json";

/**
 * The Markets feed: three index quotes from Eastmoney and the AI-chain hot
 * names from THS, filtered by a reviewable concept allow-list kept as content
 * (`content/markets.json`) so the strip can be retargeted without a code change.
 *
 * Both endpoints are unofficial. Mitigations: hourly UTC cache, factual fields
 * only, visible attribution + disclaimer, and graceful degradation — a failed
 * fetch returns no rows and marks the feed unhealthy, never a fabricated row.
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

const REQUEST_TIMEOUT_MS = 9000;
const USER_AGENT = "The-Tech-Ledger/1.0 (+https://the-tech-ledger.vercel.app)";
const EASTMONEY_FIELDS = "f2,f3,f4,f12,f14";

const EASTMONEY_INDEX_URL = `https://push2.eastmoney.com/api/qt/ulist.np/get?fltt=2&secids=${config.indexCodes.join(
  ",",
)}&fields=${EASTMONEY_FIELDS}`;
const THS_HOT_URL =
  "https://dq.10jqka.com.cn/fuyao/hot_list_data/out/hot_list/v1/stock?stock_type=a&type=hour&list_type=normal";

// 冷缓存并发请求共享同一次抓取，避免上游在第一个请求完成前被连打
const inFlight = new Map<string, Promise<MarketsResponse>>();

async function fetchJson(url: string, referer: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
        Referer: referer,
      },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`${new URL(url).hostname} 返回 HTTP ${res.status}`);
    }
    return (await res.json()) as unknown;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchIndexQuotes(): Promise<MarketIndexQuote[]> {
  const payload = await fetchJson(EASTMONEY_INDEX_URL, "https://quote.eastmoney.com/");
  const quotes = parseEastmoneyIndices(payload);
  if (quotes.length !== config.indexCodes.length) {
    throw new Error(`Eastmoney 只返回 ${quotes.length} 条指数报价`);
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
  const healthy =
    indexResult.status === "fulfilled" &&
    hotResult.status === "fulfilled" &&
    indices.length === config.indexCodes.length;

  const response: MarketsResponse = {
    indices,
    hot,
    updatedAt: new Date().toISOString(),
    healthy,
    attribution: config.attribution,
    disclaimer: config.disclaimer,
  };

  // Only a healthy payload is cached: a bad hour must retry on the next request.
  if (healthy) await setCachedMarkets(response);
  return response;
}

function coldPath(): Promise<MarketsResponse> {
  const key = "markets";
  const existing = inFlight.get(key);
  if (existing) return existing;
  const promise = buildMarkets().finally(() => inFlight.delete(key));
  inFlight.set(key, promise);
  return promise;
}

export async function getMarkets(): Promise<MarketsResponse> {
  const cached = await getCachedMarkets();
  if (cached?.healthy) return cached;
  return coldPath();
}
