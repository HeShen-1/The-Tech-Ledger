import { localizedHref, type Locale } from "./i18n.ts";
import type { SearchResult } from "./search-query.ts";
import type { DigestSearchItem } from "./search-types.ts";

/**
 * /news 存档页的纯逻辑：参数解析、日期顺序、来源统计与检索结果分组。
 * 只允许运行时依赖纯模块——这个文件会被客户端组件（管理栏）引用，
 * 任何 fs 依赖都会把 Digest 读取打进浏览器 bundle。
 */

/** /news 的「检索结果」视图最多渲染多少条命中；数目如实显示在页面顶部 */
export const NEWS_MAX_RESULTS = 80;

export type RawSearchParams = { [key: string]: string | string[] | undefined };

export interface NewsFilters {
  /** URL 里的 date 参数（未校验）；未提供为 null */
  date: string | null;
  /** URL 里的 source 参数；未提供为 null */
  source: string | null;
  /** 已 trim 的关键词；空串表示没有检索 */
  q: string;
}

export interface SourceOption {
  name: string;
  count: number;
}

export interface NewsSearchGroup {
  /** 所属 Digest Issue 的刊发日期 */
  date: string;
  results: SearchResult<DigestSearchItem>[];
}

export interface IssueNeighbours {
  /** 上一期（更早） */
  older: string | null;
  /** 下一期（更新） */
  newer: string | null;
}

function firstParam(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" ? raw.trim() : "";
}

export function parseNewsFilters(params: RawSearchParams): NewsFilters {
  const date = firstParam(params.date);
  const source = firstParam(params.source);
  const q = firstParam(params.q);
  return { date: date || null, source: source || null, q };
}

/** 全站统一用 UTC 判断「今天」，不读服务器本地时区 */
export function utcToday(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** YYYY-MM-DD 且是真实存在的日历日（2026-02-30 这类要挡住） */
export function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** 默认打开的日期：今天有刊发就用今天，否则回落到最近一期 */
export function defaultIssueDate(dates: string[], today: string): string | null {
  if (dates.length === 0) return null;
  return dates.includes(today) ? today : dates[0];
}

/** 今天没有刊发、页面回落到最近一期时为 true */
export function isFallbackEdition(dates: string[], today: string): boolean {
  return dates.length > 0 && !dates.includes(today);
}

/** dates 必须新 → 旧排序 */
export function issueNeighbours(dates: string[], date: string): IssueNeighbours {
  const index = dates.indexOf(date);
  if (index < 0) return { older: null, newer: null };
  return {
    older: index + 1 < dates.length ? dates[index + 1] : null,
    newer: index > 0 ? dates[index - 1] : null,
  };
}

/** 期号：该期在全部已刊发期数里的顺位（第几期） */
export function issueNumber(dates: string[], date: string): number | null {
  const index = dates.indexOf(date);
  return index < 0 ? null : dates.length - index;
}

/** 按来源名统计条目数，计数多的在前 */
export function countSources(
  items: ReadonlyArray<{ sourceName: string }>,
): SourceOption[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    counts.set(item.sourceName, (counts.get(item.sourceName) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/**
 * URL 里的来源不在当前可选列表时（例如换了日期）也保留为一个选项，
 * 让筛选状态在管理栏里可见，而不是被浏览器悄悄显示成别的来源。
 */
export function withSelectedSource(
  options: SourceOption[],
  selected: string | null,
): SourceOption[] {
  if (!selected || options.some((option) => option.name === selected)) return options;
  return [{ name: selected, count: 0 }, ...options];
}

/** 检索结果按刊发日期分组，新期在前；组内保持相关度顺序 */
export function groupSearchResults(
  results: SearchResult<DigestSearchItem>[],
): NewsSearchGroup[] {
  const groups = new Map<string, SearchResult<DigestSearchItem>[]>();
  for (const result of results) {
    const date = result.item.date;
    const existing = groups.get(date);
    if (existing) existing.push(result);
    else groups.set(date, [result]);
  }
  return Array.from(groups.entries())
    .map(([date, groupResults]) => ({ date, results: groupResults }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export interface NewsHrefInput {
  date?: string | null;
  source?: string | null;
  q?: string | null;
}

/** 由当前筛选条件生成可分享的存档链接（英文版在 /en/news 下） */
export function newsHref(
  { date, source, q }: NewsHrefInput,
  locale: Locale = "zh",
): string {
  const params = new URLSearchParams();
  if (date) params.set("date", date);
  if (source) params.set("source", source);
  const query = q?.trim();
  if (query) params.set("q", query);
  const search = params.toString();
  const base = localizedHref(locale, "/news");
  return search ? `${base}?${search}` : base;
}
