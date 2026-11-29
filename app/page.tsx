import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";
import Masthead from "@/components/masthead";
import InsideIndex, { type InsideIndexSection } from "@/components/inside-index";
import { digestItemHref, getAllDigests, getDigestDates } from "@/lib/digest";

// 头版是「今天这一期」：静态渲染，按小时重新验证；真正的换版由 digest 合并后的部署带来。
export const revalidate = 3600;

/** 头条之后展示的次条数量（票面要求 3–4 条） */
const SECONDARY_COUNT = 4;

/** Inside Index 只列当前真实存在的版块；Signals / Releases 由后续票补上 */
const SECTIONS: InsideIndexSection[] = [
  {
    index: "01",
    label: "News",
    href: "/news",
    detail: "今天的 AI 行业日报，以及全部已刊发的期数。每条都附原始来源。",
  },
  {
    index: "02",
    label: "Reports",
    href: "/reports",
    detail: "按天存下的采样快照，以及每周、每月的综述版。",
  },
  {
    index: "03",
    label: "About",
    href: "/about",
    detail: "这份报纸是什么、每天如何编辑，以及它由什么搭起来。",
  },
];

function loadIssue() {
  const digests = getAllDigests(); // 新 → 旧，且已剔除无法解析的期数
  const dates = getDigestDates();
  const latest = digests[0] ?? null;
  // 期号 = 该期在全部已刊发期数中的顺位（第几期）
  const issueNo =
    latest && dates.includes(latest.date) ? dates.length - dates.indexOf(latest.date) : null;
  return { latest, issueNo, issueCount: dates.length };
}

export function generateMetadata(): Metadata {
  const { latest } = loadIssue();
  if (!latest) {
    return {
      title: "The Tech Ledger — Daily Tech Intelligence",
      description: "A daily technology ledger: one curated AI digest issue per day, printed as a broadsheet front page.",
    };
  }
  const lead = latest.items[0];
  return {
    title: `${latest.date} — The Tech Ledger`,
    description: lead ? lead.summary.slice(0, 160) : `The ${latest.date} edition of The Tech Ledger.`,
  };
}

export default function FrontPage() {
  const { latest, issueNo, issueCount } = loadIssue();
  // 全站统一用 UTC 判断「今天」，不读服务器本地时区
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <Nav />
      <main>
        <Masthead issueDate={latest?.date ?? null} issueNo={issueNo} issueCount={issueCount} />

        {latest === null ? (
          // 无任何已刊发期数：宁可空着，也不摆占位故事
          <section className="mx-auto max-w-screen-xl px-4 py-20">
            <div className="border-2 border-[#111111] px-6 py-16 text-center">
              <p className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
                The Presses Are Cold
              </p>
              <h2 className="mb-4 font-serif text-3xl font-black leading-tight text-[#111111] sm:text-4xl">
                No issue has been published yet.
              </h2>
              <p className="mx-auto max-w-xl font-body text-base leading-relaxed text-[#525252]">
                头版在第一期 Digest Issue 刊发时才会打开。在那之前这里保持空白——没有占位故事，也没有虚构的版面。
              </p>
              <Link
                href="/news"
                className="mt-8 inline-flex min-h-[44px] items-center gap-2 border border-[#111111] bg-[#111111] px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#F9F9F7] transition-colors duration-200 hover:bg-[#F9F9F7] hover:text-[#111111] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
              >
                Visit the archive
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </section>
        ) : (
          <IssueFrontPage issue={latest} isToday={latest.date === today} />
        )}

        <InsideIndex sections={SECTIONS} />
      </main>
      <Footer />
    </>
  );
}

function IssueFrontPage({
  issue,
  isToday,
}: {
  issue: NonNullable<ReturnType<typeof loadIssue>["latest"]>;
  isToday: boolean;
}) {
  const lead = issue.items[0];
  const secondary = issue.items.slice(1, 1 + SECONDARY_COUNT);

  return (
    <>
      {/* 今天还没有刊发时，回落显示最近一期，并如实说明 */}
      {!isToday && (
        <div className="border-b border-[#111111] bg-[#F5F5F5]">
          <p className="mx-auto max-w-screen-xl px-4 py-2 font-mono text-[10px] uppercase tracking-[0.15em] text-[#525252]">
            <span className="font-bold text-[#CC0000]">Not yet published</span>
            <span className="mx-2" aria-hidden="true">
              &middot;
            </span>
            今日尚未刊发，显示最近一期 {issue.date} 的头版
          </p>
        </div>
      )}

      {/* 头条 */}
      <section className="mx-auto max-w-screen-xl px-4 pt-10" aria-labelledby="lead-heading">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-[#111111] pb-2">
          <h2
            id="lead-heading"
            className="font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]"
          >
            Lead Story
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
            Item {String(lead.n).padStart(2, "0")} of {issue.items.length} &middot; {issue.date}
          </span>
        </div>

        <article>
          <h3 className="max-w-5xl font-serif text-3xl font-black leading-[1.1] tracking-tight text-[#111111] sm:text-4xl lg:text-5xl">
            <Link
              href={digestItemHref(issue.date, lead.n)}
              className="transition-colors duration-200 hover:text-[#CC0000] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
            >
              {lead.title}
            </Link>
          </h3>

          <div className="mt-6 grid gap-6 border-t border-[#111111] pt-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-10">
            <p className="font-body text-base leading-relaxed text-[#333333] sm:text-lg">
              {lead.summary}
            </p>

            <aside className="border-t border-[#E5E5E0] pt-4 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
              <p className="font-mono text-[9px] font-bold uppercase tracking-[0.25em] text-[#737373]">
                Filed
              </p>
              <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#525252]">
                {lead.date}
              </p>
              <a
                href={lead.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#111111] underline-offset-4 transition-colors duration-200 hover:text-[#CC0000] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
              >
                {lead.sourceName}
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
              <div>
                <Link
                  href={digestItemHref(issue.date, lead.n)}
                  className="mt-4 inline-flex min-h-[44px] items-center gap-2 border border-[#111111] bg-[#111111] px-5 py-3 font-mono text-[10px] font-bold uppercase tracking-widest text-[#F9F9F7] transition-colors duration-200 hover:bg-[#F9F9F7] hover:text-[#111111] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                >
                  Read the item
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </aside>
          </div>
        </article>
      </section>

      {/* 本期其余条目 */}
      {secondary.length > 0 && (
        <section
          className="mx-auto max-w-screen-xl px-4 pt-14"
          aria-labelledby="issue-heading"
        >
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-[#111111] pb-2">
            <h2
              id="issue-heading"
              className="font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#737373]"
            >
              Today&apos;s Issue
            </h2>
            <Link
              href={`/news?date=${issue.date}`}
              className="font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-[#111111] underline-offset-4 transition-colors duration-200 hover:text-[#CC0000] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
            >
              All {issue.items.length} stories &rarr;
            </Link>
          </div>

          <div className="grid border-l border-t border-[#111111] sm:grid-cols-2">
            {secondary.map((item) => (
              <article key={item.n} className="border-b border-r border-[#111111]">
                <Link
                  href={digestItemHref(issue.date, item.n)}
                  className="group flex h-full flex-col p-5 transition-colors duration-200 hover:bg-[#F5F5F5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#111111]"
                >
                  <div className="mb-3 flex items-baseline justify-between gap-3 font-mono text-[10px] uppercase tracking-[0.15em]">
                    <span className="font-bold text-[#111111]">
                      {String(item.n).padStart(2, "0")}
                    </span>
                    <span className="text-[#737373]">{item.date}</span>
                  </div>
                  <h3 className="font-serif text-lg font-black leading-tight text-[#111111] transition-colors duration-200 group-hover:text-[#CC0000] sm:text-xl">
                    {item.title}
                  </h3>
                  <p className="mt-2 font-body text-sm leading-relaxed text-[#525252] line-clamp-3">
                    {item.summary}
                  </p>
                  <span className="mt-auto pt-4 font-mono text-[9px] uppercase tracking-[0.15em] text-[#737373]">
                    {item.sourceName} &middot; read item &rarr;
                  </span>
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
