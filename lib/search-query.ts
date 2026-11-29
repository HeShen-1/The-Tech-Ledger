import { localizedHref, type Locale } from "./i18n.ts";
import type {
  DigestSearchItem,
  ReleaseSearchItem,
  SearchItem,
} from "./search-types.ts";

/**
 * 检索打分的共享实现：搜索面板（客户端）与 /news 的检索结果（服务端）都从这里取，
 * 保证同一个关键词在两边给出同一批结果。这里只能有纯函数——不能读 fs，
 * 否则会被打进客户端 bundle。
 */

/** 搜索面板每一类结果最多展示多少条（两类各自封顶，模型发布不会挤掉日报条目）。 */
export const MAX_RESULTS_PER_GROUP = 10;

export interface SearchResult<T extends SearchItem = SearchItem> {
  item: T;
  href: string;
  /** 相关度分数，只在同一批结果内部比较 */
  score: number;
}

/**
 * 结果链接：Digest Item 落到条目页；Model Release 落到年表里该条的锚点
 * `/releases#<slug>`（英文版是 `/en/releases#<slug>`）。
 */
export function resultHref(item: SearchItem, locale: Locale = "zh"): string {
  switch (item.kind) {
    case "digest":
      return `/digest/${item.date}/${item.n}`;
    case "release":
      return `${localizedHref(locale, "/releases")}#${item.slug}`;
  }
}

/** 按空白切词；中文不做分词，整段按子串匹配 */
export function tokenizeQuery(query: string): string[] {
  return query.trim().toLowerCase().split(/\s+/).filter(Boolean);
}

/**
 * 检索用的三个字段：标题权重最高，来源次之，摘要最后。Model Release 的
 * 「标题」是「模型名 + 实验室」，两种语言的短注都算摘要——同一个关键词在
 * 中文和英文版里都能命中同一条发布。
 */
function searchableTitle(item: SearchItem): string {
  return item.kind === "digest" ? item.title : `${item.model} ${item.lab}`;
}

function searchableSummary(item: SearchItem): string {
  return item.kind === "digest"
    ? item.summary
    : `${item.summary.zh} ${item.summary.en}`;
}

function searchableSource(item: SearchItem): string {
  return item.kind === "digest" ? item.sourceName : item.lab;
}

/** 一个词只要出现在标题、来源或摘要里就算命中；全部词都命中才进结果。 */
function scoreItem(item: SearchItem, tokens: string[]): number | null {
  const title = searchableTitle(item).toLowerCase();
  const summary = searchableSummary(item).toLowerCase();
  const source = searchableSource(item).toLowerCase();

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
 * 全部命中，按相关度降序（同分时新条目在前）。不做截断——搜索结果页需要
 * 「命中 N 条 / 显示前 M 条」的真实数字，截断由调用方决定。
 */
export function rankSearchItems<T extends SearchItem>(
  items: readonly T[],
  query: string,
  locale: Locale = "zh",
): SearchResult<T>[] {
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return [];

  return items
    .map((item) => ({ item, score: scoreItem(item, tokens) }))
    .filter((hit): hit is { item: T; score: number } => hit.score !== null)
    .sort((a, b) => b.score - a.score || b.item.date.localeCompare(a.item.date))
    .map(({ item, score }) => ({ item, href: resultHref(item, locale), score }));
}

/** 索引里两类条目各自的数量，搜索面板用它说明「索引了什么」。 */
export interface SearchIndexCounts {
  digests: number;
  releases: number;
}

export function countSearchItems(items: readonly SearchItem[]): SearchIndexCounts {
  let digests = 0;
  let releases = 0;
  for (const item of items) {
    if (item.kind === "digest") digests += 1;
    else releases += 1;
  }
  return { digests, releases };
}

/** 搜索面板的一类结果：按 kind 区分，渲染时各自取字段。 */
export type SearchGroup =
  | { kind: "digest"; results: SearchResult<DigestSearchItem>[] }
  | { kind: "release"; results: SearchResult<ReleaseSearchItem>[] };

/**
 * 搜索面板用：两类结果各自打分、各自封顶，再按固定顺序（日报条目在前、
 * 模型发布在后）返回非空的组。这样一次查询同时命中两类时两边都看得见。
 */
export function groupSearchItems(
  items: readonly SearchItem[],
  query: string,
  locale: Locale = "zh",
  perGroup: number = MAX_RESULTS_PER_GROUP,
): SearchGroup[] {
  const digestItems = items.filter(
    (item): item is DigestSearchItem => item.kind === "digest",
  );
  const releaseItems = items.filter(
    (item): item is ReleaseSearchItem => item.kind === "release",
  );

  const groups: SearchGroup[] = [
    {
      kind: "digest",
      results: rankSearchItems(digestItems, query, locale).slice(0, perGroup),
    },
    {
      kind: "release",
      results: rankSearchItems(releaseItems, query, locale).slice(0, perGroup),
    },
  ];
  return groups.filter((group) => group.results.length > 0);
}
