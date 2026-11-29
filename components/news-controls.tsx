"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, Search, X } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { newsHref, type SourceOption } from "@/lib/news";
import { getPageCopy } from "@/lib/page-copy";

/**
 * /news 的管理栏：日期选择 + 上一期/下一期、来源筛选、关键词检索、回到今天。
 * URL 是唯一状态源——每个控件只负责把新的 date / source / q 写进 URL，
 * 页面（服务端）再按 URL 渲染，所以每个视图都能直接分享。
 */

const SEARCH_DEBOUNCE_MS = 300;

/**
 * 日期与来源两个下拉共用一套皮肤：同样的高度、边框、内边距、悬停底色，
 * 并统一用自绘的 ChevronDown 替换各浏览器默认箭头，避免两个下拉长得不一样。
 */
const SELECT_CLASS =
  "min-h-[44px] w-full min-w-0 appearance-none rounded-none border border-[#111111] bg-[#F9F9F7] py-2 pl-3 pr-10 font-mono text-[11px] text-[#111111] transition-colors duration-200 hover:bg-[#F5F5F5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#111111]";

const SELECT_CHEVRON_CLASS =
  "pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#111111]";

const ARROW_BUTTON_CLASS =
  "flex min-h-[44px] min-w-[44px] items-center justify-center border border-[#111111] bg-[#F9F9F7] text-[#111111] transition-colors duration-200 hover:bg-[#111111] hover:text-[#F9F9F7] disabled:cursor-not-allowed disabled:border-[#E5E5E0] disabled:bg-[#F9F9F7] disabled:text-[#A3A3A3] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#111111]";

interface NewsControlsProps {
  locale: Locale;
  /** 全部已刊发期数，新 → 旧 */
  dates: string[];
  /** 各期的条目数，用于日期下拉的量词 */
  issueCounts: Record<string, number>;
  /** 日期控件当前锚定的日期（无显式参数时为默认打开的期） */
  date: string | null;
  /** URL 里显式出现的 date 参数；无参数为 null */
  dateParam: string | null;
  /** URL 里出现但没有刊发的日期（无效日期或空档） */
  missingDate: string | null;
  /** 有关键词时进入检索结果视图 */
  searchMode: boolean;
  source: string | null;
  sourceOptions: SourceOption[];
  q: string;
  /** 上一期（更早）/ 下一期（更新） */
  older: string | null;
  newer: string | null;
}

export function NewsControls({
  locale,
  dates,
  issueCounts,
  date,
  dateParam,
  missingDate,
  searchMode,
  source,
  sourceOptions,
  q,
  older,
  newer,
}: NewsControlsProps) {
  const copy = getPageCopy(locale).news.controls;
  const router = useRouter();
  const [keyword, setKeyword] = useState(q);
  const composingRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  /** 最近一次由本组件写进 URL 的关键词，用来区分「自己推的」与「外部变化」 */
  const pushedQRef = useRef(q);
  /** 300ms 防抖触发时要用的最新筛选条件（不能依赖旧的渲染闭包） */
  const filtersRef = useRef({ date: dateParam, source });

  useEffect(() => {
    filtersRef.current = { date: dateParam, source };
  }, [dateParam, source]);

  // 浏览器前进/后退或点「清除」后，输入框跟随 URL
  useEffect(() => {
    if (q === pushedQRef.current) return;
    pushedQRef.current = q;
    setKeyword(q);
  }, [q]);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const navigate = useCallback(
    (next: { date?: string | null; source?: string | null; q: string }) => {
      clearTimer();
      pushedQRef.current = next.q.trim();
      router.push(newsHref(next, locale), { scroll: false });
    },
    [clearTimer, locale, router],
  );

  const scheduleSearch = useCallback(
    (nextQ: string) => {
      clearTimer();
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        const current = filtersRef.current;
        pushedQRef.current = nextQ;
        router.push(
          newsHref({ date: current.date, source: current.source, q: nextQ }, locale),
          { scroll: false },
        );
      }, SEARCH_DEBOUNCE_MS);
    },
    [clearTimer, locale, router],
  );

  // 停止输入 300ms 即检索；中文输入法组合期间不打断
  useEffect(() => {
    if (composingRef.current) return;
    const next = keyword.trim();
    if (next === q) return;
    scheduleSearch(next);
    return clearTimer;
  }, [keyword, q, scheduleSearch, clearTimer]);

  function onSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    navigate({ date: dateParam, source, q: keyword.trim() });
  }

  function onDateChange(value: string) {
    navigate({ date: value || null, source, q: keyword.trim() });
  }

  function onSourceChange(value: string) {
    navigate({ date: dateParam, source: value || null, q: keyword.trim() });
  }

  function clearKeyword() {
    setKeyword("");
    navigate({ date: dateParam, source, q: "" });
  }

  const dateValue = missingDate ?? (searchMode ? dateParam ?? "" : date ?? "");
  const sourceCount = sourceOptions.reduce((total, option) => total + option.count, 0);
  const setLabel = (count: number) => copy.itemCountSuffix(count);

  return (
    <section aria-label={copy.aria} className="mb-10 border border-[#111111]">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-[#111111] px-4 py-2">
        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
          {copy.eyebrow}
        </span>
        <span className="font-mono text-[9px] uppercase tracking-[0.15em] text-[#737373]">
          {copy.issuesOnFile(dates.length)}
          {searchMode ? copy.searchView : ""}
        </span>
      </div>

      <div className="grid gap-px bg-[#E5E5E0] sm:grid-cols-2 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.95fr)_minmax(0,1.3fr)_auto]">
        {/* 日期 */}
        <div className="bg-[#F9F9F7] px-4 py-3">
          <label
            htmlFor="news-date"
            className="font-mono text-[9px] font-bold uppercase tracking-[0.25em] text-[#737373]"
          >
            {copy.dateLabel}
          </label>
          <div className="mt-1 flex items-stretch gap-1">
            <button
              type="button"
              onClick={() => older && navigate({ date: older, source, q: keyword.trim() })}
              disabled={searchMode || older === null}
              aria-label={copy.previousAria}
              className={ARROW_BUTTON_CLASS}
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </button>
            <div className="relative min-w-0 flex-1">
              <select
                id="news-date"
                value={dateValue}
                onChange={(event) => onDateChange(event.target.value)}
                className={SELECT_CLASS}
              >
                {searchMode && <option value="">{copy.allDates}</option>}
                {missingDate && !dates.includes(missingDate) && (
                  <option value={missingDate}>{copy.missingDateOption(missingDate)}</option>
                )}
                {dates.map((issueDate) => (
                  <option key={issueDate} value={issueDate}>
                    {issueDate}
                    {setLabel(issueCounts[issueDate] ?? 0)}
                  </option>
                ))}
              </select>
              <ChevronDown className={SELECT_CHEVRON_CLASS} strokeWidth={1.5} aria-hidden="true" />
            </div>
            <button
              type="button"
              onClick={() => newer && navigate({ date: newer, source, q: keyword.trim() })}
              disabled={searchMode || newer === null}
              aria-label={copy.nextAria}
              className={ARROW_BUTTON_CLASS}
            >
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 来源 */}
        <div className="bg-[#F9F9F7] px-4 py-3">
          <label
            htmlFor="news-source"
            className="font-mono text-[9px] font-bold uppercase tracking-[0.25em] text-[#737373]"
          >
            {copy.sourceLabel}
          </label>
          <div className="relative mt-1">
            <select
              id="news-source"
              value={source ?? ""}
              onChange={(event) => onSourceChange(event.target.value)}
              className={SELECT_CLASS}
            >
              <option value="">{copy.allSources}{setLabel(sourceCount)}</option>
              {sourceOptions.map((option) => (
                <option key={option.name} value={option.name}>
                  {option.name}
                  {setLabel(option.count)}
                </option>
              ))}
            </select>
            <ChevronDown className={SELECT_CHEVRON_CLASS} strokeWidth={1.5} aria-hidden="true" />
          </div>
        </div>

        {/* 关键词 */}
        <form role="search" onSubmit={onSearchSubmit} className="bg-[#F9F9F7] px-4 py-3">
          <label
            htmlFor="news-q"
            className="font-mono text-[9px] font-bold uppercase tracking-[0.25em] text-[#737373]"
          >
            {copy.keywordLabel}
          </label>
          <div className="mt-1 flex">
            <span className="flex min-h-[44px] min-w-[44px] items-center justify-center border border-r-0 border-[#111111] bg-[#F5F5F5] text-[#737373]">
              <Search className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </span>
            <input
              id="news-q"
              type="text"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              onCompositionStart={() => {
                composingRef.current = true;
              }}
              onCompositionEnd={(event) => {
                composingRef.current = false;
                const next = event.currentTarget.value.trim();
                if (next !== q) scheduleSearch(next);
              }}
              placeholder={copy.placeholder}
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
              className="min-h-[44px] w-full min-w-0 rounded-none border border-[#111111] bg-[#F9F9F7] px-2 font-body text-sm text-[#111111] placeholder:text-[#A3A3A3] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#111111]"
            />
            {keyword.length > 0 && (
              <button
                type="button"
                onClick={clearKeyword}
                aria-label={copy.clearAria}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center border border-l-0 border-[#111111] bg-[#F9F9F7] text-[#111111] transition-colors duration-200 hover:bg-[#111111] hover:text-[#F9F9F7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#111111]"
              >
                <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </button>
            )}
          </div>
          <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.12em] text-[#737373]">
            {searchMode && dateParam ? copy.scopeDate(dateParam) : copy.scopeAll}
          </p>
        </form>

        {/* 回到今天 */}
        <div className="flex items-center bg-[#F9F9F7] px-4 py-3">
          <Link
            href={newsHref({}, locale)}
            className="inline-flex min-h-[44px] items-center justify-center border border-[#111111] bg-[#111111] px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-[#F9F9F7] transition-colors duration-200 hover:bg-[#F9F9F7] hover:text-[#111111] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
          >
            {copy.backToday}
          </Link>
        </div>
      </div>
    </section>
  );
}
