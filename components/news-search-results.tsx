import Link from "next/link";
import { digestItemHref } from "@/lib/digest";
import type { Locale } from "@/lib/i18n";
import { newsHref, type NewsSearchGroup } from "@/lib/news";
import { getPageCopy } from "@/lib/page-copy";

interface NewsSearchResultsProps {
  locale: Locale;
  q: string;
  groups: NewsSearchGroup[];
  /** 应用来源筛选之前的命中数 */
  totalMatches: number;
  /** 实际渲染的命中数（超过上限时截断） */
  shownCount: number;
  /** URL 里显式的日期筛选 */
  date: string | null;
  source: string | null;
}

/** 检索视图：命中按刊发日期分组，每组都能跳回那一期 */
export function NewsSearchResults({
  locale,
  q,
  groups,
  totalMatches,
  shownCount,
  date,
  source,
}: NewsSearchResultsProps) {
  const copy = getPageCopy(locale).news.results;

  if (totalMatches === 0) {
    return (
      <div className="border border-[#111111] px-6 py-16 text-center">
        <p className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
          {copy.noMatchesEyebrow}
        </p>
        <h2 className="mb-3 font-serif text-xl font-black leading-tight text-[#111111] sm:text-2xl">
          {copy.noMatchesTitle(q)}
        </h2>
        <p className="mx-auto max-w-xl font-body text-sm leading-relaxed text-[#525252]">
          {copy.noMatchesBody}
          {date || source ? copy.noMatchesFiltered : copy.noMatchesRetry}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href={newsHref({ date, source }, locale)}
            className="inline-flex min-h-[44px] items-center border border-[#111111] bg-[#111111] px-5 py-3 font-mono text-[10px] font-bold uppercase tracking-widest text-[#F9F9F7] transition-colors duration-200 hover:bg-[#F9F9F7] hover:text-[#111111] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
          >
            {copy.clearKeyword}
          </Link>
          {source && (
            <Link
              href={newsHref({ date, q }, locale)}
              className="inline-flex min-h-[44px] items-center border border-[#111111] px-5 py-3 font-mono text-[10px] font-bold uppercase tracking-widest text-[#111111] transition-colors duration-200 hover:bg-[#111111] hover:text-[#F9F9F7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
            >
              {copy.clearSource}
            </Link>
          )}
          {date && (
            <Link
              href={newsHref({ source, q }, locale)}
              className="inline-flex min-h-[44px] items-center border border-[#111111] px-5 py-3 font-mono text-[10px] font-bold uppercase tracking-widest text-[#111111] transition-colors duration-200 hover:bg-[#111111] hover:text-[#F9F9F7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
            >
              {copy.clearDate}
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <section aria-labelledby="search-results-heading">
      <div className="mb-6 border-b-2 border-[#111111] pb-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
          <h2
            id="search-results-heading"
            className="font-serif text-2xl font-black tracking-tight text-[#111111] sm:text-3xl"
          >
            {copy.heading(q)}
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
            {copy.summary(totalMatches, shownCount, groups.length)}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#737373]">
          <span className="font-bold text-[#CC0000]">{copy.label}</span>
          {date && (
            <Link
              href={newsHref({ source, q }, locale)}
              className="inline-flex min-h-[44px] items-center border border-[#E5E5E0] px-3 py-1 text-[#525252] underline-offset-2 transition-colors duration-200 hover:border-[#111111] hover:text-[#111111] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
            >
              {copy.within(date)}
            </Link>
          )}
          {source && (
            <Link
              href={newsHref({ date, q }, locale)}
              className="inline-flex min-h-[44px] items-center border border-[#E5E5E0] px-3 py-1 text-[#525252] underline-offset-2 transition-colors duration-200 hover:border-[#111111] hover:text-[#111111] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
            >
              {copy.source(source)}
            </Link>
          )}
        </div>
        {totalMatches > shownCount && (
          <p className="mt-2 font-body text-xs leading-relaxed text-[#737373]">
            {copy.truncation(shownCount)}
          </p>
        )}
      </div>

      {groups.map((group) => (
        <section key={group.date} aria-labelledby={`group-${group.date}`} className="mb-12">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-[#111111] pb-2">
            <h3 id={`group-${group.date}`} className="font-serif text-lg font-black text-[#111111]">
              <Link
                href={newsHref({ date: group.date }, locale)}
                className="underline-offset-4 transition-colors duration-200 hover:text-[#CC0000] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                style={{ textDecorationColor: "#CC0000" }}
              >
                {group.date}
              </Link>
            </h3>
            <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
              {copy.groupSummary(group.results.length)}
            </span>
          </div>

          <div className="border-t border-[#E5E5E0]">
            {group.results.map((result) => (
              <article
                key={`${result.item.date}-${result.item.n}`}
                className="group border-b border-[#E5E5E0] px-1 py-4 transition-colors duration-200 hover:bg-[#F5F5F5] sm:px-3"
              >
                <div className="flex items-baseline gap-3">
                  <span className="min-w-[28px] font-mono text-[10px] font-bold text-[#737373]">
                    {String(result.item.n).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h4 className="font-serif text-base font-black leading-tight text-[#111111]">
                      <Link
                        href={digestItemHref(result.item.date, result.item.n)}
                        className="transition-colors duration-200 group-hover:text-[#CC0000] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
                      >
                        {result.item.title}
                      </Link>
                    </h4>
                    <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.12em] text-[#737373]">
                      {result.item.sourceName}
                    </p>
                    <p className="mt-1.5 font-body text-sm leading-relaxed text-[#525252] line-clamp-2">
                      {result.item.summary}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </section>
  );
}
