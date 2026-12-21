import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ProseLinks } from "@/components/prose-links";
import { ReportCalendar } from "@/components/report-calendar";
import { SignalList } from "@/components/signal-list";
import { getTrending } from "@/lib/aggregator";
import { getDigest } from "@/lib/digest";
import { getDailyReport, getReportDates, isValidDate, utcDateString } from "@/lib/reports";
import type { SourceStatus, TrendingResponse } from "@/lib/types";
import { getSourceStatuses } from "@/lib/sources";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export async function generateMetadata({ params }: { params: Promise<{ date: string }> }): Promise<Metadata> {
  const { date } = await params;
  if (!isValidDate(date)) {
    return { title: "报告未找到 — The Tech Ledger" };
  }
  return {
    title: `${date} 报告 — The Tech Ledger`,
    description: `${date} 的每日科技信号快照与 AI 社论报告。`,
  };
}

function NewsSection({ date }: { date: string }) {
  const digest = getDigest(date);
  if (!digest) return null;
  return (
    <section className="mt-14 border-t-2 border-[#111111] pt-6">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-serif text-2xl font-black text-[#111111]">News Digest</h2>
        <span className="font-mono text-[10px] uppercase tracking-widest text-[#737373]">
          {digest.items.length} 条 ·{" "}
          <Link href={`/news?date=${date}`} className="font-bold text-[#111111] hover:text-[#CC0000]">
            全部日报
          </Link>
        </span>
      </div>
      <ol>
        {digest.items.map((item) => (
          <li key={item.n} className="flex items-baseline gap-3 border-b border-[#E5E5E0] py-3">
            <span className="min-w-[28px] font-serif text-lg font-black leading-none text-[#111111]">
              {String(item.n).padStart(2, "0")}
            </span>
            <div className="min-w-0 flex-1">
              <Link
                href={`/digest/${digest.date}/${item.n}`}
                className="font-serif text-sm font-bold leading-snug text-[#111111] hover:text-[#CC0000]"
              >
                {item.title}
              </Link>
              <span className="ml-2 font-mono text-[10px] text-[#737373]">
                {item.date} · {item.sourceName}
              </span>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default async function DailyReportPage({ params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  if (!isValidDate(date)) notFound();

  const [year, month, day] = date.split("-").map(Number);
  const formatted = new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

  const today = utcDateString();
  const isToday = date === today;
  const [report, dates] = await Promise.all([getDailyReport(date), getReportDates()]);
  // 历史日期必须有已刊发的社论或快照。
  if (!report && !isToday) notFound();

  let live: TrendingResponse | null = null;
  let sources: SourceStatus[] = [];
  if (!report && isToday) {
    // 用本轮真实 runs 映射 Source Desk，避开冷启动时读未写入缓存的竞态。
    live = await getTrending();
    sources = await getSourceStatuses(live.sources);
  }

  return (
    <main className="mx-auto max-w-screen-xl px-4 py-28">
        <p className="mb-4 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">Daily Edition</p>
        <h1 className="mb-2 font-serif text-4xl font-black text-[#111111] sm:text-5xl">{formatted}</h1>
        <p className="mb-10 font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
          {report && report.signals.length === 0 && report.aiSummary
            ? `每日总结报告 · 刊发日期 ${date}`
            : report
              ? `${report.total} signals · Snapshot at ${new Date(report.snapshotAt).toLocaleTimeString("en-US", {
                hour: "2-digit",
                minute: "2-digit",
                timeZone: "UTC",
              })} UTC`
              : `${live?.total ?? 0} signals · 今日尚未刊发快照`}
        </p>

        {report?.aiSummary ? (
          <div className="space-y-6 font-body text-base leading-relaxed text-[#525252]">
            {report.aiSummary.trim().split(/\r?\n(?:[ \t]*\r?\n)+/).map((paragraph, index) => {
              const lines = paragraph.split(/\r?\n/);
              if (lines.every((line) => line.startsWith("- "))) {
                return (
                  <ul key={index} className="list-disc space-y-2 pl-6">
                    {lines.map((line, lineIndex) => (
                      <li key={lineIndex}><ProseLinks text={line.slice(2)} /></li>
                    ))}
                  </ul>
                );
              }
              return <p key={index} className="whitespace-pre-line"><ProseLinks text={paragraph} /></p>;
            })}
          </div>
        ) : report ? (
          <div className="border border-[#111111] py-16 text-center">
            <p className="font-serif text-lg italic text-[#737373]">Snapshot captured, editorial not generated yet.</p>
          </div>
        ) : null}

        {report && report.signals.length > 0 ? (
          <section className="mt-14 border-t-2 border-[#111111] pt-6">
            <h2 className="mb-4 font-serif text-2xl font-black text-[#111111]">Signals</h2>
            <ol>
              {report.signals.map((signal, index) => (
                <li key={signal.id} className="flex items-baseline gap-3 border-b border-[#E5E5E0] py-3">
                  <span className="min-w-[28px] font-serif text-lg font-black leading-none text-[#111111]">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <a
                      href={signal.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-serif text-sm font-bold leading-snug text-[#111111] hover:text-[#CC0000]"
                    >
                      {signal.title}
                    </a>
                    <span className="ml-2 font-mono text-[10px] text-[#737373]">
                      {signal.sourceLabel} · {signal.scoreLabel}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ) : live ? (
          <SignalList signals={live.signals} sources={sources} />
        ) : null}

        <NewsSection date={date} />

        <section className="mt-14 border-t-2 border-[#111111] pt-6">
          <h2 className="mb-4 font-serif text-2xl font-black text-[#111111]">This Month</h2>
          <ReportCalendar year={year} month={month - 1} dates={dates} today={today} locale="zh" />
        </section>

        <Link
          href="/reports"
          className="mt-10 inline-flex min-h-[44px] items-center gap-2 border border-[#111111] bg-[#111111] px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#F9F9F7] transition-all duration-200 hover:bg-[#F9F9F7] hover:text-[#111111]"
        >
          &larr; All Reports
        </Link>
    </main>
  );
}
