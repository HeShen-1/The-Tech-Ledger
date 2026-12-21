import type { Metadata } from "next";
import Link from "next/link";
import { Calendar, ArrowRight } from "lucide-react";
import { AiReport } from "@/components/ai-report";
import { ReportCalendar } from "@/components/report-calendar";
import { getTrending } from "@/lib/aggregator";
import { bilingualAlternates } from "@/lib/hreflang";
import type { Locale } from "@/lib/i18n";
import { getPageCopy } from "@/lib/page-copy";
import {
  getMonthlyReport,
  getReportDates,
  getWeeklyReport,
  isoWeekKey,
  utcDateString,
  weekStartUtc,
} from "@/lib/reports";
import { getSourceStatuses } from "@/lib/sources";

const MS_DAY = 86_400_000;

export function reportsMetadata(locale: Locale): Metadata {
  const { title, description } = getPageCopy(locale).reportsMeta;
  return {
    title,
    description,
    alternates: bilingualAlternates(locale, "/reports"),
  };
}

const ACTIVE_CARD_CLASS =
  "block border border-[#111111] p-5 transition-[transform,box-shadow,background-color] duration-200 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[#F5F5F5] hover:shadow-[4px_4px_0_0_#111111] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]";

const DISABLED_CARD_CLASS = "border border-[#111111] p-5 opacity-50";

export default async function ReportsPage({ locale }: { locale: Locale }) {
  const copy = getPageCopy(locale).reports;
  const dateLocale = locale === "zh" ? "zh-CN" : "en-US";
  const today = utcDateString();
  const weekStr = isoWeekKey();
  const monthStr = today.slice(0, 7);
  const currentWeekMonday = weekStartUtc(weekStr);
  const prevWeekStr = isoWeekKey(new Date(currentWeekMonday.getTime() - 7 * MS_DAY));

  const [dates, trending, currentWeekly, prevWeekly, monthlyReport] = await Promise.all([
    getReportDates(),
    getTrending(),
    getWeeklyReport(weekStr),
    getWeeklyReport(prevWeekStr),
    getMonthlyReport(monthStr),
  ]);
  const sources = await getSourceStatuses(trending.sources);
  const hasToday = dates.includes(today);
  const activeWeekStr = currentWeekly ? weekStr : prevWeekly ? prevWeekStr : null;

  const weekLabel = activeWeekStr
    ? (() => {
        const weekMonday = weekStartUtc(activeWeekStr);
        const weekSunday = new Date(weekMonday.getTime() + 6 * MS_DAY);
        const start = weekMonday.toLocaleDateString(dateLocale, {
          month: "long",
          day: "numeric",
          timeZone: "UTC",
        });
        const end = weekSunday.toLocaleDateString(dateLocale, {
          month: "long",
          day: "numeric",
          year: "numeric",
          timeZone: "UTC",
        });
        return `${start} – ${end}`;
      })()
    : copy.weeklyPending;

  const monthLabel = monthlyReport
    ? new Date(
        Date.UTC(Number(monthStr.slice(0, 4)), Number(monthStr.slice(5, 7)) - 1, 1),
      ).toLocaleDateString(dateLocale, {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      })
    : copy.monthlyPending;

  return (
    <main className="mx-auto max-w-screen-xl px-4 py-28">
      <p className="mb-4 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
        {copy.eyebrow}
      </p>
      <h1 className="mb-4 font-serif text-4xl font-black text-[#111111] sm:text-5xl">
        {copy.title}
      </h1>
      <p className="mb-12 max-w-xl font-body text-base leading-relaxed text-[#525252]">
        {copy.intro}
      </p>

      {/* Quick links */}
      <div className="mb-12 grid gap-4 sm:grid-cols-3">
        {hasToday ? (
          <Link href={`/reports/${today}`} className={ACTIVE_CARD_CLASS}>
            <Calendar className="mb-3 h-6 w-6 text-[#CC0000]" strokeWidth={1.5} aria-hidden="true" />
            <h2 className="font-serif text-lg font-black text-[#111111]">{copy.todayTitle}</h2>
            <p className="mt-1 font-mono text-[10px] uppercase text-[#737373]">{today}</p>
          </Link>
        ) : (
          <div aria-disabled="true" className={DISABLED_CARD_CLASS}>
            <Calendar className="mb-3 h-6 w-6 text-[#CC0000]" strokeWidth={1.5} aria-hidden="true" />
            <h2 className="font-serif text-lg font-black text-[#111111]">{copy.todayTitle}</h2>
            <p className="mt-1 font-mono text-[10px] uppercase text-[#737373]">
              {copy.notYetGenerated}
            </p>
          </div>
        )}

        {activeWeekStr ? (
          <Link href={`/reports/weekly/${activeWeekStr}`} className={ACTIVE_CARD_CLASS}>
            <ArrowRight className="mb-3 h-6 w-6 text-[#111111]" strokeWidth={1.5} aria-hidden="true" />
            <h2 className="font-serif text-lg font-black text-[#111111]">{copy.weeklyTitle}</h2>
            <p className="mt-1 font-mono text-[10px] uppercase text-[#737373]">{weekLabel}</p>
          </Link>
        ) : (
          <div aria-disabled="true" className={DISABLED_CARD_CLASS}>
            <ArrowRight className="mb-3 h-6 w-6 text-[#111111]" strokeWidth={1.5} aria-hidden="true" />
            <h2 className="font-serif text-lg font-black text-[#111111]">{copy.weeklyTitle}</h2>
            <p className="mt-1 font-mono text-[10px] uppercase text-[#737373]">{weekLabel}</p>
          </div>
        )}

        {monthlyReport ? (
          <Link href={`/reports/monthly/${monthStr}`} className={ACTIVE_CARD_CLASS}>
            <ArrowRight className="mb-3 h-6 w-6 text-[#111111]" strokeWidth={1.5} aria-hidden="true" />
            <h2 className="font-serif text-lg font-black text-[#111111]">{copy.monthlyTitle}</h2>
            <p className="mt-1 font-mono text-[10px] uppercase text-[#737373]">{monthLabel}</p>
          </Link>
        ) : (
          <div aria-disabled="true" className={DISABLED_CARD_CLASS}>
            <ArrowRight className="mb-3 h-6 w-6 text-[#111111]" strokeWidth={1.5} aria-hidden="true" />
            <h2 className="font-serif text-lg font-black text-[#111111]">{copy.monthlyTitle}</h2>
            <p className="mt-1 font-mono text-[10px] uppercase text-[#737373]">{monthLabel}</p>
          </div>
        )}
      </div>

      {/* Calendar */}
      <ReportCalendar
        year={Number(today.slice(0, 4))}
        month={Number(today.slice(5, 7)) - 1}
        dates={dates}
        today={today}
        locale={locale}
      />

      {dates.length === 0 && (
        <p className="mt-4 font-body text-sm italic text-[#737373]">
          {copy.noSnapshotsNotice}
        </p>
      )}

      {/* Today's Report — live trending data */}
      <div className="mt-16 border-t-4 border-[#111111] pt-10">
        <h2 className="mb-6 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#737373]">
          {copy.todayLiveHeading(today)}
        </h2>
        <AiReport
          trending={trending}
          sources={{ sources, updatedAt: new Date().toISOString() }}
          locale={locale}
        />
      </div>
    </main>
  );
}
