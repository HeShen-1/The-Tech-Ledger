/** Pure formatting helpers shared by the Wire, Markets and the ticker. */

import type { Locale } from "./i18n.ts";

/**
 * Relative age for a Signal row. Server-rendered so hydration cannot drift.
 * The unit follows the edition, like `formatHeat` — Chinese pages do not say
 * "5m ago".
 */
export function formatAge(
  timestamp: string,
  now: number = Date.now(),
  locale: Locale = "zh",
): string {
  const time = new Date(timestamp).getTime();
  if (!Number.isFinite(time)) return "—";
  const minutes = Math.max(0, Math.floor((now - time) / 60_000));
  if (locale === "en") {
    if (minutes < 1) return "just now";
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  }
  if (minutes < 1) return "刚刚";
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  return `${Math.floor(hours / 24)} 天前`;
}

/** Prices always show two decimals with thousands separators. */
export function formatPrice(value: number): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** Format an equity price with its native currency prefix. */
export function formatCurrencyPrice(value: number, currency: "USD" | "HKD"): string {
  const prefix = currency === "USD" ? "$" : "HK$";
  return `${prefix}${formatPrice(value)}`;
}

/** Move percentages carry an explicit sign; Chinese markets colour up red. */
export function formatSignedPercent(value: number): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

/**
 * Heat is a large vendor count; keep it compact but honest. The compact unit
 * follows the edition: `亿/万` on the Chinese pages, `B/M/K` on `/en` — a
 * number is not chrome, but its unit is.
 */
export function formatHeat(value: number, locale: Locale = "zh"): string {
  if (locale === "en") {
    if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}B`;
    if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
    if (value >= 10_000) return `${(value / 1_000).toFixed(1)}K`;
    return Math.round(value).toLocaleString("en-US");
  }
  if (value >= 100_000_000) return `${(value / 100_000_000).toFixed(1)}亿`;
  if (value >= 10_000) return `${(value / 10_000).toFixed(1)}万`;
  return Math.round(value).toLocaleString("en-US");
}

/** Chinese market convention: up is red, down is green, flat is muted ink. */
export function moveColor(value: number): string {
  if (value > 0) return "#CC0000";
  if (value < 0) return "#15803D";
  return "#525252";
}

/** UTC clock stamp for last-updated lines ("14:05 UTC"). */
export function formatUtcTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return `${date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  })} UTC`;
}

/** Localized clock stamp for Markets ("15:12 CST" on zh, "07:12 UTC" on en). */
export function formatMarketClock(iso: string, locale: Locale = "zh"): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  if (locale === "en") return formatUtcTime(iso);
  return `${date.toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Shanghai",
  })} CST`;
}
