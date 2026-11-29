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
import { Search, X } from "lucide-react";
import {
  SEARCH_INDEX_PATH,
  type SearchIndexPayload,
  type SearchItem,
} from "@/lib/search-types";

/** 单次最多展示的结果数；索引本身约 280 KB，过滤与打分都是本地同步完成 */
const MAX_RESULTS = 20;

/** 输入框里的示例检索词（只是入口提示，不改索引） */
const SUGGESTIONS = ["模型", "芯片", "Agent", "开源"];

type IndexStatus = "idle" | "loading" | "ready" | "error";

interface SearchResult {
  item: SearchItem;
  href: string;
}

/** 索引只在第一次打开搜索时取一次，同一页面会话内复用 */
let indexCache: SearchIndexPayload | null = null;
let indexRequest: Promise<SearchIndexPayload> | null = null;

function loadIndex(): Promise<SearchIndexPayload> {
  if (indexCache) return Promise.resolve(indexCache);
  if (!indexRequest) {
    indexRequest = fetch(SEARCH_INDEX_PATH)
      .then(async (response) => {
        if (!response.ok) throw new Error(`search index: HTTP ${response.status}`);
        const payload = (await response.json()) as SearchIndexPayload;
        indexCache = payload;
        return payload;
      })
      .finally(() => {
        indexRequest = null;
      });
  }
  return indexRequest;
}

function resultHref(item: SearchItem): string {
  switch (item.kind) {
    case "digest":
      return `/digest/${item.date}/${item.n}`;
  }
}

/**
 * 一个词只要出现在标题、来源或摘要里就算命中；标题命中权重最高，
 * 全部词都命中才进结果。不做分词服务，中文按子串匹配。
 */
function scoreItem(item: SearchItem, tokens: string[]): number | null {
  const title = item.title.toLowerCase();
  const summary = item.summary.toLowerCase();
  const source = item.sourceName.toLowerCase();

  let total = 0;
  for (const token of tokens) {
    const titleAt = title.indexOf(token);
    if (titleAt >= 0) {
      total += 10 - Math.min(titleAt, 8);
      continue;
    }
    if (source.indexOf(token) >= 0) {
      total += 4;
      continue;
    }
    if (summary.indexOf(token) >= 0) {
      total += 2;
      continue;
    }
    return null;
  }
  return total;
}

function searchItems(items: SearchItem[], query: string): SearchResult[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];

  return items
    .map((item) => ({ item, score: scoreItem(item, tokens) }))
    .filter((hit): hit is { item: SearchItem; score: number } => hit.score !== null)
    .sort((a, b) => b.score - a.score || b.item.date.localeCompare(a.item.date))
    .slice(0, MAX_RESULTS)
    .map(({ item }) => ({ item, href: resultHref(item) }));
}

export function SearchOverlay() {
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
  const listRef = useRef<HTMLUListElement>(null);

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

  const results = useMemo(
    () => (status === "ready" && index ? searchItems(index.items, query) : []),
    [status, index, query],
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
      if (results.length === 0) return;
      event.preventDefault();
      setActiveIndex((current) => {
        const delta = event.key === "ArrowDown" ? 1 : -1;
        return (current + delta + results.length) % results.length;
      });
      return;
    }

    if (event.key === "Enter" && document.activeElement === inputRef.current) {
      const target = results[activeIndex];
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
  const showNoResults = status === "ready" && query.trim().length > 0 && results.length === 0;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={openSearch}
        aria-label="Search the archive"
        aria-keyshortcuts="Control+K Meta+K"
        title="Search the archive (Ctrl/⌘ K)"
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
              aria-label="Search the archive"
              onClick={(event) => event.stopPropagation()}
              onKeyDown={onPanelKeyDown}
              className="flex h-full w-full flex-col border-2 border-[#111111] bg-[#F9F9F7] sm:mt-[8vh] sm:h-auto sm:max-h-[78vh] sm:w-[min(760px,92vw)] sm:shadow-[8px_8px_0_0_#111111]"
            >
              {/* 面板头 */}
              <div className="flex items-center justify-between border-b-2 border-[#111111] px-4 py-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
                  Search
                </span>
                <div className="flex items-center gap-2">
                  <span className="hidden border border-[#E5E5E0] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-[#737373] sm:inline-block">
                    Esc
                  </span>
                  <button
                    type="button"
                    onClick={closeSearch}
                    aria-label="Close search"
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
                  placeholder="Search Digest Items — 标题、摘要或来源"
                  role="combobox"
                  aria-expanded={results.length > 0}
                  aria-controls="search-results"
                  aria-autocomplete="list"
                  aria-activedescendant={
                    results.length > 0 ? `search-result-${activeIndex}` : undefined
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
                    Loading index…
                  </p>
                )}

                {status === "error" && (
                  <div className="px-4 py-10 text-center">
                    <p className="font-body text-sm text-[#525252]">
                      Search index unavailable.
                    </p>
                    <button
                      type="button"
                      onClick={ensureIndex}
                      className="mt-4 inline-flex min-h-[44px] items-center border border-[#111111] px-5 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[#111111] transition-colors duration-200 hover:bg-[#111111] hover:text-[#F9F9F7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                    >
                      Try again
                    </button>
                  </div>
                )}

                {showEmptyHint && (
                  <div className="px-4 py-8">
                    <p className="text-center font-mono text-[10px] uppercase tracking-[0.2em] text-[#737373]">
                      {index?.items.length ?? 0} Digest Items indexed
                    </p>
                    <p className="mt-2 text-center font-body text-sm text-[#525252]">
                      输入关键词开始检索——标题、摘要与来源名都可匹配。
                    </p>
                    <div className="mt-5 flex flex-wrap justify-center gap-2">
                      {SUGGESTIONS.map((suggestion) => (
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
                    No Digest Items match &ldquo;{query}&rdquo;.
                  </p>
                )}

                {status === "ready" && results.length > 0 && (
                  <>
                    <p className="border-b border-[#E5E5E0] bg-[#F5F5F5] px-4 py-2 font-mono text-[9px] font-bold uppercase tracking-[0.25em] text-[#737373]">
                      Digest Items &middot; {results.length}
                    </p>
                    <ul id="search-results" ref={listRef} role="listbox" aria-label="Digest Items">
                      {results.map((result, index) => {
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
                      })}
                    </ul>
                  </>
                )}
              </div>

              {/* 面板脚 */}
              <div className="hidden items-center justify-between border-t border-[#E5E5E0] px-4 py-2 font-mono text-[9px] uppercase tracking-[0.15em] text-[#737373] sm:flex">
                <span>↑↓ navigate &middot; ↵ open &middot; esc close</span>
                <span>{index ? `${index.items.length} items` : ""}</span>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
