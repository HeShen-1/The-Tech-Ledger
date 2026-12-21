import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import InsideIndex, { type InsideIndexSection } from "@/components/inside-index";
import MarketTicker from "@/components/market-ticker";
import MarketsStrip from "@/components/markets-strip";
import Masthead from "@/components/masthead";
import { WireRail, type WireRailCopy, type WireRow } from "@/components/wire-rail";
import { getTrending } from "@/lib/aggregator";
import { digestItemHref, getAllDigests, getDigestDates } from "@/lib/digest";
import { formatAge } from "@/lib/format";
import { bilingualAlternates } from "@/lib/hreflang";
import { localizedHref, type Locale } from "@/lib/i18n";
import { getMarkets } from "@/lib/markets";
import { getPageCopy } from "@/lib/page-copy";
import { renderTime } from "@/lib/render-time";
import { selectEditionSignals } from "@/lib/wire";

/** 头条之后展示的次条数量（票面要求 3–4 条） */
const SECONDARY_COUNT = 4;
/** The Wire rail shows the ten highest-ranked Signals. */
const WIRE_ROWS = 10;

function loadIssue() {
  const digests = getAllDigests(); // 新 → 旧，且已剔除无法解析的期数
  const dates = getDigestDates();
  const latest = digests[0] ?? null;
  // 期号 = 该期在全部已刊发期数中的顺位（第几期）
  const issueNo =
    latest && dates.includes(latest.date) ? dates.length - dates.indexOf(latest.date) : null;
  return { latest, issueNo, issueCount: dates.length };
}

export function frontPageMetadata(locale: Locale): Metadata {
  const { latest } = loadIssue();
  const alternates = bilingualAlternates(locale, "/");
  const isEn = locale === "en";
  if (!latest) {
    return {
      title: isEn
        ? "The Tech Ledger — Daily Tech Intelligence"
        : "The Tech Ledger — 每日科技情报",
      description: isEn
        ? "A daily technology ledger: one curated AI digest issue per day, printed as a broadsheet front page."
        : "每日科技情报：每天一期精选 AI 日报，以报纸头版的方式排版。",
      alternates,
    };
  }
  const lead = latest.items[0];
  return {
    title: `${latest.date} — The Tech Ledger`,
    // Digest content is Chinese; the English edition describes the issue instead
    // of pasting Chinese prose into an English page's metadata.
    description: isEn
      ? `The ${latest.date} edition of The Tech Ledger — one curated AI digest issue, printed as a broadsheet front page.`
      : lead
        ? lead.summary.slice(0, 160)
        : `The ${latest.date} edition of The Tech Ledger.`,
    alternates,
  };
}

export default async function FrontPage({ locale }: { locale: Locale }) {
  const copy = getPageCopy(locale);
  const { latest, issueNo, issueCount } = loadIssue();
  // 头版每小时重新验证；Wire 与 Markets 各自读 KV 的 UTC 小时窗口。
  const [trending, markets] = await Promise.all([getTrending(), getMarkets()]);
  // 全站统一用 UTC 判断「今天」，不读服务器本地时区
  const now = renderTime();
  const today = new Date(now).toISOString().slice(0, 10);

  const sections: InsideIndexSection[] = copy.insideIndex.sections.map((section) => ({
    index: section.index,
    label: section.label,
    detail: section.detail,
    href: localizedHref(locale, section.base),
  }));

  // Ages are resolved here so the client tabs cannot cause a hydration drift.
  const wireRows: WireRow[] = selectEditionSignals(trending.signals, WIRE_ROWS).map(
    (signal) => ({ signal, age: formatAge(signal.timestamp, now, locale) }),
  );
  const signalsHref = localizedHref(locale, "/signals");

  // Client components cannot receive functions; resolve the copy to strings.
  const wireCopy: WireRailCopy = {
    heading: copy.wire.heading,
    note: copy.wire.note(wireRows.length, trending.total),
    staleBadge: copy.wire.staleBadge,
    stale: copy.wire.stale,
    viewAll: copy.wire.viewAll,
    empty: copy.wire.empty,
    tabs: copy.wire.tabs,
    filteredEmpty: {
      all: copy.wire.filteredEmpty(copy.wire.tabs.all),
      github: copy.wire.filteredEmpty(copy.wire.tabs.github),
      arxiv: copy.wire.filteredEmpty(copy.wire.tabs.arxiv),
      huggingface: copy.wire.filteredEmpty(copy.wire.tabs.huggingface),
    },
  };

  return (
    <main>
      <Masthead issueDate={latest?.date ?? null} issueNo={issueNo} issueCount={issueCount} />

      <MarketTicker markets={markets} label={copy.markets.tickerLabel} locale={locale} />

      {latest === null ? (
        // 无任何已刊发期数：宁可空着，也不摆占位故事
        <section className="mx-auto max-w-screen-xl px-4 py-20">
          <div className="border-2 border-[#111111] px-6 py-16 text-center">
            <p className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
              {copy.frontPage.emptyEyebrow}
            </p>
            <h2 className="mb-4 font-serif text-3xl font-black leading-tight text-[#111111] sm:text-4xl">
              {copy.frontPage.emptyTitle}
            </h2>
            <p className="mx-auto max-w-xl font-body text-base leading-relaxed text-[#525252]">
              {copy.frontPage.emptyBody}
            </p>
            <Link
              href={localizedHref(locale, "/news")}
              className="mt-8 inline-flex min-h-[44px] items-center gap-2 border border-[#111111] bg-[#111111] px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#F9F9F7] transition-colors duration-200 hover:bg-[#F9F9F7] hover:text-[#111111] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
            >
              {copy.frontPage.emptyCta}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>
      ) : (
        <IssueFrontPage
          locale={locale}
          issue={latest}
          isToday={latest.date === today}
        />
      )}

      <WireRail
        rows={wireRows}
        stale={trending.stale}
        viewAllHref={signalsHref}
        copy={wireCopy}
      />

      <MarketsStrip
        markets={markets}
        copy={copy.markets}
        viewAllHref={`${signalsHref}#markets`}
        locale={locale}
      />

      <InsideIndex
        sections={sections}
        heading={copy.insideIndex.heading}
        count={copy.insideIndex.count(sections.length)}
      />
    </main>
  );
}

function IssueFrontPage({
  locale,
  issue,
  isToday,
}: {
  locale: Locale;
  issue: NonNullable<ReturnType<typeof loadIssue>["latest"]>;
  isToday: boolean;
}) {
  const { frontPage } = getPageCopy(locale);
  const lead = issue.items[0];
  const secondary = issue.items.slice(1, 1 + SECONDARY_COUNT);

  return (
    <>
      {/* 今天还没有刊发时，回落显示最近一期，并如实说明 */}
      {!isToday && (
        <div className="border-b border-[#111111] bg-[#F5F5F5]">
          <p className="mx-auto max-w-screen-xl px-4 py-2 font-mono text-[10px] uppercase tracking-[0.15em] text-[#525252]">
            <span className="font-bold text-[#CC0000]">{frontPage.notPublishedBadge}</span>
            <span className="mx-2" aria-hidden="true">
              &middot;
            </span>
            {frontPage.fallbackNotice(issue.date)}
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
            {frontPage.leadHeading}
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
            {frontPage.itemOf(String(lead.n).padStart(2, "0"), issue.items.length, issue.date)}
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
                {frontPage.filed}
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
                  {frontPage.readItem}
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
              {frontPage.todaysIssue}
            </h2>
            <Link
              href={`${localizedHref(locale, "/news")}?date=${issue.date}`}
              className="font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-[#111111] underline-offset-4 transition-colors duration-200 hover:text-[#CC0000] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
            >
              {frontPage.allStories(issue.items.length)}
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
                    {frontPage.secondaryFooter(item.sourceName)}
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
