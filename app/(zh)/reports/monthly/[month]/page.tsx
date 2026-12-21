import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ProseLinks } from "@/components/prose-links";
import { ReportCalendar } from "@/components/report-calendar";
import { getMonthlyReport, getReportDates, isValidMonth, utcDateString } from "@/lib/reports";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export async function generateMetadata({ params }: { params: Promise<{ month: string }> }): Promise<Metadata> {
  const { month: monthKey } = await params;
  if (!isValidMonth(monthKey)) {
    return { title: "月报未找到 — The Tech Ledger" };
  }
  return {
    title: `${monthKey} 月报 — The Tech Ledger`,
    description: `${monthKey}（${monthDisplayName(monthKey)}）的每月科技信号综述与趋势回顾。`,
  };
}

function monthDisplayName(month: string): string {
  const [year, value] = month.split("-").map(Number);
  return new Date(Date.UTC(year, value - 1, 1)).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default async function MonthlyReportPage({ params }: { params: Promise<{ month: string }> }) {
  const { month: monthKey } = await params;
  if (!isValidMonth(monthKey)) notFound();

  const [report, dates] = await Promise.all([getMonthlyReport(monthKey), getReportDates()]);
  if (!report) notFound();

  const [year, month] = monthKey.split("-").map(Number);

  return (
    <main className="mx-auto max-w-screen-xl px-4 py-28">
        <p className="mb-4 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">Monthly Digest</p>
        <h1 className="mb-2 font-serif text-4xl font-black text-[#111111] sm:text-5xl">{monthDisplayName(monthKey)}</h1>
        <p className="mb-10 font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
          {monthKey} &middot; {report.days} days &middot; {report.signals.length} unique signals
        </p>

        {report.aiSummary ? (
          <div className="mb-14 space-y-6 font-body text-base leading-relaxed text-[#525252]">
            {report.aiSummary.split("\n\n").map((paragraph, index) => (
              <p key={index}>
                <ProseLinks text={paragraph} />
              </p>
            ))}
          </div>
        ) : (
          <div className="mb-14 border border-[#111111] py-16 text-center">
            <p className="font-serif text-lg italic text-[#737373]">Monthly editorial not generated yet.</p>
          </div>
        )}

        {report.signals.length > 0 && (
          <section className="mb-14 border-t-2 border-[#111111] pt-6">
            <h2 className="mb-4 font-serif text-2xl font-black text-[#111111]">Signals of the month</h2>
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
        )}

        <ReportCalendar
          year={year}
          month={month - 1}
          dates={dates}
          today={utcDateString()}
          locale="zh"
        />

        <Link
          href="/reports"
          className="mt-10 inline-flex min-h-[44px] items-center gap-2 border border-[#111111] bg-[#111111] px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#F9F9F7] transition-all duration-200 hover:bg-[#F9F9F7] hover:text-[#111111]"
        >
          &larr; All Reports
        </Link>
    </main>
  );
}
