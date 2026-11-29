/** Pure formatting helpers shared by the Wire, Markets and the ticker. */

/** Relative age for a Signal row. Server-rendered so hydration cannot drift. */
export function formatAge(timestamp: string, now: number = Date.now()): string {
  const time = new Date(timestamp).getTime();
  if (!Number.isFinite(time)) return "—";
  const minutes = Math.max(0, Math.floor((now - time) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

/** Prices always show two decimals with thousands separators. */
export function formatPrice(value: number): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** Move percentages carry an explicit sign; Chinese markets colour up red. */
export function formatSignedPercent(value: number): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

/** Heat is a large vendor count; keep it compact but honest. */
export function formatHeat(value: number): string {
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
