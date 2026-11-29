import type { RawSignal } from "./types.ts";

/** 只剥追踪参数；保留 `id=` 这类有语义的 query（HN 的全部内容是 item?id=…） */
const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "ref",
  "ref_src",
  "fbclid",
  "gclid",
  "mc_cid",
  "mc_eid",
]);

function normalizeUrl(url: string): string {
  try {
    const parsed = new URL(url);
    for (const key of Array.from(parsed.searchParams.keys())) {
      if (TRACKING_PARAMS.has(key.toLowerCase())) parsed.searchParams.delete(key);
    }
    const search = parsed.searchParams.toString();
    const path = `${parsed.hostname}${parsed.pathname}`.replace(/\/$/, "");
    return `${path}${search ? `?${search}` : ""}`.toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
  return dp[m][n];
}

/** 保留所有语言的字母与数字（CJK 也算），只去掉标点 */
function titleKey(title: string): string {
  return title
    .toLowerCase()
    // 保留 ASCII 词字符与所有非 ASCII 字符（CJK 标题不再退化成空串）
    .replace(/[^\w\s\u0080-\uFFFF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function titleSimilarity(a: string, b: string): number {
  const ka = titleKey(a);
  const kb = titleKey(b);
  // 两条都退化成空串时不能判为重复（旧实现把中文标题全判成相似度 1）
  if (!ka || !kb) return ka === kb && a === b ? 1 : 0;
  const maxLen = Math.max(ka.length, kb.length);
  return 1 - levenshtein(ka, kb) / maxLen;
}

export function deduplicateSignals(signals: RawSignal[]): RawSignal[] {
  const seen = new Set<string>();
  const kept: RawSignal[] = [];
  for (const signal of signals) {
    const normalized = normalizeUrl(signal.url);
    if (!normalized || seen.has(normalized)) continue;
    const isDuplicate = kept.some(
      (existing) => titleSimilarity(signal.title, existing.title) > 0.85,
    );
    if (isDuplicate) continue;
    seen.add(normalized);
    kept.push(signal);
  }
  return kept;
}
