import { kvAvailable, kvGet, kvSet, kvSetAdd, kvSetMembers } from "./kv.ts";
import type { Signal } from "./types.ts";
import { getTrending } from "./aggregator.ts";
import { generateAiSummary, generateAiSummaryFromSummaries, type NewsRef } from "./ai-summary.ts";
import { getDigest, getDigestEditorialDates } from "./digest.ts";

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

type DailyReport = (StoredDailyReport & { aiSummary?: string }) | {
  date: string;
  snapshotAt: string;
  signals: [];
  total: 0;
  sources: [];
  aiSummary: string;
};

export interface StoredRollup {
  signals: Signal[];
  days: number;
  snapshotAt: string;
  week?: string;
  month?: string;
  aiEditorial?: string | null;
}

interface RollupOverrides {
  dates?: string[];
  dailyReports?: Map<string, StoredDailyReport>;
  dailyEditorials?: Map<string, string>;
  weeklyEditorials?: Map<string, string>;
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
  if (!(await kvAvailable())) return { ok: false, key: date, digestFound: false, editorial: "unset" };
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

  // 社论结果如实回报：ok:true 不代表社论生成成功
  let aiSummary = digest?.editorial ?? null;
  const canGenerate = Boolean(process.env.DEEPSEEK_API_KEY);
  let editorial: "stored" | "skipped" | "failed" | "unset" = canGenerate ? "skipped" : "unset";

  let overrides: RollupOverrides;
  try {
    const stored: StoredDailyReport = {
      signals: trending.signals.slice(0, 20),
      snapshotAt: new Date().toISOString(),
      total: trending.total,
      sources: trending.sources?.length ?? 0,
      newsCount: newsRefs?.length ?? 0,
    };
    let shouldGenerate = false;
    if (!aiSummary && canGenerate) {
      const [previous, existingAi, lastAiAt] = await Promise.all([
        kvGet<StoredDailyReport>(REPORT_PREFIX + date),
        kvGet<string>(REPORT_PREFIX + date + ":ai"),
        kvGet<string>(REPORT_PREFIX + date + ":ai:time"),
      ]);
      shouldGenerate = !existingAi;
      if (existingAi && lastAiAt) {
        const hoursSince = (Date.now() - new Date(lastAiAt).getTime()) / 3_600_000;
        if (hoursSince > 6) {
          const previousTop = (previous?.signals ?? []).slice(0, 3).map((s) => s.url).join(",");
          const currentTop = stored.signals.slice(0, 3).map((s) => s.url).join(",");
          shouldGenerate = previousTop !== currentTop;
        }
      }
    }

    await kvSet(REPORT_PREFIX + date, stored, TTL_DAILY);
    if (shouldGenerate) {
      editorial = "failed";
      aiSummary = await generateAiSummary(stored.signals, "daily", newsRefs);
    }
    if (aiSummary) {
      await kvSet(REPORT_PREFIX + date + ":ai", aiSummary, TTL_DAILY);
      if (shouldGenerate) {
        await kvSet(REPORT_PREFIX + date + ":ai:time", new Date().toISOString(), 86_400);
      }
      editorial = "stored";
    }

    // KV reads can still return pre-publish values, including cached misses.
    overrides = {
      dates: await kvSetAdd(DATES_KEY, date),
      dailyReports: new Map([[date, stored]]),
      dailyEditorials: aiSummary ? new Map([[date, aiSummary]]) : undefined,
      weeklyEditorials: new Map(),
    };
  } catch (error) {
    console.error("[reports] 写入日报快照失败:", error);
    return { ok: false, key: date, digestFound, editorial: "failed" };
  }

  // 周一补上周周报；月末补当月月报（由每日刊发自然触发，无 cron）
  const day = parseUtcDate(date);
  const monthEnd = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 0));
  const monthly = utcDateString(monthEnd) === date;
  let ok = true;
  if (day.getUTCDay() === 1) {
    try {
      // The monthly synthesis reads weekly summaries. Run in order and share the remaining time.
      const week = isoWeekKey(new Date(day.getTime() - 7 * MS_DAY));
      const weeklyDeadline = monthly ? (deadline + Date.now()) / 2 : deadline;
      await generateWeeklyReport(week, weeklyDeadline, overrides);
    } catch (error) {
      console.error("[reports] 周报生成失败:", error);
      ok = false;
    }
  }
  if (monthly) {
    try {
      await generateMonthlyReport(monthOf(date), deadline, overrides);
    } catch (error) {
      console.error("[reports] 月报生成失败:", error);
      ok = false;
    }
  }

  return { ok, key: date, digestFound, editorial };
}

/* --------------------------------- readers -------------------------------- */

export async function getDailyReport(date: string): Promise<DailyReport | null> {
  if (!isValidDate(date)) return null;
  const editorial = getDigest(date)?.editorial;
  try {
    if (await kvAvailable()) {
      const [report, aiSummary] = await Promise.all([
        kvGet<StoredDailyReport>(REPORT_PREFIX + date),
        editorial ?? kvGet<string>(REPORT_PREFIX + date + ":ai"),
      ]);
      if (report) return { ...report, aiSummary: aiSummary ?? undefined };
    }
  } catch (error) {
    console.error("[reports] KV getDailyReport failed:", error);
  }
  if (!editorial) return null;
  return { date, snapshotAt: `${date}T02:00:00.000Z`, signals: [], total: 0, sources: [], aiSummary: editorial };
}

async function readReportDates(dates?: string[]): Promise<string[]> {
  return (dates ?? await kvSetMembers(DATES_KEY)).filter(isValidDate).reverse();
}

export async function getReportDates(): Promise<string[]> {
  const editorialDates = getDigestEditorialDates();
  try {
    if (await kvAvailable()) {
      return [...new Set([...await readReportDates(), ...editorialDates])].sort().reverse();
    }
  } catch (error) {
    console.error("[reports] KV getReportDates failed:", error);
  }
  return editorialDates;
}

async function readRollup(key: string): Promise<(StoredRollup & { aiSummary?: string }) | null> {
  const report = await kvGet<StoredRollup>(key);
  if (!report) return null;
  // Older snapshots stored their editorials under a separate key.
  const aiSummary = report.aiEditorial === undefined
    ? await kvGet<string>(key + ":ai")
    : report.aiEditorial;
  return { ...report, aiSummary: aiSummary ?? undefined };
}

export async function getWeeklyReport(week: string): Promise<(StoredRollup & { aiSummary?: string }) | null> {
  if (!(await kvAvailable()) || !isValidWeek(week)) return null;
  try {
    return await readRollup(WEEKLY_PREFIX + week);
  } catch (error) {
    console.error("[reports] KV getWeeklyReport failed:", error);
    return null;
  }
}

export async function getMonthlyReport(month: string): Promise<(StoredRollup & { aiSummary?: string }) | null> {
  if (!(await kvAvailable()) || !isValidMonth(month)) return null;
  try {
    return await readRollup(MONTHLY_PREFIX + month);
  } catch (error) {
    console.error("[reports] KV getMonthlyReport failed:", error);
    return null;
  }
}

/* -------------------------------- rollups --------------------------------- */

async function runRollup<T>(
  work: (signal: AbortSignal) => Promise<T>,
  remainingMs: number,
): Promise<T> {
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
    return await Promise.race([work(controller.signal), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

function waitWithAbort(ms: number, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

export async function generateWeeklyReport(
  week = isoWeekKey(),
  deadline = Date.now() + SNAPSHOT_WORK_MS,
  overrides?: RollupOverrides,
): Promise<{ ok: boolean }> {
  if (!(await kvAvailable()) || !isValidWeek(week)) return { ok: false };
  return generateRollup("weekly", week, deadline, overrides);
}

export async function generateMonthlyReport(
  month = monthOf(utcDateString()),
  deadline = Date.now() + SNAPSHOT_WORK_MS,
  overrides?: RollupOverrides,
): Promise<{ ok: boolean }> {
  if (!(await kvAvailable()) || !isValidMonth(month)) return { ok: false };
  return generateRollup("monthly", month, deadline, overrides);
}

async function generateRollup(
  period: "weekly" | "monthly",
  id: string,
  deadline: number,
  overrides?: RollupOverrides,
): Promise<{ ok: boolean }> {
  const key = (period === "weekly" ? WEEKLY_PREFIX : MONTHLY_PREFIX) + id;
  const factual = await runRollup(async (signal) => {
    const dates = (await readReportDates(overrides?.dates)).filter((date) =>
      period === "weekly" ? isoWeekKey(parseUtcDate(date)) === id : monthOf(date) === id,
    );
    if (dates.length === 0) return null;
    signal.throwIfAborted();
    const reports = await Promise.all(
      dates.map((date) => overrides?.dailyReports?.get(date) ?? kvGet<StoredDailyReport>(REPORT_PREFIX + date)),
    );
    const stored: StoredRollup = {
      signals: uniqueSignals(reports.flatMap((report) => report?.signals ?? [])).slice(0, 20),
      days: dates.length,
      snapshotAt: new Date().toISOString(),
      ...(period === "weekly" ? { week: id } : { month: id }),
      aiEditorial: null,
    };
    signal.throwIfAborted();
    await kvSet(key, stored, TTL_ROLLUP);
    return { dates, stored, writtenAt: Date.now() };
  }, deadline - Date.now());
  if (!factual) return { ok: false };
  if (!process.env.DEEPSEEK_API_KEY) return { ok: true };

  try {
    const aiEditorial = await runRollup(async (signal) => {
      const labels = period === "weekly"
        ? factual.dates
        : Array.from(new Set(factual.dates.map((date) => isoWeekKey(parseUtcDate(date)))));
      const summaries = await Promise.all(labels.map(async (label) => {
        if (period === "weekly") {
          const text = overrides?.dailyEditorials?.get(label)
            ?? await kvGet<string>(REPORT_PREFIX + label + ":ai");
          return text ? [`[${label}] ${text.slice(0, 500)}`] : [];
        }
        const text = overrides?.weeklyEditorials?.get(label)
          ?? (await readRollup(WEEKLY_PREFIX + label))?.aiSummary;
        if (text) return [`[Week ${label}] ${text.slice(0, 500)}`];
        // Month-end can arrive before the final week's editorial exists.
        return factual.dates.flatMap((date) => {
          const daily = overrides?.dailyEditorials?.get(date);
          return daily && isoWeekKey(parseUtcDate(date)) === label ? [`[${date}] ${daily.slice(0, 500)}`] : [];
        });
      }));
      const inputs = summaries.flat();
      if (inputs.length === 0) return;

      const aiEditorial = await generateAiSummaryFromSummaries(inputs, period, signal);
      if (!aiEditorial) return;
      // Workers KV permits one write per second to a key, and timers may leave Date.now() frozen.
      const remainingMs = Math.max(0, factual.writtenAt + 1_000 - Date.now());
      if (remainingMs > 0) await waitWithAbort(remainingMs, signal);
      signal.throwIfAborted();
      await kvSet(key, { ...factual.stored, aiEditorial }, TTL_ROLLUP);
      return aiEditorial;
    }, deadline - Date.now());
    if (period === "weekly" && aiEditorial) overrides?.weeklyEditorials?.set(id, aiEditorial);
  } catch (error) {
    console.error(`[reports] ${period} editorial failed:`, error);
  }
  return { ok: true };
}
