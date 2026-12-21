import { kv } from "@vercel/kv";
import type { MarketsResponse, TrendingResponse, SourcesResponse } from "./types.ts";

const SOURCES_KEY = "sources:latest";
/** 最近一次成功抓取，无过期时间：上游全挂时用它兜底 */
const LAST_GOOD_KEY = "trending:last:v3";
const LAST_GOOD_MARKETS_KEY = "markets:last:v1";
/** 结构变更时递增，避免旧缓存被当成新结构读出来 */
const KEY_VERSION = "v3";
const MARKETS_VERSION = "v1";
const SOURCES_TTL = 300;

interface MemoryEntry<T> {
  value: T;
  expiresAt: number | null;
}

interface MemoryStore {
  entries: Map<string, MemoryEntry<unknown>>;
}

const GLOBAL_CACHE_KEY = "__techLedgerMemoryCache__";

/**
 * Process-local fallback cache used ONLY when Vercel KV is unavailable (e.g.
 * local development without `.env.local`). Honors the exact same UTC hourly
 * keys and never-cache-empty/unhealthy invariants as KV, while keeping KV
 * authoritative in production so cross-instance refreshes take effect at once.
 */
function getMemoryStore(): MemoryStore {
  const g = globalThis as typeof globalThis & { [GLOBAL_CACHE_KEY]?: MemoryStore };
  if (!g[GLOBAL_CACHE_KEY]) {
    g[GLOBAL_CACHE_KEY] = { entries: new Map() };
  }
  return g[GLOBAL_CACHE_KEY];
}

function readMemory<T>(key: string): T | null {
  const store = getMemoryStore();
  const entry = store.entries.get(key);
  if (!entry) return null;
  if (entry.expiresAt !== null && Date.now() >= entry.expiresAt) {
    store.entries.delete(key);
    return null;
  }
  return entry.value as T;
}

function writeMemory<T>(key: string, value: T, ttlSeconds?: number): void {
  const store = getMemoryStore();
  const expiresAt = ttlSeconds !== undefined ? Date.now() + ttlSeconds * 1000 : null;
  store.entries.set(key, { value, expiresAt });
}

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
    (value) =>
      value === "xxx" || value === "sk-xxx" || value === "fc-xxx" ||
      value?.endsWith("/xxx") || value?.includes("://xxx"),
  );
  return configured && !placeholder;
}

/**
 * 缓存键按 UTC 小时滚动（文档承诺的是 UTC，不是服务器本地时区）。
 * 同一个小时的并发/重复读取共用一份数据，跨小时自动换新。
 */
function hourlyKey(prefix: string, version: string, now = new Date()): string {
  return `${prefix}:${version}:${now.toISOString().slice(0, 13)}`;
}

function secondsUntilNextUtcHour(now = new Date()): number {
  const nextHour = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
    now.getUTCHours() + 1,
  );
  // 至少 1 秒：Redis 的 ex:0 是非法过期时间
  return Math.max(1, Math.floor((nextHour - now.getTime()) / 1000));
}

export async function getCachedTrending(): Promise<TrendingResponse | null> {
  const key = hourlyKey("trending:hourly", KEY_VERSION);
  if (!kvAvailable()) return readMemory<TrendingResponse>(key);
  try {
    return await kv.get<TrendingResponse>(key);
  } catch (error) {
    console.error("[cache] KV read failed:", error);
    return null;
  }
}

export async function setCachedTrending(data: TrendingResponse): Promise<void> {
  const key = hourlyKey("trending:hourly", KEY_VERSION);
  const ttl = secondsUntilNextUtcHour();
  if (!kvAvailable()) {
    writeMemory(key, data, ttl);
    return;
  }
  try {
    await kv.set(key, data, { ex: ttl });
  } catch (error) {
    console.error("[cache] KV write failed:", error);
  }
}

export async function getLastGoodTrending(): Promise<TrendingResponse | null> {
  if (!kvAvailable()) return readMemory<TrendingResponse>(LAST_GOOD_KEY);
  try {
    return await kv.get<TrendingResponse>(LAST_GOOD_KEY);
  } catch (error) {
    console.error("[cache] KV last-good read failed:", error);
    return null;
  }
}

export async function setLastGoodTrending(data: TrendingResponse): Promise<void> {
  if (!kvAvailable()) {
    writeMemory(LAST_GOOD_KEY, data);
    return;
  }
  try {
    await kv.set(LAST_GOOD_KEY, data);
  } catch (error) {
    console.error("[cache] KV last-good write failed:", error);
  }
}

export async function getCachedSources(): Promise<SourcesResponse | null> {
  if (!kvAvailable()) return readMemory<SourcesResponse>(SOURCES_KEY);
  try {
    return await kv.get<SourcesResponse>(SOURCES_KEY);
  } catch (error) {
    console.error("[cache] KV sources read failed:", error);
    return null;
  }
}

export async function setCachedSources(data: SourcesResponse, ttl = SOURCES_TTL): Promise<void> {
  if (!kvAvailable()) {
    writeMemory(SOURCES_KEY, data, ttl);
    return;
  }
  try {
    await kv.set(SOURCES_KEY, data, { ex: ttl });
  } catch (error) {
    console.error("[cache] KV sources write failed:", error);
  }
}

/* --------------------------------- markets -------------------------------- */

/** Healthy Markets payloads only; a failed fetch is never cached. */
export async function getCachedMarkets(): Promise<MarketsResponse | null> {
  const key = hourlyKey("markets:hourly", MARKETS_VERSION);
  if (!kvAvailable()) return readMemory<MarketsResponse>(key);
  try {
    return await kv.get<MarketsResponse>(key);
  } catch (error) {
    console.error("[cache] KV markets read failed:", error);
    return null;
  }
}

export async function setCachedMarkets(data: MarketsResponse): Promise<void> {
  const key = hourlyKey("markets:hourly", MARKETS_VERSION);
  const ttl = secondsUntilNextUtcHour();
  if (!kvAvailable()) {
    writeMemory(key, data, ttl);
    return;
  }
  try {
    await kv.set(key, data, { ex: ttl });
  } catch (error) {
    console.error("[cache] KV markets write failed:", error);
  }
}

export async function getLastGoodMarkets(): Promise<MarketsResponse | null> {
  if (!kvAvailable()) return readMemory<MarketsResponse>(LAST_GOOD_MARKETS_KEY);
  try {
    return await kv.get<MarketsResponse>(LAST_GOOD_MARKETS_KEY);
  } catch (error) {
    console.error("[cache] KV last-good markets read failed:", error);
    return null;
  }
}

export async function setLastGoodMarkets(data: MarketsResponse): Promise<void> {
  if (!kvAvailable()) {
    writeMemory(LAST_GOOD_MARKETS_KEY, data);
    return;
  }
  try {
    await kv.set(LAST_GOOD_MARKETS_KEY, data);
  } catch (error) {
    console.error("[cache] KV last-good markets write failed:", error);
  }
}
