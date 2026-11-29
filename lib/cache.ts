import { kv } from "@vercel/kv";
import type { TrendingResponse, SourcesResponse } from "./types";

const SOURCES_KEY = "sources:latest";
/** 最近一次成功抓取，无过期时间：上游全挂时用它兜底 */
const LAST_GOOD_KEY = "trending:last";
/** 结构变更时递增，避免旧缓存被当成新结构读出来 */
const KEY_VERSION = "v2";
const DEFAULT_TTL = 300;

/**
 * 唯一的可用性判定。`@vercel/kv` 需要 REST URL + TOKEN；只有 `KV_URL`
 * 的老配置也算配置过。占位符一律视为不可用，避免 SSR 卡住。
 */
export function kvAvailable(): boolean {
  const restUrl = process.env.KV_REST_API_URL;
  const restToken = process.env.KV_REST_API_TOKEN;
  const legacyUrl = process.env.KV_URL;
  const configured = Boolean(restUrl && restToken) || Boolean(legacyUrl);
  const placeholder = [restUrl, restToken, legacyUrl].some(
    (value) => Boolean(value) && value!.includes("xxx"),
  );
  return configured && !placeholder;
}

/** 缓存键按 UTC 日期滚动（文档承诺的是 UTC，不是服务器本地时区） */
function dailyKey(now = new Date()): string {
  return `trending:daily:${KEY_VERSION}:${now.toISOString().slice(0, 10)}`;
}

function secondsUntilUtcMidnight(now = new Date()): number {
  const midnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
  );
  // 至少 1 秒：Redis 的 ex:0 是非法过期时间
  return Math.max(1, Math.floor((midnight - now.getTime()) / 1000));
}

export async function getCachedTrending(): Promise<TrendingResponse | null> {
  if (!kvAvailable()) return null;
  try {
    return await kv.get<TrendingResponse>(dailyKey());
  } catch (error) {
    console.error("[cache] KV read failed:", error);
    return null;
  }
}

export async function setCachedTrending(data: TrendingResponse): Promise<void> {
  if (!kvAvailable()) return;
  try {
    await kv.set(dailyKey(), data, { ex: secondsUntilUtcMidnight() });
  } catch (error) {
    console.error("[cache] KV write failed:", error);
  }
}

export async function getLastGoodTrending(): Promise<TrendingResponse | null> {
  if (!kvAvailable()) return null;
  try {
    return await kv.get<TrendingResponse>(LAST_GOOD_KEY);
  } catch (error) {
    console.error("[cache] KV last-good read failed:", error);
    return null;
  }
}

export async function setLastGoodTrending(data: TrendingResponse): Promise<void> {
  if (!kvAvailable()) return;
  try {
    await kv.set(LAST_GOOD_KEY, data);
  } catch (error) {
    console.error("[cache] KV last-good write failed:", error);
  }
}

export async function getCachedSources(): Promise<SourcesResponse | null> {
  if (!kvAvailable()) return null;
  try {
    return await kv.get<SourcesResponse>(SOURCES_KEY);
  } catch (error) {
    console.error("[cache] KV sources read failed:", error);
    return null;
  }
}

export async function setCachedSources(data: SourcesResponse, ttl = DEFAULT_TTL): Promise<void> {
  if (!kvAvailable()) return;
  try {
    await kv.set(SOURCES_KEY, data, { ex: ttl });
  } catch (error) {
    console.error("[cache] KV sources write failed:", error);
  }
}
