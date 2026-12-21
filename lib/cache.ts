import { getKvNamespace, kvGet, kvSet } from "./kv.ts";
import { marketsCacheTtlSeconds } from "./markets/session.ts";
import type { MarketsResponse, TrendingResponse, SourcesResponse } from "./types.ts";

export { kvAvailable } from "./kv.ts";

const SOURCES_KEY = "sources:latest";
/** 最近一次成功抓取，无过期时间：上游全挂时用它兜底 */
const LAST_GOOD_KEY = "trending:last:v3";
const LAST_GOOD_MARKETS_KEY = "markets:last:v2";
/** 结构变更时递增，避免旧缓存被当成新结构读出来 */
const KEY_VERSION = "v3";
const MARKETS_VERSION = "v2";
const SOURCES_TTL = 300;

interface MemoryEntry<T> {
  value: T;
  expiresAt: number | null;
}

interface MemoryStore {
  entries: Map<string, MemoryEntry<unknown>>;
}

const GLOBAL_CACHE_KEY = "__techLedgerMemoryCache__";

/** Only used without a LEDGER_KV binding. KV errors must not switch stores. */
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
  return Math.max(1, Math.floor((nextHour - now.getTime()) / 1000));
}

async function readCache<T>(key: string): Promise<T | null> {
  const ns = await getKvNamespace();
  if (!ns) return readMemory<T>(key);
  try {
    return await kvGet<T>(key, ns);
  } catch (error) {
    console.error("[cache] KV read failed:", key, error);
    return null;
  }
}

async function writeCache<T>(key: string, data: T, ttl?: number): Promise<void> {
  const ns = await getKvNamespace();
  if (!ns) return writeMemory(key, data, ttl);
  try {
    await kvSet(key, data, ttl, ns);
  } catch (error) {
    console.error("[cache] KV write failed:", key, error);
  }
}

export async function getCachedTrending(): Promise<TrendingResponse | null> {
  return readCache(hourlyKey("trending:hourly", KEY_VERSION));
}

export async function setCachedTrending(data: TrendingResponse): Promise<void> {
  if (data.stale || !data.signals.length) return;
  const now = new Date();
  await writeCache(hourlyKey("trending:hourly", KEY_VERSION, now), data, secondsUntilNextUtcHour(now));
}

export async function getLastGoodTrending(): Promise<TrendingResponse | null> {
  return readCache(LAST_GOOD_KEY);
}

export async function setLastGoodTrending(data: TrendingResponse): Promise<void> {
  if (data.stale || !data.signals.length) return;
  await writeCache(LAST_GOOD_KEY, data);
}

export async function getCachedSources(): Promise<SourcesResponse | null> {
  return readCache(SOURCES_KEY);
}

export async function setCachedSources(data: SourcesResponse, ttl = SOURCES_TTL): Promise<void> {
  if (data.sources.every((source) => source.status === "unknown")) return;
  await writeCache(SOURCES_KEY, data, ttl);
}

/* --------------------------------- markets -------------------------------- */

function marketsWindow(now = new Date()): { key: string; ttlSeconds: number } {
  const bucketSeconds = marketsCacheTtlSeconds(now);
  const bucketMs = bucketSeconds * 1000;
  const bucketIndex = Math.floor(now.getTime() / bucketMs);
  const nextBucketMs = (bucketIndex + 1) * bucketMs;
  const remainingSeconds = Math.max(1, Math.floor((nextBucketMs - now.getTime()) / 1000));
  return {
    key: `markets:live:${MARKETS_VERSION}:${bucketSeconds}:${bucketIndex}`,
    ttlSeconds: remainingSeconds,
  };
}

function cacheableMarkets(data: MarketsResponse): boolean {
  return (
    data.healthy &&
    !data.stale &&
    !data.partial &&
    data.indices.length > 0 &&
    data.hot.length > 0
  );
}

export async function getCachedMarkets(): Promise<MarketsResponse | null> {
  return readCache(marketsWindow().key);
}

export async function setCachedMarkets(data: MarketsResponse): Promise<void> {
  if (!cacheableMarkets(data)) return;
  const { key, ttlSeconds } = marketsWindow(new Date());
  await writeCache(key, data, ttlSeconds);
}

export async function getLastGoodMarkets(): Promise<MarketsResponse | null> {
  return readCache(LAST_GOOD_MARKETS_KEY);
}

export async function setLastGoodMarkets(data: MarketsResponse): Promise<void> {
  if (!cacheableMarkets(data)) return;
  await writeCache(LAST_GOOD_MARKETS_KEY, data);
}
