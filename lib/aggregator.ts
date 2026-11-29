import { createHash } from "node:crypto";
import type { Signal, RawSignal, SourceKey, TrendingResponse } from "./types";
import { fetchAllSources } from "./sources";
import { deduplicateSignals } from "./dedup";
import {
  getCachedTrending,
  getLastGoodTrending,
  setCachedTrending,
  setLastGoodTrending,
} from "./cache";

const MAX_SIGNALS = 20;

// 冷缓存并发请求共享同一次抓取 + 计算，避免 N 个实例各打一遍上游
const inFlight = new Map<string, Promise<TrendingResponse>>();

function scoreLabel(source: Signal["source"], score: number): string {
  switch (source) {
    case "github":
      return `↑ ⭐ ${score.toLocaleString()} today`;
    case "hackernews":
      return `▲ ${score.toFixed(2)}`;
    case "arxiv":
      return `📄 ${score.toFixed(2)}`;
    case "blog":
      return `↗ ${score.toFixed(2)}`;
  }
}

function sourceLabel(source: Signal["source"]): string {
  switch (source) {
    case "github":
      return "github.com";
    case "hackernews":
      return "news.ycombinator.com";
    case "arxiv":
      return "arxiv.org";
    case "blog":
      return "Engineering Blog";
  }
}

function estimateReadTime(summary: string | null): number | null {
  if (!summary) return null;
  return Math.max(1, Math.round(summary.split(/\s+/).length / 200));
}

/** 完整 URL 的哈希：旧的 base64 截断让同一域名共用一个 id（重复 key / 重复 DOM id） */
function generateId(url: string): string {
  return createHash("sha256").update(url).digest("hex").slice(0, 16);
}

const HALF_LIFE_HOURS: Record<SourceKey, number> = {
  github: 6,
  hackernews: 12,
  blog: 48,
  arxiv: 168,
};

function timeDecay(timestamp: string, source: SourceKey): number {
  const ageHours = (Date.now() - new Date(timestamp).getTime()) / (1000 * 60 * 60);
  if (!Number.isFinite(ageHours) || ageHours < 0) return 1;
  return Math.exp((-Math.LN2 * ageHours) / HALF_LIFE_HOURS[source]);
}

/**
 * 每个来源按自身排序归一化到 0–1，再跨源比较。
 * 否则 GitHub 的「今日星数」（数百上千）会永远压掉 0–1 的相关度分数。
 */
function normalizeRankBySource(raw: RawSignal[]): Map<RawSignal, number> {
  const groups = new Map<SourceKey, RawSignal[]>();
  for (const signal of raw) {
    const list = groups.get(signal.source);
    if (list) list.push(signal);
    else groups.set(signal.source, [signal]);
  }
  const ranks = new Map<RawSignal, number>();
  for (const list of Array.from(groups.values())) {
    const sorted = [...list].sort((a, b) => b.score - a.score);
    sorted.forEach((signal, index) => {
      const rank = sorted.length === 1 ? 1 : 1 - (index / (sorted.length - 1)) * 0.9;
      ranks.set(signal, rank);
    });
  }
  return ranks;
}

function transformToSignals(raw: RawSignal[]): Signal[] {
  const ranks = normalizeRankBySource(raw);
  return raw.map((signal) => ({
    id: generateId(signal.url),
    title: signal.title,
    url: signal.url,
    source: signal.source,
    sourceLabel: sourceLabel(signal.source),
    score: signal.score,
    scoreLabel: scoreLabel(signal.source, signal.score),
    rankScore: ranks.get(signal) ?? 0,
    timestamp: signal.timestamp ?? new Date().toISOString(),
    summary: signal.summary ?? null,
    readTime: estimateReadTime(signal.summary ?? null),
    category: signal.category ?? "Tech",
  }));
}

function rankSignals(signals: Signal[]): Signal[] {
  return signals
    .map((signal) => ({ ...signal, rankScore: signal.rankScore * timeDecay(signal.timestamp, signal.source) }))
    .sort((a, b) => b.rankScore - a.rankScore);
}

async function buildTrending(): Promise<TrendingResponse> {
  const { signals: raw, runs } = await fetchAllSources();
  const deduped = deduplicateSignals(raw);
  const total = deduped.length;

  // 空结果绝不写缓存：一次坏的早晨不该把整站冰封到午夜
  if (total === 0) {
    const lastGood = await getLastGoodTrending();
    if (lastGood) {
      console.error("[aggregator] 全部来源无结果，回落到最近一次成功数据");
      return { ...lastGood, cached: true, stale: true, sources: runs };
    }
    return { signals: [], total: 0, cached: false, cachedAt: null, stale: false, sources: runs };
  }

  const ranked = rankSignals(transformToSignals(deduped)).slice(0, MAX_SIGNALS);
  const response: TrendingResponse = {
    signals: ranked,
    total,
    cached: false,
    cachedAt: new Date().toISOString(),
    stale: false,
    sources: runs,
  };
  await setCachedTrending(response);
  await setLastGoodTrending(response);
  return response;
}

function coldPath(): Promise<TrendingResponse> {
  const key = "trending";
  const existing = inFlight.get(key);
  if (existing) return existing;
  const promise = buildTrending().finally(() => inFlight.delete(key));
  inFlight.set(key, promise);
  return promise;
}

export async function getTrending(): Promise<TrendingResponse> {
  const cached = await getCachedTrending();
  if (cached && cached.signals.length > 0) {
    return { ...cached, cached: true, stale: false };
  }
  return coldPath();
}

export async function refreshTrending(): Promise<TrendingResponse> {
  return coldPath();
}
