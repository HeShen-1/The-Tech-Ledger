import type { Metadata } from "next";
import Link from "next/link";
import { Calendar, ArrowRight } from "lucide-react";
import { AiReport } from "@/components/ai-report";
import { ReportCalendar } from "@/components/report-calendar";
import { getTrending } from "@/lib/aggregator";
import { bilingualAlternates } from "@/lib/hreflang";
import type { Locale } from "@/lib/i18n";
import { getReportDates, isoWeekKey, utcDateString, weekStartUtc } from "@/lib/reports";
import { getPageCopy } from "@/lib/page-copy";
import { getSourceStatuses } from "@/lib/sources";

export function reportsMetadata(locale: Locale): Metadata {
  const { title, description } = getPageCopy(locale).reportsMeta;
  return {
    title,
    description,
    alternates: bilingualAlternates(locale, "/reports"),
  };
}

export default async function ReportsPage() {
  const [dates, trending] = await Promise.all([getReportDates(), getTrending()]);
  const sources = await getSourceStatuses(trending.sources);
  const today = utcDateString();
  const hasToday = dates.includes(today);

  const weekStr = isoWeekKey();
  const monthStr = today.slice(0, 7);

  const weekMonday = weekStartUtc(weekStr);
  const weekSunday = new Date(weekMonday.getTime() + 6 * 86400000);
  const weekLabel = `${weekMonday.toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" })} – ${weekSunday.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}`;
  const monthLabel = new Date(
    Date.UTC(Number(monthStr.slice(0, 4)), Number(monthStr.slice(5, 7)) - 1, 1),
  ).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <main className="mx-auto max-w-screen-xl px-4 py-28">
      <p className="mb-4 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
        Archive
      </p>
      <h1 className="mb-4 font-serif text-4xl font-black text-[#111111] sm:text-5xl">
        Reports
      </h1>
      <p className="mb-12 max-w-xl font-body text-base leading-relaxed text-[#525252]">
        Daily snapshots of trending signals. Click a marked date to view the report. Weekly and monthly digests aggregate the top stories.
      </p>

      {/* Quick links */}
      <div className="mb-12 grid gap-4 sm:grid-cols-3">
        <Link
          href={hasToday ? `/reports/${today}` : "#"}
          className={`border border-[#111111] p-5 transition-[transform,box-shadow] duration-200 hover:bg-[#F5F5F5] hover:shadow-[4px_4px_0px_0px_#111111] ${!hasToday ? "pointer-events-none opacity-40" : ""}`}
        >
          <Calendar className="mb-3 h-6 w-6 text-[#CC0000]" strokeWidth={1.5} />
          <h3 className="font-serif text-lg font-black text-[#111111]">Today&apos;s Report</h3>
          <p className="mt-1 font-mono text-[10px] uppercase text-[#737373]">{hasToday ? today : "Not yet generated"}</p>
        </Link>
        <Link
          href={`/reports/weekly/${weekStr}`}
          className="border border-[#111111] p-5 transition-[transform,box-shadow] duration-200 hover:bg-[#F5F5F5] hover:shadow-[4px_4px_0px_0px_#111111]"
        >
          <ArrowRight className="mb-3 h-6 w-6 text-[#111111]" strokeWidth={1.5} />
          <h3 className="font-serif text-lg font-black text-[#111111]">Weekly Digest</h3>
          <p className="mt-1 font-mono text-[10px] uppercase text-[#737373]">{weekLabel}</p>
        </Link>
        <Link
          href={`/reports/monthly/${monthStr}`}
          className="border border-[#111111] p-5 transition-[transform,box-shadow] duration-200 hover:bg-[#F5F5F5] hover:shadow-[4px_4px_0px_0px_#111111]"
        >
          <ArrowRight className="mb-3 h-6 w-6 text-[#111111]" strokeWidth={1.5} />
          <h3 className="font-serif text-lg font-black text-[#111111]">Monthly Digest</h3>
          <p className="mt-1 font-mono text-[10px] uppercase text-[#737373]">{monthLabel}</p>
        </Link>
      </div>

      {/* Calendar */}
      <ReportCalendar
        year={Number(today.slice(0, 4))}
        month={Number(today.slice(5, 7)) - 1}
        dates={dates}
      />

      {dates.length === 0 && (
        <p className="mt-4 font-body text-sm italic text-[#737373]">
          No stored snapshots yet. Reports are generated daily. Showing today&apos;s live data below.
        </p>
      )}

      {/* Today's Report — live trending data */}
      <div className="mt-16 border-t-4 border-[#111111] pt-10">
        <h2 className="mb-6 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#737373]">
          Today&apos;s Report — {today}
        </h2>
        <AiReport trending={trending} sources={{ sources, updatedAt: new Date().toISOString() }} />
      </div>
    </main>
  );
}
