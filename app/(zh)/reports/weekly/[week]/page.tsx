import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ProseLinks } from "@/components/prose-links";
import { WeekCalendar } from "@/components/week-calendar";
import { getReportDates, getWeeklyReport, isValidWeek, weekStartUtc } from "@/lib/reports";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export async function generateMetadata({ params }: { params: Promise<{ week: string }> }): Promise<Metadata> {
  const { week } = await params;
  if (!isValidWeek(week)) {
    return { title: "周报未找到 — The Tech Ledger" };
  }
  return {
    title: `${week} 周报 — The Tech Ledger`,
    description: `${week}（${weekDisplayName(week)}）的每周科技信号综述与趋势回顾。`,
  };
}

const MS_DAY = 86_400_000;

function weekDisplayName(week: string): string {
  const start = weekStartUtc(week);
  const end = new Date(start.getTime() + 6 * MS_DAY);
  const startText = start.toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
  const endText = end.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
  return `${startText} – ${endText}`;
}

export default async function WeeklyReportPage({ params }: { params: Promise<{ week: string }> }) {
  const { week } = await params;
  if (!isValidWeek(week)) notFound();

  const [report, dates] = await Promise.all([getWeeklyReport(week), getReportDates()]);
  if (!report) notFound();

  return (
    <main className="mx-auto max-w-screen-xl px-4 py-28">
        <p className="mb-4 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">Weekly Digest</p>
        <h1 className="mb-2 font-serif text-4xl font-black text-[#111111] sm:text-5xl">{weekDisplayName(week)}</h1>
        <p className="mb-10 font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
          {week} &middot; {report.days} days &middot; {report.signals.length} unique signals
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
            <p className="font-serif text-lg italic text-[#737373]">Weekly editorial not generated yet.</p>
          </div>
        )}

        {report.signals.length > 0 && (
          <section className="mb-14 border-t-2 border-[#111111] pt-6">
            <h2 className="mb-4 font-serif text-2xl font-black text-[#111111]">Signals of the week</h2>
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

        <WeekCalendar week={week} dates={dates} />

        <Link
          href="/reports"
          className="mt-10 inline-flex min-h-[44px] items-center gap-2 border border-[#111111] bg-[#111111] px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#F9F9F7] transition-all duration-200 hover:bg-[#F9F9F7] hover:text-[#111111]"
        >
          &larr; All Reports
        </Link>
    </main>
  );
}
