export type SourceKey = "github" | "hackernews" | "blog" | "arxiv";

/** 单个信号在投递到 UI 之前的原始形态 */
export interface RawSignal {
  title: string;
  url: string;
  source: SourceKey;
  score: number;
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
  /** 该来源自身的原始指标（GitHub 星数、HN 相关度等），用于展示 */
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
