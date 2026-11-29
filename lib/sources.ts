import type { RawSignal, SourceKey, SourceRun, SourceStatus } from "./types";
import { getCachedTrending, getLastGoodTrending } from "./cache";
import {
  parseArxivFeed,
  parseGitHubTrending,
  parseHuggingFaceModels,
} from "./sources/parsers";

/**
 * The Wire's Sources are three public, zero-key endpoints. Each adapter has the
 * same contract — fetch a payload, hand it to a pure parser in
 * `lib/sources/parsers.ts`, return RawSignals plus a readable metric label.
 *
 * There is deliberately no fallback to a paid general-purpose search API:
 * asking a search engine for "the latest from one specific platform" is how
 * the old pipeline ended up ranking listing pages and aggregators.
 */

/**
 * 单个上游的预算。Vercel 函数默认 10s，三个来源并行跑，留出解析与排版的余量。
 * Timeout covers the body read too — a stalled body used to hang in-flight dedup.
 */
const REQUEST_TIMEOUT_MS = 9000;

const USER_AGENT =
  "The-Tech-Ledger/1.0 (+https://the-tech-ledger.vercel.app)";

const GITHUB_TRENDING_URL = "https://github.com/trending?since=daily";
const ARXIV_API_URL =
  "https://export.arxiv.org/api/query?search_query=cat:cs.AI+OR+cat:cs.LG+OR+cat:cs.CL&sortBy=submittedDate&sortOrder=descending&max_results=15";
const HUGGINGFACE_MODELS_URL =
  "https://huggingface.co/api/models?sort=trendingScore&direction=-1&limit=15";

export interface SourceDefinition {
  key: SourceKey;
  name: string;
  /** Half-life used by `score × exp(-ageHours / halfLife)`. */
  halfLifeHours: number;
}

export const SOURCE_DEFINITIONS: SourceDefinition[] = [
  { key: "github", name: "GitHub Trending", halfLifeHours: 6 },
  { key: "arxiv", name: "arXiv", halfLifeHours: 168 },
  { key: "huggingface", name: "Hugging Face", halfLifeHours: 24 },
];

class SourceHttpError extends Error {
  constructor(status: number, host: string) {
    super(`${host} 返回 HTTP ${status}`);
    this.name = "SourceHttpError";
  }
}

async function fetchText(url: string, accept: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: accept },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) throw new SourceHttpError(res.status, new URL(url).hostname);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchGitHubTrending(): Promise<RawSignal[]> {
  const fetchedAt = new Date().toISOString();
  const html = await fetchText(GITHUB_TRENDING_URL, "text/html");
  return parseGitHubTrending(html, fetchedAt);
}

async function fetchArxiv(): Promise<RawSignal[]> {
  const fetchedAt = new Date().toISOString();
  const xml = await fetchText(ARXIV_API_URL, "application/atom+xml");
  return parseArxivFeed(xml, fetchedAt);
}

async function fetchHuggingFace(): Promise<RawSignal[]> {
  const fetchedAt = new Date().toISOString();
  const body = await fetchText(HUGGINGFACE_MODELS_URL, "application/json");
  let payload: unknown;
  try {
    payload = JSON.parse(body) as unknown;
  } catch {
    throw new Error("Hugging Face 返回了非 JSON 响应");
  }
  return parseHuggingFaceModels(payload, fetchedAt);
}

const SOURCE_FETCHERS: { source: SourceKey; run: () => Promise<RawSignal[]> }[] = [
  { source: "github", run: fetchGitHubTrending },
  { source: "arxiv", run: fetchArxiv },
  { source: "huggingface", run: fetchHuggingFace },
];

export interface FetchAllResult {
  signals: RawSignal[];
  runs: SourceRun[];
}

/** 一个来源失败不抛错，但必须留下可展示的结果 */
async function runSource(
  source: SourceKey,
  run: () => Promise<RawSignal[]>,
): Promise<{ signals: RawSignal[]; run: SourceRun }> {
  const started = Date.now();
  try {
    const signals = await run();
    return {
      signals,
      run: { source, status: "ok", latency: Date.now() - started, count: signals.length },
    };
  } catch (error) {
    const latency = Date.now() - started;
    const message = error instanceof Error ? error.message : String(error);
    const status: SourceRun["status"] =
      error instanceof Error && error.name === "AbortError" ? "timeout" : "error";
    console.error(`[sources] ${source} ${status}：${message}`);
    return {
      signals: [],
      run: { source, status, latency, count: 0, error: message },
    };
  }
}

export async function fetchAllSources(): Promise<FetchAllResult> {
  const results = await Promise.all(
    SOURCE_FETCHERS.map(({ source, run }) => runSource(source, run)),
  );
  return {
    signals: results.flatMap((result) => result.signals),
    runs: results.map((result) => result.run),
  };
}

/** Source Desk：读缓存里的真实运行结果，不再编造「全部 ok、延迟 0ms」 */
export async function getSourceStatuses(): Promise<SourceStatus[]> {
  // 小时窗口刚过期时也尽量给出最近一次真实结果，而不是「unknown」。
  const cached = (await getCachedTrending()) ?? (await getLastGoodTrending());
  const bySource = new Map((cached?.sources ?? []).map((run) => [run.source, run]));
  return SOURCE_DEFINITIONS.map(({ key, name }) => {
    const run = bySource.get(key);
    return {
      name,
      status: run?.status ?? ("unknown" as const),
      latency: run?.latency ?? 0,
      count: run?.count ?? 0,
    };
  });
}

export function sourceName(key: SourceKey): string {
  return SOURCE_DEFINITIONS.find((definition) => definition.key === key)?.name ?? key;
}
