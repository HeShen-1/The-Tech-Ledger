import type { Metadata } from "next";
import Link from "next/link";
import { NewsControls } from "@/components/news-controls";
import { NewsIssueList } from "@/components/news-issue-list";
import { NewsSearchResults } from "@/components/news-search-results";
import { getAllDigests } from "@/lib/digest";
import { bilingualAlternates } from "@/lib/hreflang";
import type { Locale } from "@/lib/i18n";
import {
  NEWS_MAX_RESULTS,
  countSources,
  defaultIssueDate,
  groupSearchResults,
  isFallbackEdition,
  isValidDateKey,
  issueNeighbours,
  issueNumber,
  newsHref,
  parseNewsFilters,
  utcToday,
  withSelectedSource,
} from "@/lib/news";
import { getPageCopy } from "@/lib/page-copy";
import { rankSearchItems } from "@/lib/search-query";
import type { DigestSearchItem } from "@/lib/search-types";

type NewsSearchParams = Record<string, string | string[] | undefined>;

export interface NewsPageProps {
  searchParams: Promise<NewsSearchParams>;
}

/** hreflang 用同一组筛选参数镜像两种语言；没有参数时就是干净的 /news 对 /en/news */
export function newsMetadata(
  locale: Locale,
  searchParams: NewsSearchParams,
): Metadata {
  const filters = parseNewsFilters(searchParams);
  const query = new URLSearchParams();
  if (filters.date) query.set("date", filters.date);
  if (filters.source) query.set("source", filters.source);
  if (filters.q) query.set("q", filters.q);
  const copy = getPageCopy(locale).news;
  return {
    title: `${copy.title} — The Tech Ledger`,
    description: copy.metaDescription,
    alternates: bilingualAlternates(locale, "/news", { query: query.toString() }),
    ...(filters.q.length > 0 ? { robots: { index: false, follow: true } } : {}),
  };
}

/** 顶部报头：期数/条数/RSS，保持原有版面 */
function NewsHeader({
  locale,
  issueCount,
  itemCount,
  latestDate,
}: {
  locale: Locale;
  issueCount: number;
  itemCount: number;
  latestDate: string | null;
}) {
  const copy = getPageCopy(locale).news;
  return (
    <div className="mb-8 ml-4 border-l-[3px] border-[#CC0000] pl-4 sm:ml-8">
      <p className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
        {copy.eyebrow}
      </p>
      <h1 className="mb-3 font-serif text-4xl font-black tracking-tight text-[#111111] sm:text-5xl">
        {copy.title}
      </h1>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
        <span>{copy.cadence}</span>
        {issueCount > 0 && (
          <>
            <span aria-hidden="true">&middot;</span>
            <span>{copy.issueSummary(issueCount, itemCount)}</span>
          </>
        )}
        {latestDate && (
          <>
            <span aria-hidden="true">&middot;</span>
            <span>{copy.latest(latestDate)}</span>
          </>
        )}
        <span aria-hidden="true">&middot;</span>
        <a
          href="/feed/digest.xml"
          className="font-bold text-[#111111] underline-offset-4 transition-colors hover:text-[#CC0000] hover:underline"
          style={{ textDecorationColor: "#CC0000" }}
        >
          {copy.rss}
        </a>
      </p>
      {copy.itemLanguageNote && (
        <p className="mt-2 max-w-xl font-body text-xs leading-relaxed text-[#737373]">
          {copy.itemLanguageNote}
        </p>
      )}
    </div>
  );
}

/** 一个日期在存档里不存在时，如实说明，不编造内容 */
function MissingDateState({
  locale,
  date,
  latestDate,
  q,
  source,
}: {
  locale: Locale;
  date: string;
  latestDate: string | null;
  q: string;
  source: string | null;
}) {
  const copy = getPageCopy(locale).news.missing;
  const valid = isValidDateKey(date);
  return (
    <div className="border-2 border-[#111111] px-6 py-16 text-center">
      <p className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
        {copy.eyebrow}
      </p>
      <h2 className="mb-4 font-serif text-2xl font-black leading-tight text-[#111111] sm:text-3xl">
        {valid ? copy.titleNoIssue(date) : copy.titleInvalidDate}
      </h2>
      <p className="mx-auto max-w-xl font-body text-base leading-relaxed text-[#525252]">
        {valid ? copy.bodyNoIssue : copy.bodyInvalidDate}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          href={newsHref({}, locale)}
          className="inline-flex min-h-[44px] items-center border border-[#111111] bg-[#111111] px-5 py-3 font-mono text-[10px] font-bold uppercase tracking-widest text-[#F9F9F7] transition-colors duration-200 hover:bg-[#F9F9F7] hover:text-[#111111] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
        >
          {copy.backToday}
        </Link>
        {latestDate && (
          <Link
            href={newsHref({ date: latestDate }, locale)}
            className="inline-flex min-h-[44px] items-center border border-[#111111] px-5 py-3 font-mono text-[10px] font-bold uppercase tracking-widest text-[#111111] transition-colors duration-200 hover:bg-[#111111] hover:text-[#F9F9F7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
          >
            {copy.openLatest(latestDate)}
          </Link>
        )}
        {q && (
          <Link
            href={newsHref({ source, q }, locale)}
            className="inline-flex min-h-[44px] items-center border border-[#111111] px-5 py-3 font-mono text-[10px] font-bold uppercase tracking-widest text-[#111111] transition-colors duration-200 hover:bg-[#111111] hover:text-[#F9F9F7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
          >
            {copy.searchAll(q)}
          </Link>
        )}
      </div>
    </div>
  );
}

export default function NewsArchivePage({
  locale,
  searchParams,
}: {
  locale: Locale;
  searchParams: NewsSearchParams;
}) {
  const copy = getPageCopy(locale).news;
  const filters = parseNewsFilters(searchParams);
  const digests = getAllDigests(); // 新 → 旧，且已剔除无法解析的期数
  const dates = digests.map((digest) => digest.date);
  const issuesByDate = new Map(digests.map((digest) => [digest.date, digest]));
  const today = utcToday();
  const latest = digests[0] ?? null;
  const totalItems = digests.reduce((total, digest) => total + digest.items.length, 0);
  const issueCounts = Object.fromEntries(
    digests.map((digest) => [digest.date, digest.items.length]),
  );

  // URL 里显式写下的 date 决定视图；默认（无参数）打开今天，今天没刊发就回落到最近一期
  const explicitDate = filters.date;
  const explicitIssue = explicitDate ? issuesByDate.get(explicitDate) ?? null : null;
  const missingDate = explicitDate !== null && explicitIssue === null ? explicitDate : null;
  const fallbackToLatest = explicitDate === null && isFallbackEdition(dates, today);
  const anchorDate = missingDate
    ? null
    : explicitDate ?? defaultIssueDate(dates, today);
  const issue = anchorDate ? issuesByDate.get(anchorDate) ?? null : null;

  const searchMode = filters.q.length > 0 && missingDate === null;

  // 检索视图：服务端保留完整摘要用于全文打分，先按日期收窄再排序；来源选项来自来源筛选之前的命中
  const search = searchMode
    ? (() => {
        const indexItems: DigestSearchItem[] = digests.flatMap((digest) =>
          digest.items.map((item) => ({
            kind: "digest" as const,
            date: digest.date,
            n: item.n,
            title: item.title,
            summary: item.summary,
            sourceName: item.sourceName,
          })),
        );
        const scoped = explicitDate
          ? indexItems.filter((item) => item.date === explicitDate)
          : indexItems;
        const matches = rankSearchItems(scoped, filters.q);
        const sourceOptions = withSelectedSource(
          countSources(matches.map((match) => match.item)),
          filters.source,
        );
        const filtered = filters.source
          ? matches.filter((match) => match.item.sourceName === filters.source)
          : matches;
        const shown = filtered.slice(0, NEWS_MAX_RESULTS);
        return {
          groups: groupSearchResults(shown),
          totalMatches: filtered.length,
          shownCount: shown.length,
          sourceOptions,
        };
      })()
    : null;

  // 期刊视图：来源选项只列这一期实际出现的来源
  const issueSourceOptions =
    issue !== null
      ? withSelectedSource(countSources(issue.items), filters.source)
      : withSelectedSource([], filters.source);
  const visibleItems =
    issue !== null && filters.source
      ? issue.items.filter((item) => item.sourceName === filters.source)
      : issue?.items ?? [];

  const neighbours = anchorDate ? issueNeighbours(dates, anchorDate) : { older: null, newer: null };

  return (
    <main className="mx-auto max-w-screen-xl px-4 pb-24 pt-28">
      <NewsHeader
        locale={locale}
        issueCount={dates.length}
        itemCount={totalItems}
        latestDate={latest?.date ?? null}
      />

      {digests.length === 0 ? (
        <div className="border border-[#111111] py-16 text-center">
          <p className="font-serif text-lg italic text-[#737373]">{copy.emptyArchive}</p>
        </div>
      ) : (
        <>
          <NewsControls
            locale={locale}
            dates={dates}
            issueCounts={issueCounts}
            date={searchMode ? explicitDate : anchorDate}
            dateParam={explicitDate}
            missingDate={missingDate}
            searchMode={searchMode}
            source={filters.source}
            sourceOptions={searchMode && search ? search.sourceOptions : issueSourceOptions}
            q={filters.q}
            older={searchMode ? null : neighbours.older}
            newer={searchMode ? null : neighbours.newer}
          />

          {missingDate ? (
            <MissingDateState
              locale={locale}
              date={missingDate}
              latestDate={latest?.date ?? null}
              q={filters.q}
              source={filters.source}
            />
          ) : searchMode && search ? (
            <NewsSearchResults
              locale={locale}
              q={filters.q}
              groups={search.groups}
              totalMatches={search.totalMatches}
              shownCount={search.shownCount}
              date={explicitDate}
              source={filters.source}
            />
          ) : issue ? (
            <>
              {fallbackToLatest && (
                <div className="mb-8 border-y border-[#111111] bg-[#F5F5F5] px-4 py-2">
                  <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#525252]">
                    <span className="font-bold text-[#CC0000]">{copy.notPublishedBadge}</span>
                    <span className="mx-2" aria-hidden="true">
                      &middot;
                    </span>
                    {copy.fallbackNotice(issue.date)}
                  </p>
                </div>
              )}
              <NewsIssueList
                locale={locale}
                issue={issue}
                items={visibleItems}
                issueNo={issueNumber(dates, issue.date)}
                source={filters.source}
              />
            </>
          ) : (
            <div className="border border-[#111111] py-16 text-center">
              <p className="font-serif text-lg italic text-[#737373]">{copy.emptyArchive}</p>
            </div>
          )}
        </>
      )}
    </main>
  );
}
