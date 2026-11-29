import type { SearchItem } from "./search-types";

/**
 * 检索打分的共享实现：搜索面板（客户端）与 /news 的检索结果（服务端）都从这里取，
 * 保证同一个关键词在两边给出同一批结果。这里只能有纯函数——不能读 fs，
 * 否则会被打进客户端 bundle。
 */

/** 搜索面板单次最多展示的结果数 */
export const MAX_RESULTS = 20;

export interface SearchResult {
  item: SearchItem;
  href: string;
  /** 相关度分数，只在同一期内部比较 */
  score: number;
}

/** 结果链接：Digest Item 落到条目页；Model Release 的锚点由后续票补上 */
export function resultHref(item: SearchItem): string {
  switch (item.kind) {
    case "digest":
      return `/digest/${item.date}/${item.n}`;
  }
}

/** 按空白切词；中文不做分词，整段按子串匹配 */
export function tokenizeQuery(query: string): string[] {
  return query.trim().toLowerCase().split(/\s+/).filter(Boolean);
}

/**
 * 一个词只要出现在标题、来源或摘要里就算命中；标题命中权重最高，
 * 全部词都命中才进结果。
 */
function scoreItem(item: SearchItem, tokens: string[]): number | null {
  const title = item.title.toLowerCase();
  const summary = item.summary.toLowerCase();
  const source = item.sourceName.toLowerCase();

  let total = 0;
  for (const token of tokens) {
    const titleAt = title.indexOf(token);
    if (titleAt >= 0) {
      total += 10 - Math.min(titleAt, 8);
      continue;
    }
    if (source.indexOf(token) >= 0) {
      total += 4;
      continue;
    }
    if (summary.indexOf(token) >= 0) {
      total += 2;
      continue;
    }
    return null;
  }
  return total;
}

/**
 * 全部命中，按相关度降序（同分时新期在前）。不做截断——搜索结果页需要
 * 「命中 N 条 / 显示前 M 条」的真实数字，截断由调用方决定。
 */
export function rankSearchItems(items: SearchItem[], query: string): SearchResult[] {
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return [];

  return items
    .map((item) => ({ item, score: scoreItem(item, tokens) }))
    .filter((hit): hit is { item: SearchItem; score: number } => hit.score !== null)
    .sort((a, b) => b.score - a.score || b.item.date.localeCompare(a.item.date))
    .map(({ item, score }) => ({ item, href: resultHref(item), score }));
}

/** 搜索面板用：相关度前 limit 条 */
export function searchItems(
  items: SearchItem[],
  query: string,
  limit: number = MAX_RESULTS,
): SearchResult[] {
  return rankSearchItems(items, query).slice(0, limit);
}
