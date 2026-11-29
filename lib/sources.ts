import type { RawSignal, SourceKey, SourceRun, SourceStatus } from "./types.ts";
import { getCachedTrending, getLastGoodTrending } from "./cache.ts";
import { fetchText } from "./http.ts";
import { SOURCE_DEFINITIONS, SOURCE_ORDER } from "./sources/definitions.ts";
import {
  parseArxivFeed,
  parseGitHubTrending,
  parseHuggingFaceModels,
} from "./sources/parsers.ts";

/**
 * The Wire's Sources are three public, zero-key endpoints. Each adapter has the
 * same contract — fetch a payload, hand it to a pure parser in
 * `lib/sources/parsers.ts`, return RawSignals plus a readable metric label.
 *
 * There is deliberately no fallback to a paid general-purpose search API:
 * asking a search engine for "the latest from one specific platform" is how
 * the old pipeline ended up ranking listing pages and aggregators.
 */

const GITHUB_TRENDING_URL = "https://github.com/trending?since=daily";
const ARXIV_API_URL =
  "https://export.arxiv.org/api/query?search_query=cat:cs.AI+OR+cat:cs.LG+OR+cat:cs.CL&sortBy=submittedDate&sortOrder=descending&max_results=15";
const HUGGINGFACE_MODELS_URL =
  "https://huggingface.co/api/models?sort=trendingScore&direction=-1&limit=15";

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

const SOURCE_FETCHERS: Record<SourceKey, () => Promise<RawSignal[]>> = {
  github: fetchGitHubTrending,
  arxiv: fetchArxiv,
  huggingface: fetchHuggingFace,
};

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
    SOURCE_ORDER.map((source) => runSource(source, SOURCE_FETCHERS[source])),
  );
  return {
    signals: results.flatMap((result) => result.signals),
    runs: results.map((result) => result.run),
  };
}

/**
 * Source Desk：读缓存里的真实运行结果，不再编造「全部 ok、延迟 0ms」。
 * 调用方手上已经有本轮 `runs`（例如 /signals 刚跑完 `getTrending()`）时直接传进来，
 * 免得冷启动时并发去读一次还没写入的缓存。
 */
export async function getSourceStatuses(runs?: SourceRun[]): Promise<SourceStatus[]> {
  // 小时窗口刚过期时也尽量给出最近一次真实结果，而不是「unknown」。
  const cached = runs ? null : (await getCachedTrending()) ?? (await getLastGoodTrending());
  const bySource = new Map(
    (runs ?? cached?.sources ?? []).map((run) => [run.source, run]),
  );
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
