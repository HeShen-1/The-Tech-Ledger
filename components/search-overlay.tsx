"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, CornerDownLeft, Search, X } from "lucide-react";
import { getChrome } from "@/lib/chrome";
import type { Locale } from "@/lib/i18n";
import { countSearchItems, groupSearchItems } from "@/lib/search-query";
import type { SearchResult } from "@/lib/search-query";
import {
  SEARCH_INDEX_PATH,
  SEARCH_INDEX_VERSION,
  type SearchIndexPayload,
} from "@/lib/search-types";

type IndexStatus = "idle" | "loading" | "ready" | "error";

const KEYCAP_CLASS =
  "inline-flex h-6 min-w-[24px] items-center justify-center border border-[#111111] bg-[#F9F9F7] px-1.5 font-mono text-[10px] font-bold uppercase leading-none text-[#111111] shadow-[2px_2px_0_0_#111111]";

/** 索引只在第一次打开搜索时取一次，同一页面会话内复用 */
let indexCache: SearchIndexPayload | null = null;
let indexRequest: Promise<SearchIndexPayload> | null = null;

function loadIndex(): Promise<SearchIndexPayload> {
  if (indexCache) return Promise.resolve(indexCache);
  if (!indexRequest) {
    // `?v=` 把索引格式版本写进 URL：旧的长缓存响应不会被新客户端误读。
    indexRequest = fetch(`${SEARCH_INDEX_PATH}?v=${SEARCH_INDEX_VERSION}`)
      .then(async (response) => {
        if (!response.ok) throw new Error(`search index: HTTP ${response.status}`);
        const payload = (await response.json()) as SearchIndexPayload;
        if (payload.version !== SEARCH_INDEX_VERSION) {
          throw new Error(
            `search index: expected version ${SEARCH_INDEX_VERSION}, got ${payload.version}`,
          );
        }
        indexCache = payload;
        return payload;
      })
      .finally(() => {
        indexRequest = null;
      });
  }
  return indexRequest;
}

export function SearchOverlay({ locale }: { locale: Locale }) {
  const copy = getChrome(locale).search;
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState<SearchIndexPayload | null>(null);
  const [status, setStatus] = useState<IndexStatus>("idle");
  const [activeIndex, setActiveIndex] = useState(0);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const ensureIndex = useCallback(() => {
    if (indexCache) {
      setIndex(indexCache);
      setStatus("ready");
      return;
    }
    setStatus("loading");
    loadIndex()
      .then((payload) => {
        setIndex(payload);
        setStatus("ready");
      })
      .catch(() => setStatus("error"));
  }, []);

  const openSearch = useCallback(() => {
    setOpen(true);
    setQuery("");
    setActiveIndex(0);
    ensureIndex();
  }, [ensureIndex]);

  const closeSearch = useCallback(() => {
    setOpen(false);
    // 关闭后把焦点还给触发按钮
    window.requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);

  // 任意页面：Ctrl/⌘ + K 打开或关闭
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      if (open) closeSearch();
      else openSearch();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, closeSearch, openSearch]);

  // 打开时锁滚动并聚焦输入框
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      document.body.style.overflow = previousOverflow;
      window.cancelAnimationFrame(frame);
    };
  }, [open]);

  // 两类结果各自打分、各自封顶；扁平列表用于键盘上下移动。
  const groups = useMemo(
    () => (status === "ready" && index ? groupSearchItems(index.items, query, locale) : []),
    [status, index, query, locale],
  );
  const flatResults = useMemo((): SearchResult[] => {
    const all: SearchResult[] = [];
    for (const group of groups) all.push(...group.results);
    return all;
  }, [groups]);
  const counts = useMemo(
    () => countSearchItems(index?.items ?? []),
    [index],
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // 键盘移动时把选中项滚进可视区
  useEffect(() => {
    if (!open) return;
    const node = listRef.current?.querySelector<HTMLElement>(
      `[data-result-index="${activeIndex}"]`,
    );
    node?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  const navigateTo = useCallback(
    (href: string) => {
      closeSearch();
      // 同一页内的锚点（模型发布结果）只改 hash，让浏览器自己滚到卡片；
      // 若当前有 ?lab= 筛选可能把目标藏掉，先清除 lab 参数并触发 popstate 再滚动。
      // 跨页跳转交给 router，Next 会在导航后解析 hash。
      const [path, hash] = href.split("#");
      if (hash && path === window.location.pathname) {
        if (new URLSearchParams(window.location.search).has("lab")) {
          window.history.pushState(null, "", `${path}#${hash}`);
          window.dispatchEvent(new PopStateEvent("popstate"));
          window.requestAnimationFrame(() => {
            document.getElementById(hash)?.scrollIntoView();
          });
          return;
        }
        window.location.hash = hash;
        return;
      }
      router.push(href);
    },
    [closeSearch, router],
  );

  function onPanelKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeSearch();
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (flatResults.length === 0) return;
      event.preventDefault();
      setActiveIndex((current) => {
        const delta = event.key === "ArrowDown" ? 1 : -1;
        return (current + delta + flatResults.length) % flatResults.length;
      });
      return;
    }

    if (event.key === "Enter" && document.activeElement === inputRef.current) {
      const target = flatResults[activeIndex];
      if (!target) return;
      event.preventDefault();
      navigateTo(target.href);
      return;
    }

    // 焦点陷阱：Tab 只在面板内循环
    if (event.key === "Tab") {
      const focusable = panelRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled])',
      );
      if (!focusable || focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      }
    }
  }

  const showEmptyHint = status === "ready" && query.trim().length === 0;
  const showNoResults = status === "ready" && query.trim().length > 0 && flatResults.length === 0;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={openSearch}
        aria-label={copy.triggerAria}
        aria-keyshortcuts="Control+K Meta+K"
        title={copy.triggerTitle}
        className="flex min-h-[44px] min-w-[44px] items-center justify-center border border-[#111111] text-[#111111] transition-colors duration-200 hover:bg-[#F5F5F5] hover:text-[#CC0000] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
      >
        <Search className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
      </button>

      {mounted &&
        open &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] flex items-stretch justify-center bg-[#111111]/60 sm:items-start sm:p-6"
            onClick={closeSearch}
            role="presentation"
          >
            <div
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-label={copy.panelLabel}
              onClick={(event) => event.stopPropagation()}
              onKeyDown={onPanelKeyDown}
              className="flex h-full w-full flex-col border-2 border-[#111111] bg-[#F9F9F7] sm:mt-[8vh] sm:h-auto sm:max-h-[78vh] sm:w-[min(760px,92vw)] sm:shadow-[8px_8px_0_0_#111111]"
            >
              {/* 面板头 */}
              <div className="flex items-center justify-between border-b-2 border-[#111111] px-4 py-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
                  {copy.eyebrow}
                </span>
                <div className="flex items-center gap-2">
                  <kbd className={`hidden sm:inline-flex ${KEYCAP_CLASS}`}>
                    ESC
                  </kbd>
                  <button
                    type="button"
                    onClick={closeSearch}
                    aria-label={copy.closeAria}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center text-[#111111] transition-colors duration-200 hover:text-[#CC0000] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                  >
                    <X className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* 输入 */}
              <div className="flex items-center gap-3 border-b-2 border-[#111111] px-4">
                <Search className="h-4 w-4 flex-shrink-0 text-[#737373]" aria-hidden="true" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={copy.placeholder}
                  role="combobox"
                  aria-expanded={flatResults.length > 0}
                  aria-controls="search-results"
                  aria-autocomplete="list"
                  aria-activedescendant={
                    flatResults.length > 0 ? `search-result-${activeIndex}` : undefined
                  }
                  autoComplete="off"
                  spellCheck={false}
                  className="min-h-[52px] w-full border-0 bg-transparent font-body text-base text-[#111111] placeholder:text-[#A3A3A3] focus:outline-none"
                />
              </div>

              {/* 结果区 */}
              <div className="min-h-0 flex-1 overflow-y-auto">
                {status === "loading" && (
                  <p className="px-4 py-10 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-[#737373]">
                    {copy.loading}
                  </p>
                )}

                {status === "error" && (
                  <div className="px-4 py-10 text-center">
                    <p className="font-body text-sm text-[#525252]">
                      {copy.error}
                    </p>
                    <button
                      type="button"
                      onClick={ensureIndex}
                      className="mt-4 inline-flex min-h-[44px] items-center border border-[#111111] px-5 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[#111111] transition-colors duration-200 hover:bg-[#111111] hover:text-[#F9F9F7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                    >
                      {copy.retry}
                    </button>
                  </div>
                )}

                {showEmptyHint && (
                  <div className="px-4 py-8">
                    <p className="text-center font-mono text-[10px] uppercase tracking-[0.2em] text-[#737373]">
                      {copy.indexed(counts.digests, counts.releases)}
                    </p>
                    <p className="mt-2 text-center font-body text-sm text-[#525252]">
                      {copy.emptyHint}
                    </p>
                    <div className="mt-5 flex flex-wrap justify-center gap-2">
                      {copy.suggestions.map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => setQuery(suggestion)}
                          className="min-h-[44px] border border-[#E5E5E0] px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-[#525252] transition-colors duration-200 hover:border-[#111111] hover:text-[#111111] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {showNoResults && (
                  <p className="px-4 py-10 text-center font-body text-sm text-[#525252]">
                    {copy.noResults(query)}
                  </p>
                )}

                {status === "ready" && flatResults.length > 0 && (
                  <div
                    id="search-results"
                    ref={listRef}
                    role="listbox"
                    aria-label={copy.panelLabel}
                  >
                    {groups.map((group) => (
                      <div key={group.kind} role="presentation">
                        <p
                          id={`search-group-${group.kind}`}
                          role="presentation"
                          className="border-b border-[#E5E5E0] bg-[#F5F5F5] px-4 py-2 font-mono text-[9px] font-bold uppercase tracking-[0.25em] text-[#737373]"
                        >
                          {copy.groups[group.kind]} &middot; {group.results.length}
                        </p>
                        <ul role="group" aria-labelledby={`search-group-${group.kind}`}>
                          {group.kind === "digest"
                            ? group.results.map((result) => {
                                const index = flatResults.indexOf(result);
                                const active = index === activeIndex;
                                return (
                                  <li key={result.href} role="presentation">
                                    <a
                                      id={`search-result-${index}`}
                                      role="option"
                                      aria-selected={active}
                                      data-result-index={index}
                                      href={result.href}
                                      onClick={(event) => {
                                        event.preventDefault();
                                        navigateTo(result.href);
                                      }}
                                      onMouseEnter={() => setActiveIndex(index)}
                                      className={`flex items-start gap-3 border-b border-[#E5E5E0] px-4 py-3 transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#111111] ${
                                        active
                                          ? "bg-[#111111] text-[#F9F9F7]"
                                          : "text-[#111111] hover:bg-[#F5F5F5]"
                                      }`}
                                    >
                                      <span
                                        className={`mt-0.5 flex-shrink-0 font-mono text-[9px] uppercase tracking-[0.12em] ${
                                          active ? "text-[#E5E5E0]" : "text-[#CC0000]"
                                        }`}
                                      >
                                        {result.item.date}
                                      </span>
                                      <span className="min-w-0">
                                        <span className="block font-serif text-sm font-black leading-snug">
                                          {result.item.title}
                                        </span>
                                        <span
                                          className={`mt-1 block font-body text-xs leading-relaxed line-clamp-1 ${
                                            active ? "text-[#A3A3A3]" : "text-[#737373]"
                                          }`}
                                        >
                                          {result.item.summary}
                                        </span>
                                        <span
                                          className={`mt-1 block font-mono text-[9px] uppercase tracking-[0.12em] ${
                                            active ? "text-[#A3A3A3]" : "text-[#737373]"
                                          }`}
                                        >
                                          {result.item.sourceName}
                                        </span>
                                      </span>
                                    </a>
                                  </li>
                                );
                              })
                            : group.results.map((result) => {
                                const index = flatResults.indexOf(result);
                                const active = index === activeIndex;
                                return (
                                  <li key={result.href} role="presentation">
                                    <a
                                      id={`search-result-${index}`}
                                      role="option"
                                      aria-selected={active}
                                      data-result-index={index}
                                      href={result.href}
                                      onClick={(event) => {
                                        event.preventDefault();
                                        navigateTo(result.href);
                                      }}
                                      onMouseEnter={() => setActiveIndex(index)}
                                      className={`flex items-start gap-3 border-b border-[#E5E5E0] px-4 py-3 transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#111111] ${
                                        active
                                          ? "bg-[#111111] text-[#F9F9F7]"
                                          : "text-[#111111] hover:bg-[#F5F5F5]"
                                      }`}
                                    >
                                      <span
                                        className={`mt-0.5 flex-shrink-0 font-mono text-[9px] uppercase tracking-[0.12em] ${
                                          active ? "text-[#E5E5E0]" : "text-[#CC0000]"
                                        }`}
                                      >
                                        {result.item.date}
                                      </span>
                                      <span className="min-w-0">
                                        <span className="block font-serif text-sm font-black leading-snug">
                                          {result.item.model}
                                        </span>
                                        <span
                                          className={`mt-1 block font-body text-xs leading-relaxed line-clamp-1 ${
                                            active ? "text-[#A3A3A3]" : "text-[#737373]"
                                          }`}
                                        >
                                          {result.item.summary[locale]}
                                        </span>
                                        <span
                                          className={`mt-1 block font-mono text-[9px] uppercase tracking-[0.12em] ${
                                            active ? "text-[#A3A3A3]" : "text-[#737373]"
                                          }`}
                                        >
                                          {result.item.lab}
                                        </span>
                                      </span>
                                    </a>
                                  </li>
                                );
                              })}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 面板脚 */}
              <div className="hidden items-center justify-between border-t border-[#111111] bg-[#F5F5F5] px-4 py-2.5 sm:flex">
                <div className="flex items-center gap-5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#525252]">
                  <span className="inline-flex items-center gap-2">
                    <span className="inline-flex items-center gap-1">
                      <kbd className={KEYCAP_CLASS} aria-hidden="true">
                        <ArrowUp className="h-3.5 w-3.5" strokeWidth={2} />
                      </kbd>
                      <kbd className={KEYCAP_CLASS} aria-hidden="true">
                        <ArrowDown className="h-3.5 w-3.5" strokeWidth={2} />
                      </kbd>
                    </span>
                    <span>{copy.footerHints.navigate}</span>
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <kbd className={KEYCAP_CLASS} aria-hidden="true">
                      <CornerDownLeft className="h-3.5 w-3.5" strokeWidth={2} />
                    </kbd>
                    <span>{copy.footerHints.open}</span>
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <kbd className={KEYCAP_CLASS} aria-hidden="true">
                      ESC
                    </kbd>
                    <span>{copy.footerHints.close}</span>
                  </span>
                </div>
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] tabular-nums text-[#737373]">
                  {status === "ready" && query.trim().length > 0
                    ? copy.itemCount(flatResults.length)
                    : index
                      ? copy.indexed(counts.digests, counts.releases)
                      : ""}
                </span>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
