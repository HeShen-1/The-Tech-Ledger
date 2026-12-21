import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { AiReport } from "@/components/ai-report";
import { ProseLinks } from "@/components/prose-links";
import { ReportCalendar } from "@/components/report-calendar";
import { getDigest } from "@/lib/digest";
import { getDailyReport, getReportDates, isValidDate, utcDateString } from "@/lib/reports";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

const reportLinkClass = "inline-flex min-h-[44px] items-center gap-2 border border-[#111111] px-4 py-2 font-mono text-xs font-bold uppercase tracking-widest transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]";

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
        <h2 className="font-serif text-2xl font-black text-[#111111]">当日精选日报</h2>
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
  const formatted = new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
    timeZone: "UTC",
  });

  const today = utcDateString();
  const [report, dates] = await Promise.all([getDailyReport(date), getReportDates()]);
  if (!report) notFound();

  const olderDate = dates.find((reportDate) => reportDate < date);
  const newerDate = dates.findLast((reportDate) => reportDate > date);
  const hasSignals = report.signals.length > 0;

  return (
    <main className="mx-auto max-w-screen-xl px-4 py-28">
        <p className="mb-4 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">每日报告 · {date}</p>
        <h1 className="mb-2 font-serif text-4xl font-black text-[#111111] sm:text-5xl">{formatted}</h1>
        <p className="mb-10 font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
          {hasSignals
            ? `${report.total} 条信号 · 快照时间 ${new Date(report.snapshotAt).toLocaleTimeString("zh-CN", {
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
              timeZone: "Asia/Shanghai",
            })} CST`
            : report.aiSummary ? `每日总结报告 · 刊发日期 ${date}` : `日报归档 · ${date}`}
        </p>

        {report.aiSummary ? (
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
        ) : hasSignals ? (
          <div className="space-y-6">
            <div className="border border-[#111111] bg-[#F5F5F5] px-4 py-3 font-mono text-xs text-[#525252]">
              <span className="font-bold text-[#CC0000]">实时快照概览</span>
              <span className="mx-2" aria-hidden="true">&middot;</span>
              当日精选日报与编辑社论尚未刊发，以下为已采集信号的结构化播报；待当日日报刊发后将自动更新为完整编辑社论。
            </div>
            <AiReport
              trending={{
                signals: report.signals,
                total: report.total,
                cached: false,
                cachedAt: report.snapshotAt,
                stale: false,
              }}
              locale="zh"
            />
          </div>
        ) : (
          <div className="border border-[#111111] px-4 py-8 text-center">
            <p className="font-serif text-lg text-[#737373]">
              该期每日总结正在补录中，下方可浏览当天全部精选日报。
            </p>
          </div>
        )}

        {hasSignals && (
          <section className="mt-14 border-t-2 border-[#111111] pt-6">
            <h2 className="mb-4 font-serif text-2xl font-black text-[#111111]">采集信号</h2>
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

        <NewsSection date={date} />

        <section className="mt-14 border-t-2 border-[#111111] pt-6">
          <h2 className="mb-4 font-serif text-2xl font-black text-[#111111]">本月归档</h2>
          <ReportCalendar year={year} month={month - 1} dates={dates} today={today} selectedDate={date} locale="zh" />
        </section>

        <nav aria-label="日报导航" className="mt-10 flex flex-wrap gap-2">
          <Link href="/reports" className={`${reportLinkClass} bg-[#111111] text-[#F9F9F7] hover:bg-[#F9F9F7] hover:text-[#111111]`}>
            &larr; 全部报告
          </Link>
          {olderDate && (
            <Link href={`/reports/${olderDate}`} className={`${reportLinkClass} text-[#111111] hover:bg-[#111111] hover:text-[#F9F9F7]`}>
              &larr; 上一期 {olderDate}
            </Link>
          )}
          {newerDate && (
            <Link href={`/reports/${newerDate}`} className={`${reportLinkClass} text-[#111111] hover:bg-[#111111] hover:text-[#F9F9F7]`}>
              下一期 {newerDate} &rarr;
            </Link>
          )}
        </nav>
    </main>
  );
}
