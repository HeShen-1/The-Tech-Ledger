/**
 * Primary Sources fetched by the Wire. A Source is a platform endpoint with one
 * adapter, one metric and one half-life (see `docs/adr` once #19 lands).
 */
export type SourceKey = "github" | "arxiv" | "huggingface";

/**
 * Source keys that no longer exist in the pipeline but may still sit inside
 * stored Report snapshots. Renderers must tolerate them; nothing fetches them.
 */
export type RetiredSourceKey = "hackernews" | "blog";

export type AnySourceKey = SourceKey | RetiredSourceKey;

/** 单个信号在投递到 UI 之前的原始形态 */
export interface RawSignal {
  title: string;
  url: string;
  source: SourceKey;
  score: number;
  /** Source-specific, human-readable metric ("⭐ 1,219 today"). */
  metricLabel?: string;
  summary?: string;
  timestamp?: string;
  category?: string;
}

/** 采样一个来源的结果，供 Source Desk 展示真实健康度 */
export interface SourceRun {
  source: SourceKey;
  status: "ok" | "timeout" | "error" | "skipped";
  latency: number;
  count: number;
  error?: string;
}

export interface Signal {
  id: string;
  title: string;
  url: string;
  source: SourceKey;
  sourceLabel: string;
  /** 该来源自身的原始指标（GitHub 今日星数、HF trendingScore 等），用于展示 */
  score: number;
  scoreLabel: string;
  /**
   * 0–1 的归一化排名分。各来源取自己的头部，避免 GitHub 的星数量级压掉
   * 其他来源；排序用 rankScore × 时效衰减。
   */
  rankScore: number;
  timestamp: string;
  summary: string | null;
  readTime: number | null;
  category: string;
}

export interface SourceStatus {
  name: string;
  /** unknown = 还没有任何一次抓取结果可依据 */
  status: SourceRun["status"] | "unknown";
  latency: number;
  count: number;
}

export interface TrendingResponse {
  signals: Signal[];
  total: number;
  cached: boolean;
  cachedAt: string | null;
  stale: boolean;
  sources?: SourceRun[];
}

export interface SourcesResponse {
  sources: SourceStatus[];
  updatedAt: string;
}

/* --------------------------------- markets -------------------------------- */

/**
 * A short piece of editorial copy that ships in both editions. Content (Digest
 * Items, market rows) is not translated; chrome and legal copy are.
 */
export interface LocalizedText {
  zh: string;
  en: string;
}

/** One index quote in the Markets feed. Factual fields only. */
export interface MarketIndexQuote {
  name: string;
  code: string;
  price: number;
  change: number;
  changePercent: number;
  quoteUrl: string;
}

/** One AI-chain hot name in the Markets feed. Factual fields only. */
export interface MarketHotName {
  name: string;
  code: string;
  changePercent: number;
  /** Vendor heat value (同花顺热度), kept as a number, never as commentary. */
  heat: number;
  concepts: string[];
  quoteUrl: string;
}

export interface MarketsResponse {
  indices: MarketIndexQuote[];
  hot: MarketHotName[];
  updatedAt: string;
  healthy: boolean;
  attribution: LocalizedText;
  disclaimer: LocalizedText;
}
