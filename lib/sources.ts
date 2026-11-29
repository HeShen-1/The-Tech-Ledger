import type { RawSignal, SourceKey, SourceRun, SourceStatus } from "./types";
import { getCachedTrending } from "./cache";

const FIRECRAWL_KEY = process.env.FIRECRAWL_API_KEY;
const TAVILY_KEY = process.env.TAVILY_API_KEY;
const EXA_KEY = process.env.EXA_API_KEY;

/**
 * 单个上游请求的预算。Vercel 函数默认 10s，四个来源并行跑，
 * 留出 body 读取与排版的余量。
 */
const REQUEST_TIMEOUT_MS = 6000;

class SourceHttpError extends Error {
  constructor(status: number, host: string) {
    super(`${host} 返回 HTTP ${status}`);
    this.name = "SourceHttpError";
  }
}

/** 缺少 API key 不是错误，是「跳过」——要如实反映到健康面板 */
class SourceSkippedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SourceSkippedError";
  }
}

/**
 * 超时覆盖到 body 读取完成。旧实现在拿到响应头时就清掉定时器，
 * 上游卡在 body 会让这个 promise 永久挂起，进而卡死 in-flight 去重。
 */
async function fetchJson<T>(url: string, init: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) throw new SourceHttpError(res.status, new URL(url).hostname);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

interface FirecrawlResponse {
  data?: { markdown?: string };
}

interface TavilyResult {
  title?: string;
  url?: string;
  score?: number;
  content?: string;
  published_date?: string;
}

interface TavilyResponse {
  results?: TavilyResult[];
}

interface ExaResult {
  title?: string;
  url?: string;
  score?: number;
  text?: string;
  publishedDate?: string;
}

interface ExaResponse {
  results?: ExaResult[];
}

/** Tavily 结果没有可靠发布时间；有 published_date 就用，否则记为抓取时刻 */
function timestampFrom(value?: string): string {
  if (value) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return new Date().toISOString();
}

async function fetchGitHubTrending(): Promise<RawSignal[]> {
  if (!FIRECRAWL_KEY) throw new SourceSkippedError("FIRECRAWL_API_KEY 未配置");
  const data = await fetchJson<FirecrawlResponse>("https://api.firecrawl.dev/v1/scrape", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${FIRECRAWL_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      url: "https://github.com/trending?since=daily",
      formats: ["markdown"],
    }),
  });
  return parseTrendingMarkdown(data?.data?.markdown ?? "");
}

function parseTrendingMarkdown(md: string): RawSignal[] {
  const repos: RawSignal[] = [];
  // Format:
  // ## [owner / **repo**](url)
  // description line
  // Language[stars](url) [forks](url)
  // ...
  // X,XXX stars today
  const lines = md.split("\n");
  for (let i = 0; i < lines.length && repos.length < 10; i++) {
    const headingMatch = lines[i].match(/^##\s+\[(.+?)\s*\/\s*\*?\*?(.+?)\*?\*?\]\(([^)]+)\)/);
    if (!headingMatch) continue;
    const owner = headingMatch[1].trim();
    const name = headingMatch[2].replace(/\*/g, "").replace(/\\ /g, "").replace(/\s+/g, " ").trim();
    const url = headingMatch[3];

    let summary: string | undefined;
    let cursor = i + 1;
    for (let k = i + 1; k < Math.min(i + 8, lines.length); k++) {
      const line = lines[k].trim();
      if (!line || line.startsWith("[") || line.startsWith("![")) {
        cursor = k + 1;
        continue;
      }
      if (line.match(/^[A-Za-z+#.]+[\s\[]/)) break;
      if (!summary) summary = line;
      cursor = k + 1;
    }

    let language = "Unknown";
    for (let k = cursor; k < Math.min(i + 12, lines.length); k++) {
      const langMatch = lines[k].trim().match(/^([A-Za-z+#.\s-]+?)\s*\[[\d,]+\]\(/);
      if (langMatch) {
        language = langMatch[1].trim();
        cursor = k + 1;
        break;
      }
    }

    let stars = 0;
    for (let k = cursor; k < Math.min(i + 15, lines.length); k++) {
      const starMatch = lines[k].match(/^([\d,]+)\s+stars?\s+today/);
      if (starMatch) {
        stars = parseInt(starMatch[1].replace(/,/g, ""), 10) || 0;
        break;
      }
    }

    repos.push({
      title: `${owner}/${name}`,
      url: url || `https://github.com/${owner}/${name}`,
      source: "github",
      score: stars,
      summary,
      category: language || "Unknown",
      timestamp: new Date().toISOString(),
    });
  }
  return repos;
}

async function fetchHackerNews(): Promise<RawSignal[]> {
  if (!TAVILY_KEY) throw new SourceSkippedError("TAVILY_API_KEY 未配置");
  const data = await fetchJson<TavilyResponse>("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: TAVILY_KEY,
      query: "site:news.ycombinator.com trending technology today",
      search_depth: "advanced",
      max_results: 10,
      include_answer: false,
    }),
  });
  return (data?.results ?? [])
    .filter((result) => Boolean(result.url))
    .map((result) => ({
      title: result.title ?? "Untitled",
      url: result.url ?? "",
      source: "hackernews" as const,
      score: result.score ?? 0,
      summary: result.content?.slice(0, 300),
      category: inferCategory(result.title ?? ""),
      timestamp: timestampFrom(result.published_date),
    }));
}

async function fetchArxiv(): Promise<RawSignal[]> {
  if (!EXA_KEY) throw new SourceSkippedError("EXA_API_KEY 未配置");
  const data = await fetchJson<ExaResponse>("https://api.exa.ai/search", {
    method: "POST",
    headers: { "x-api-key": EXA_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      query: "latest AI machine learning paper cs.AI cs.CL cs.LG",
      type: "auto",
      numResults: 10,
      contents: { text: { maxCharacters: 200 } },
    }),
  });
  return (data?.results ?? [])
    .filter((result) => Boolean(result.url))
    .map((result) => ({
      title: result.title ?? "Untitled",
      url: result.url ?? "",
      source: "arxiv" as const,
      score: result.score ?? 0,
      summary: result.text?.slice(0, 300),
      category: "AI Research",
      timestamp: timestampFrom(result.publishedDate),
    }));
}

async function fetchBlogs(): Promise<RawSignal[]> {
  if (!TAVILY_KEY) throw new SourceSkippedError("TAVILY_API_KEY 未配置");
  const data = await fetchJson<TavilyResponse>("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: TAVILY_KEY,
      query: "latest technology engineering blog post software development",
      search_depth: "advanced",
      max_results: 8,
      include_answer: false,
      include_domains: [
        "engineering.fb.com",
        "blog.rust-lang.org",
        "github.blog",
        "stackoverflow.blog",
        "netflixtechblog.com",
        "blog.cloudflare.com",
        "engineering.linkedin.com",
        "slack.engineering",
        "stripe.com/blog/engineering",
      ],
    }),
  });
  return (data?.results ?? [])
    .filter((result) => Boolean(result.url))
    .map((result) => ({
      title: result.title ?? "Untitled",
      url: result.url ?? "",
      source: "blog" as const,
      score: result.score ?? 0,
      summary: result.content?.slice(0, 300),
      category: "Engineering",
      timestamp: timestampFrom(result.published_date),
    }));
}

function inferCategory(title: string): string {
  const t = title.toLowerCase();
  if (t.includes("ai") || t.includes("llm") || t.includes("gpt")) return "AI/ML";
  if (t.includes("rust") || t.includes("go") || t.includes("python")) return "Languages";
  if (t.includes("react") || t.includes("js") || t.includes("css")) return "Web Dev";
  if (t.includes("security") || t.includes("vuln")) return "Security";
  if (t.includes("open source") || t.includes("oss")) return "Open Source";
  return "Tech";
}

const SOURCE_FETCHERS: { source: SourceKey; run: () => Promise<RawSignal[]> }[] = [
  { source: "github", run: fetchGitHubTrending },
  { source: "hackernews", run: fetchHackerNews },
  { source: "blog", run: fetchBlogs },
  { source: "arxiv", run: fetchArxiv },
];

const SOURCE_NAMES: Record<SourceKey, string> = {
  github: "GitHub Trending",
  hackernews: "Hacker News",
  arxiv: "arXiv Papers",
  blog: "Tech Blogs",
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
      error instanceof SourceSkippedError
        ? "skipped"
        : error instanceof Error && error.name === "AbortError"
          ? "timeout"
          : "error";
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
  const cached = await getCachedTrending();
  const bySource = new Map((cached?.sources ?? []).map((run) => [run.source, run]));
  return (Object.keys(SOURCE_NAMES) as SourceKey[]).map((source) => {
    const run = bySource.get(source);
    return {
      name: SOURCE_NAMES[source],
      status: run?.status ?? ("unknown" as const),
      latency: run?.latency ?? 0,
      count: run?.count ?? 0,
    };
  });
}
