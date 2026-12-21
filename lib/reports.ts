import { kv } from "@vercel/kv";
import type { Signal } from "./types.ts";
import { getTrending } from "./aggregator.ts";
import { generateAiSummary, generateAiSummaryFromSummaries, type NewsRef } from "./ai-summary.ts";
import { getDigest } from "./digest.ts";
import { kvAvailable } from "./cache.ts";

const REPORT_PREFIX = "report:daily:";
const WEEKLY_PREFIX = "report:weekly:";
const MONTHLY_PREFIX = "report:monthly:";
const DATES_KEY = "report:dates";

const MS_DAY = 86_400_000;
const TTL_DAILY = 90 * 86_400;
const TTL_ROLLUP = 365 * 86_400;
// The snapshot route allows 60s. Reserve the last 5s for the daily response.
const SNAPSHOT_WORK_MS = 55_000;

export interface StoredDailyReport {
  signals: Signal[];
  snapshotAt: string;
  total: number;
  sources: number;
  newsCount?: number;
}

export interface StoredRollup {
  signals: Signal[];
  days: number;
  snapshotAt: string;
  week?: string;
  month?: string;
}

/* ---------------------------------- dates --------------------------------- */

export function utcDateString(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && utcDateString(parsed) === value;
}

function parseUtcDate(value: string): Date {
  return new Date(`${value}T00:00:00Z`);
}

/** ISO 8601 周：归属年由该周的周四决定（旧实现按「周日到周六」切桶） */
export function isoWeekKey(date = new Date()): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7; // 周一=1 … 周日=7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum); // 移到本周周四
  const isoYear = d.getUTCFullYear();
  const yearStart = Date.UTC(isoYear, 0, 1);
  const week = Math.ceil(((d.getTime() - yearStart) / MS_DAY + 1) / 7);
  return `${isoYear}-W${String(week).padStart(2, "0")}`;
}

function isoWeeksInYear(year: number): number {
  const lastWeek = isoWeekKey(new Date(Date.UTC(year, 11, 28)));
  return Number(lastWeek.split("-W")[1]);
}

export function isValidWeek(value: string): boolean {
  const match = value.match(/^(\d{4})-W(\d{2})$/);
  if (!match) return false;
  const week = Number(match[2]);
  return week >= 1 && week <= isoWeeksInYear(Number(match[1]));
}

/** 某个 ISO 周的周一（UTC） */
export function weekStartUtc(week: string): Date {
  const [yearStr, weekStr] = week.split("-W");
  const year = Number(yearStr);
  const weekNumber = Number(weekStr);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const firstMonday = new Date(jan4.getTime() - (jan4Day - 1) * MS_DAY);
  return new Date(firstMonday.getTime() + (weekNumber - 1) * 7 * MS_DAY);
}

export function isValidMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function monthOf(date: string): string {
  return date.slice(0, 7);
}

/* -------------------------------- snapshots ------------------------------- */

function uniqueSignals(signals: Signal[]): Signal[] {
  const seen = new Set<string>();
  return signals.filter((signal) => {
    if (seen.has(signal.url)) return false;
    seen.add(signal.url);
    return true;
  });
}

/**
 * 由一次 Publish 触发（ADR-0001）。空信号不入库；AI 社论的重生成判断
 * 必须在覆盖当日快照之前读到旧快照，否则「前三条是否变化」永远为假。
 */
export async function snapshotDaily(
  date = utcDateString(),
): Promise<{
  ok: boolean;
  key: string;
  digestFound: boolean;
  editorial: "stored" | "skipped" | "failed" | "unset";
}> {
  if (!kvAvailable()) return { ok: false, key: date, digestFound: false, editorial: "unset" };
  if (!isValidDate(date)) return { ok: false, key: date, digestFound: false, editorial: "unset" };

  const deadline = Date.now() + SNAPSHOT_WORK_MS;
  const trending = await getTrending();
  const digest = getDigest(date);
  const digestFound = Boolean(digest);

  if (trending.signals.length === 0) {
    return { ok: false, key: date, digestFound, editorial: "skipped" };
  }

  const newsRefs: NewsRef[] | undefined = digest?.items.map((item) => ({
    title: item.title,
    url: `/digest/${date}/${item.n}`,
    sourceLabel: item.sourceName,
    summary: item.summary,
  }));

  const previous = await kv.get<StoredDailyReport>(REPORT_PREFIX + date);
  const existingAi = await kv.get<string>(REPORT_PREFIX + date + ":ai");
  const lastAiAt = await kv.get<string>(REPORT_PREFIX + date + ":ai:time");

  // 社论结果如实回报：ok:true 不代表社论生成成功
  let editorial: "stored" | "skipped" | "failed" | "unset" = !process.env.DEEPSEEK_API_KEY
    ? "unset"
    : "skipped";

  try {
    const stored: StoredDailyReport = {
      signals: trending.signals.slice(0, 20),
      snapshotAt: new Date().toISOString(),
      total: trending.total,
      sources: trending.sources?.length ?? 0,
      newsCount: newsRefs?.length ?? 0,
    };
    await kv.set(REPORT_PREFIX + date, stored, { ex: TTL_DAILY });

    let shouldGenerate = !existingAi;
    if (existingAi && lastAiAt) {
      const hoursSince = (Date.now() - new Date(lastAiAt).getTime()) / 3_600_000;
      if (hoursSince > 6) {
        const previousTop = (previous?.signals ?? []).slice(0, 3).map((s) => s.url).join(",");
        const currentTop = stored.signals.slice(0, 3).map((s) => s.url).join(",");
        shouldGenerate = previousTop !== currentTop;
      }
    }

    if (shouldGenerate) {
      editorial = "failed";
      const aiSummary = await generateAiSummary(stored.signals, "daily", newsRefs);
      if (aiSummary) {
        await kv.set(REPORT_PREFIX + date + ":ai", aiSummary, { ex: TTL_DAILY });
        await kv.set(REPORT_PREFIX + date + ":ai:time", new Date().toISOString(), { ex: 86_400 });
        editorial = "stored";
      }
    }

    await kv.sadd(DATES_KEY, date);
  } catch (error) {
    console.error("[reports] 写入日报快照失败:", error);
    return { ok: false, key: date, digestFound, editorial: "failed" };
  }

  // 周一补上周周报；月末补当月月报（由每日刊发自然触发，无 cron）
  const day = parseUtcDate(date);
  const monthEnd = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 0));
  const monthly = utcDateString(monthEnd) === date;
  if (day.getUTCDay() === 1) {
    try {
      // The monthly synthesis reads weekly summaries. Run in order and share the remaining time.
      const week = isoWeekKey(new Date(day.getTime() - 7 * MS_DAY));
      const remaining = deadline - Date.now();
      await runRollup((signal) => generateWeeklyReport(week, signal), monthly ? remaining / 2 : remaining);
    } catch (error) {
      console.error("[reports] 周报生成失败:", error);
    }
  }
  if (monthly) {
    try {
      await runRollup((signal) => generateMonthlyReport(monthOf(date), signal), deadline - Date.now());
    } catch (error) {
      console.error("[reports] 月报生成失败:", error);
    }
  }

  return { ok: true, key: date, digestFound, editorial };
}

/* --------------------------------- readers -------------------------------- */

export async function getDailyReport(date: string): Promise<(StoredDailyReport & { aiSummary?: string }) | null> {
  if (!kvAvailable() || !isValidDate(date)) return null;
  try {
    const [report, aiSummary] = await Promise.all([
      kv.get<StoredDailyReport>(REPORT_PREFIX + date),
      kv.get<string>(REPORT_PREFIX + date + ":ai"),
    ]);
    if (!report) return null;
    return { ...report, aiSummary: aiSummary ?? undefined };
  } catch (error) {
    console.error("[reports] KV getDailyReport failed:", error);
    return null;
  }
}

export async function getReportDates(): Promise<string[]> {
  if (!kvAvailable()) return [];
  try {
    const raw = (await kv.smembers(DATES_KEY)) as unknown;
    // 兼容两种返回形态：数组，或某些版本返回的 Set
    const list = Array.isArray(raw)
      ? (raw as string[])
      : raw && typeof raw === "object" && Symbol.iterator in raw
        ? Array.from(raw as Iterable<string>)
        : [];
    return list.filter(isValidDate).sort().reverse();
  } catch (error) {
    console.error("[reports] KV getReportDates failed:", error);
    return [];
  }
}

export async function getWeeklyReport(week: string): Promise<(StoredRollup & { aiSummary?: string }) | null> {
  if (!kvAvailable() || !isValidWeek(week)) return null;
  try {
    const [report, aiSummary] = await Promise.all([
      kv.get<StoredRollup>(WEEKLY_PREFIX + week),
      kv.get<string>(WEEKLY_PREFIX + week + ":ai"),
    ]);
    if (!report) return null;
    return { ...report, aiSummary: aiSummary ?? undefined };
  } catch (error) {
    console.error("[reports] KV getWeeklyReport failed:", error);
    return null;
  }
}

export async function getMonthlyReport(month: string): Promise<(StoredRollup & { aiSummary?: string }) | null> {
  if (!kvAvailable() || !isValidMonth(month)) return null;
  try {
    const [report, aiSummary] = await Promise.all([
      kv.get<StoredRollup>(MONTHLY_PREFIX + month),
      kv.get<string>(MONTHLY_PREFIX + month + ":ai"),
    ]);
    if (!report) return null;
    return { ...report, aiSummary: aiSummary ?? undefined };
  } catch (error) {
    console.error("[reports] KV getMonthlyReport failed:", error);
    return null;
  }
}

/* -------------------------------- rollups --------------------------------- */

async function runRollup(
  generate: (signal: AbortSignal) => Promise<{ ok: boolean }>,
  remainingMs: number,
): Promise<void> {
  if (remainingMs <= 0) throw new Error("Snapshot time budget exhausted");
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error("Rollup timed out"));
    }, remainingMs);
  });
  try {
    await Promise.race([generate(controller.signal), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export async function generateWeeklyReport(
  week = isoWeekKey(),
  signal?: AbortSignal,
): Promise<{ ok: boolean }> {
  if (!kvAvailable() || !isValidWeek(week)) return { ok: false };
  try {
    const dates = (await getReportDates()).filter((date) => isoWeekKey(parseUtcDate(date)) === week);
    if (dates.length === 0) return { ok: false };

    const [reports, summaries] = await Promise.all([
      Promise.all(dates.map((date) => kv.get<StoredDailyReport>(REPORT_PREFIX + date))),
      Promise.all(dates.map((date) => kv.get<string>(REPORT_PREFIX + date + ":ai"))),
    ]);

    const signals = uniqueSignals(reports.flatMap((report) => report?.signals ?? [])).slice(0, 20);
    const dailySummaries = summaries
      .map((text, index) => (text ? `[${dates[index]}] ${text.slice(0, 500)}` : null))
      .filter((text): text is string => Boolean(text));

    const aiSummary =
      dailySummaries.length > 0
        ? await generateAiSummaryFromSummaries(dailySummaries, "weekly", signal)
        : null;

    if (signal?.aborted) return { ok: false };
    const stored: StoredRollup = {
      signals,
      days: dates.length,
      snapshotAt: new Date().toISOString(),
      week,
    };
    await kv.set(WEEKLY_PREFIX + week, stored, { ex: TTL_ROLLUP });
    if (aiSummary) {
      await kv.set(WEEKLY_PREFIX + week + ":ai", aiSummary, { ex: TTL_ROLLUP });
    }
    return { ok: true };
  } catch (error) {
    console.error("[reports] generateWeeklyReport failed:", error);
    return { ok: false };
  }
}

export async function generateMonthlyReport(
  month = monthOf(utcDateString()),
  signal?: AbortSignal,
): Promise<{ ok: boolean }> {
  if (!kvAvailable() || !isValidMonth(month)) return { ok: false };
  try {
    const dates = (await getReportDates()).filter((date) => monthOf(date) === month);
    if (dates.length === 0) return { ok: false };

    const reports = await Promise.all(
      dates.map((date) => kv.get<StoredDailyReport>(REPORT_PREFIX + date)),
    );
    const signals = uniqueSignals(reports.flatMap((report) => report?.signals ?? [])).slice(0, 20);

    const weeks = Array.from(new Set(dates.map((date) => isoWeekKey(parseUtcDate(date)))));
    const weeklySummaries = (
      await Promise.all(weeks.map((week) => kv.get<string>(WEEKLY_PREFIX + week + ":ai")))
    )
      .map((text, index) => (text ? `[Week ${weeks[index]}] ${text.slice(0, 500)}` : null))
      .filter((text): text is string => Boolean(text));

    const aiSummary =
      weeklySummaries.length > 0
        ? await generateAiSummaryFromSummaries(weeklySummaries, "monthly", signal)
        : null;

    if (signal?.aborted) return { ok: false };
    const stored: StoredRollup = {
      signals,
      days: dates.length,
      snapshotAt: new Date().toISOString(),
      month,
    };
    await kv.set(MONTHLY_PREFIX + month, stored, { ex: TTL_ROLLUP });
    if (aiSummary) {
      await kv.set(MONTHLY_PREFIX + month + ":ai", aiSummary, { ex: TTL_ROLLUP });
    }
    return { ok: true };
  } catch (error) {
    console.error("[reports] generateMonthlyReport failed:", error);
    return { ok: false };
  }
}
