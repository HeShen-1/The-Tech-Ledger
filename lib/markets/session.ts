/**
 * Pure, client-safe market trading-session helpers.
 *
 * Determines whether CN A-shares, HK equities, or US equities are inside
 * regular trading hours using explicit IANA time zones (never server-local
 * time). Used by KV caching to tighten TTL during market hours (3 min) and
 * relax it off-hours (30 min), and by the Markets UI to show honest session
 * status badges and client polling intervals.
 */

export interface MarketSessionStatus {
  cn: boolean;
  hk: boolean;
  us: boolean;
  anyOpen: boolean;
}

const WEEKDAYS = new Set(["Mon", "Tue", "Wed", "Thu", "Fri"]);

function localClock(date: Date, timeZone: string): { weekday: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const weekday = parts.find((part) => part.type === "weekday")?.value ?? "";
  const rawHour = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
  return { weekday, minutes: hour * 60 + minute };
}

function inRange(minutes: number, startHour: number, startMin: number, endHour: number, endMin: number): boolean {
  const start = startHour * 60 + startMin;
  const end = endHour * 60 + endMin;
  return minutes >= start && minutes <= end;
}

/**
 * Regular cash-market sessions (holidays are not tracked — quotes still refresh
 * cleanly and prices simply stay unchanged on exchange holidays):
 * - CN (Asia/Shanghai): 09:30–11:30, 13:00–15:00
 * - HK (Asia/Hong_Kong): 09:30–12:00, 13:00–16:00
 * - US (America/New_York): 09:30–16:00
 */
export function getMarketSessions(now = new Date()): MarketSessionStatus {
  const cnClock = localClock(now, "Asia/Shanghai");
  const cn =
    WEEKDAYS.has(cnClock.weekday) &&
    (inRange(cnClock.minutes, 9, 30, 11, 30) || inRange(cnClock.minutes, 13, 0, 15, 0));

  const hkClock = localClock(now, "Asia/Hong_Kong");
  const hk =
    WEEKDAYS.has(hkClock.weekday) &&
    (inRange(hkClock.minutes, 9, 30, 12, 0) || inRange(hkClock.minutes, 13, 0, 16, 0));

  const usClock = localClock(now, "America/New_York");
  const us = WEEKDAYS.has(usClock.weekday) && inRange(usClock.minutes, 9, 30, 16, 0);

  return { cn, hk, us, anyOpen: cn || hk || us };
}

/** Trading hours: 3 minutes; all markets closed: 30 minutes. */
export const MARKETS_OPEN_TTL_SECONDS = 180;
export const MARKETS_CLOSED_TTL_SECONDS = 1800;

export function marketsCacheTtlSeconds(now = new Date()): number {
  return getMarketSessions(now).anyOpen
    ? MARKETS_OPEN_TTL_SECONDS
    : MARKETS_CLOSED_TTL_SECONDS;
}

/** Client polling interval: 60s when any tracked market is open, 5m when all closed. */
export function marketsPollIntervalMs(now = new Date()): number {
  return getMarketSessions(now).anyOpen ? 60_000 : 300_000;
}
