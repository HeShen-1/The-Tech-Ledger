"use client";

import { ArrowUpRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LabIcon } from "@/components/lab-icons";
import type { Locale } from "@/lib/i18n";
import type { ReleasesTimelineCopy } from "@/lib/page-copy";
import {
  countReleasesByLab,
  filterReleasesByLab,
  getLab,
  getLabLabel,
  groupReleasesByYear,
  isLabId,
  releaseYear,
  type LabDefinition,
  type LabId,
  type ReleaseEntry,
  type ReleaseYearGroup,
} from "@/lib/releases/schema";

/**
 * The Releases timeline. The full dataset is rendered by the server and shipped in
 * the static HTML; this component narrows what is visible (by lab and year) inside
 * a desktop one-screen broadsheet reading pane with scroll-driven edge fade and
 * reveal motion, falling back to natural scroll on mobile.
 *
 * The lab lives in `?lab=<id>` and is read/written through the History API rather
 * than the Next router: the route is static, so a query change must not trigger a
 * server round-trip. Popstate and hashchange keep Back/Forward and ⌘K `#slug`
 * deep-links working across years.
 */

const RAIL_DRIFT_PX_PER_SEC = 24;

type YearSelection = number | "all";

function visibleLabel(count: number, copy: ReleasesTimelineCopy): string {
  return `${count} ${count === 1 ? copy.entriesSingular : copy.entriesPlural}`;
}

function announcementHost(value: string): string {
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

const MONTH_SHORT_EN = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
] as const;

function formatMonthStamp(date: string, locale: Locale): string {
  const month = Number(date.slice(5, 7));
  if (!Number.isInteger(month) || month < 1 || month > 12) return "";
  return locale === "zh" ? `${month}月` : MONTH_SHORT_EN[month - 1];
}

/**
 * OMP-inspired scrolling lab icon rail:
 * - Official multi-color brand SVGs from `public/lab-icons/`
 * - Edge fade into the newsprint paper; monochrome near edges, blooming
 *   smoothly into full brand color toward the center focal zone (and instant
 *   full color on hover, focus, or active selection)
 * - Gentle integer-pixel drift that pauses on hover, focus, active filter, or
 *   `prefers-reduced-motion`, with manual scroll & arrow step buttons
 */
function LabIconRail({
  labCounts,
  activeLab,
  locale,
  copy,
  onSelect,
}: {
  labCounts: readonly { lab: LabDefinition; count: number }[];
  activeLab: LabId | null;
  locale: Locale;
  copy: ReleasesTimelineCopy;
  onSelect: (next: LabId | null) => void;
}) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(false);

  const updateFocalColors = useCallback(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track) return;

    const vpRect = viewport.getBoundingClientRect();
    const centerX = vpRect.left + vpRect.width / 2;
    const halfSpan = Math.max(vpRect.width * 0.42, 120);

    const nodes = track.querySelectorAll<HTMLElement>("[data-lab-chip]");
    for (const node of nodes) {
      const rect = node.getBoundingClientRect();
      const itemCenter = rect.left + rect.width / 2;
      const dist = Math.abs(itemCenter - centerX);
      const raw = Math.max(0, 1 - dist / halfSpan);
      const focus = raw * raw * (3 - 2 * raw);
      node.style.setProperty("--lab-focus", focus.toFixed(3));
    }
  }, []);

  useEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track || labCounts.length === 0) return;

    updateFocalColors();
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const onScroll = () => updateFocalColors();
    const onResize = () => updateFocalColors();
    viewport.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();
    let carry = 0;

    const tick = (now: number) => {
      const dt = Math.min(now - lastTime, 100);
      lastTime = now;

      if (
        !pausedRef.current &&
        activeLab === null &&
        !document.hidden &&
        !motionQuery.matches
      ) {
        carry += (dt / 1000) * RAIL_DRIFT_PX_PER_SEC;
        const step = Math.floor(carry);
        if (step >= 1) {
          carry -= step;
          const halfWidth = Math.floor(track.scrollWidth / 2);
          if (halfWidth > 0) {
            let next = viewport.scrollLeft + step;
            if (next >= halfWidth) next -= halfWidth;
            viewport.scrollLeft = next;
          }
          updateFocalColors();
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      viewport.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [activeLab, labCounts.length, updateFocalColors]);

  const stepScroll = (direction: -1 | 1) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    viewport.scrollBy({
      left: direction * Math.max(240, Math.floor(viewport.clientWidth * 0.55)),
      behavior: reduced ? "auto" : "smooth",
    });
  };

  const renderStrip = (duplicate: boolean) => (
    <div
      className={`flex shrink-0 items-center gap-2 px-2 ${duplicate ? "motion-reduce:hidden" : ""}`}
      aria-hidden={duplicate ? "true" : undefined}
    >
      {labCounts.map(({ lab: item, count }) => {
        const isActive = activeLab === item.id;
        const displayName = getLabLabel(item, locale, item.name);
        return (
          <button
            key={`${duplicate ? "dup-" : ""}${item.id}`}
            type="button"
            data-lab-chip=""
            tabIndex={duplicate ? -1 : undefined}
            aria-hidden={duplicate || undefined}
            aria-pressed={isActive}
            aria-label={`${displayName} (${count})`}
            title={`${displayName} · ${count}`}
            onClick={() => onSelect(isActive ? null : item.id)}
            className={`group/lab relative flex h-[54px] w-[72px] shrink-0 flex-col items-center justify-center border transition-[border-color,background-color,box-shadow] duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#111111] ${
              isActive
                ? "border-[#111111] bg-[#F5F5F5] shadow-[3px_3px_0_0_#111111]"
                : "border-transparent bg-transparent hover:border-[#111111] hover:bg-[#F5F5F5]"
            }`}
          >
            <span
              className={`flex items-center justify-center transition-[filter,opacity,transform] duration-200 group-hover/lab:scale-110 group-hover/lab:!opacity-100 group-hover/lab:![filter:grayscale(0)] group-focus-visible/lab:!opacity-100 group-focus-visible/lab:![filter:grayscale(0)] ${
                isActive ? "scale-105 !opacity-100 ![filter:grayscale(0)]" : ""
              }`}
              style={
                isActive
                  ? undefined
                  : {
                      filter: "grayscale(calc(1 - var(--lab-focus, 0.3)))",
                      opacity: "calc(0.45 + 0.55 * var(--lab-focus, 0.3))",
                    }
              }
            >
              <LabIcon lab={item.id} className="h-6 w-6" />
            </span>
            <span className="mt-1 max-w-[66px] truncate font-mono text-[8px] font-bold uppercase tracking-[0.04em] text-[#525252] transition-colors duration-150 group-hover/lab:text-[#111111]">
              {displayName}
            </span>
            {isActive && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#CC0000]"
              />
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      className="border border-[#111111] bg-[#F9F9F7]"
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
      }}
      onFocus={() => {
        pausedRef.current = true;
      }}
      onBlur={() => {
        pausedRef.current = false;
      }}
    >
      <div className="flex items-stretch">
        <button
          type="button"
          onClick={() => onSelect(null)}
          aria-pressed={activeLab === null}
          className={`flex min-h-[54px] shrink-0 items-center justify-center border-r border-[#111111] px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#111111] ${
            activeLab === null
              ? "bg-[#111111] text-[#F9F9F7]"
              : "bg-transparent text-[#525252] hover:bg-[#F5F5F5] hover:text-[#111111]"
          }`}
        >
          {copy.allLabs}
        </button>

        <button
          type="button"
          onClick={() => stepScroll(-1)}
          aria-label="Scroll labs left"
          className="hidden min-h-[44px] min-w-[36px] shrink-0 items-center justify-center border-r border-[#E5E5E0] text-[#525252] transition-colors duration-150 hover:bg-[#F5F5F5] hover:text-[#111111] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#111111] sm:inline-flex"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <div
          ref={viewportRef}
          role="group"
          aria-label={copy.filterAria}
          className="min-w-0 flex-1 overflow-x-auto py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{
            maskImage:
              "linear-gradient(to right, transparent 0%, black 7%, black 93%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to right, transparent 0%, black 7%, black 93%, transparent 100%)",
          }}
        >
          <div ref={trackRef} className="flex w-max items-center">
            {renderStrip(false)}
            {renderStrip(true)}
          </div>
        </div>

        <button
          type="button"
          onClick={() => stepScroll(1)}
          aria-label="Scroll labs right"
          className="hidden min-h-[44px] min-w-[36px] shrink-0 items-center justify-center border-l border-[#E5E5E0] text-[#525252] transition-colors duration-150 hover:bg-[#F5F5F5] hover:text-[#111111] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#111111] sm:inline-flex"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function ReleaseRow({
  entry,
  locale,
  copy,
  isNewMonth,
  isLastOverall,
}: {
  entry: ReleaseEntry;
  locale: Locale;
  copy: ReleasesTimelineCopy;
  isNewMonth: boolean;
  isLastOverall: boolean;
}) {
  const lab = getLab(entry.lab);
  const labName = getLabLabel(lab, locale, entry.lab);
  const host = announcementHost(entry.officialUrl);
  const monthStamp = isNewMonth ? formatMonthStamp(entry.date, locale) : "";

  return (
    <article
      id={entry.slug}
      data-release-row=""
      style={{
        opacity: "var(--row-vis, 1)",
        transform: "translateY(var(--row-ty, 0px))",
      }}
      className="group relative grid scroll-mt-16 grid-cols-[1.75rem_minmax(0,1fr)] transition-[opacity,transform] duration-200 ease-out will-change-[opacity,transform] motion-reduce:!transform-none motion-reduce:!opacity-100 sm:grid-cols-[9.75rem_2rem_minmax(0,1fr)]"
    >
      {/* Desktop date & lab column (left of spine, pulled into outer margin on wide screens) */}
      <div
        className={`hidden pr-4 text-right font-mono text-[10px] uppercase tracking-[0.12em] text-[#737373] sm:block ${
          monthStamp ? "pt-[0.95rem]" : "pt-[2.35rem]"
        }`}
      >
        {monthStamp && (
          <span className="mb-1.5 inline-block border border-[#111111] bg-[#F5F5F5] px-1.5 py-0.5 text-[9px] font-bold leading-none tracking-[0.18em] text-[#111111]">
            {monthStamp}
          </span>
        )}
        <time
          dateTime={entry.date}
          className="block font-bold tabular-nums text-[#111111] transition-colors duration-150 group-hover:text-[#CC0000] group-target:text-[#CC0000]"
        >
          {entry.date}
        </time>
        <span className="mt-1 inline-flex items-center justify-end gap-1.5 text-[#737373]">
          <span className="inline-flex opacity-70 grayscale transition-[filter,opacity] duration-150 group-hover:opacity-100 group-hover:grayscale-0 group-target:opacity-100 group-target:grayscale-0">
            <LabIcon lab={entry.lab} className="h-3.5 w-3.5" />
          </span>
          <span className="truncate">{labName}</span>
        </span>
      </div>

      {/* Vertical spine & geometric diamond node */}
      <div className="relative flex flex-col items-center" aria-hidden="true">
        <span className="h-[2.35rem] w-[2px] bg-[#111111]/25 transition-colors duration-150 group-hover:bg-[#111111]" />

        <span className="relative z-10 flex h-3 w-3 shrink-0 items-center justify-center">
          <span className="h-2.5 w-2.5 border-2 border-[#111111] bg-[#F9F9F7] transition-[transform,background-color,border-color] duration-200 group-hover:rotate-45 group-hover:border-[#CC0000] group-hover:bg-[#CC0000] group-target:rotate-45 group-target:border-[#CC0000] group-target:bg-[#CC0000]" />
          <span className="pointer-events-none absolute left-full top-1/2 h-px w-3.5 -translate-y-1/2 bg-[#111111]/35 transition-colors duration-150 group-hover:bg-[#CC0000] group-target:bg-[#CC0000] sm:w-4" />
        </span>

        {isLastOverall ? (
          <span className="flex flex-col items-center">
            <span className="h-5 w-[2px] bg-[#111111]/35" />
            <span className="h-[2px] w-3 bg-[#111111]" />
          </span>
        ) : (
          <span className="w-[2px] flex-1 bg-[#111111]/25 transition-colors duration-150 group-hover:bg-[#111111]" />
        )}
      </div>

      {/* Release card content (centered in page column on wide viewports) */}
      <div
        className={`min-w-0 pb-6 pl-3 pt-4 sm:pl-4 ${
          isLastOverall ? "" : "border-b border-[#E5E5E0]"
        }`}
      >
        <div className="border border-transparent px-3 py-2 transition-[background-color,border-color,box-shadow] duration-150 group-hover:border-[#111111] group-hover:bg-[#F5F5F5] group-hover:shadow-[4px_4px_0_0_#111111] group-target:border-[#CC0000] group-target:bg-[#F5F5F5] group-target:shadow-[4px_4px_0_0_#CC0000]">
          {/* Mobile date & lab header */}
          <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#737373] sm:hidden">
            {monthStamp && (
              <span className="border border-[#111111] bg-[#F5F5F5] px-1 py-0.5 text-[9px] font-bold text-[#111111]">
                {monthStamp}
              </span>
            )}
            <time dateTime={entry.date} className="font-bold tabular-nums text-[#111111]">
              {entry.date}
            </time>
            <span aria-hidden="true">&middot;</span>
            <span className="inline-flex items-center gap-1">
              <LabIcon lab={entry.lab} className="h-3.5 w-3.5" />
              <span>{labName}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1.5">
            <h3 className="font-serif text-lg font-black leading-tight text-[#111111] sm:text-xl">
              <a
                href={entry.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1 underline-offset-4 transition-colors duration-150 hover:text-[#CC0000] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
              >
                {entry.model}
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              </a>
            </h3>
            <span className="border border-[#E5E5E0] bg-[#F9F9F7] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-[#525252]">
              {copy.typeLabels[entry.type]}
            </span>
            <span
              className={
                entry.openWeights
                  ? "border border-[#111111] bg-[#111111] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-[#F9F9F7]"
                  : "border border-[#E5E5E0] bg-[#F9F9F7] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-[#737373]"
              }
            >
              {entry.openWeights ? copy.openWeights : copy.closedWeights}
            </span>
            {entry.parameters !== undefined && (
              <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#525252]">
                {copy.parametersLabel} {entry.parameters}
              </span>
            )}
          </div>

          <p className="mt-1.5 font-body text-sm leading-relaxed text-[#333333]">
            {entry.note[locale]}
          </p>

          <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.12em] text-[#737373]">
            {copy.officialLabel} &middot; {host}
          </p>
        </div>
      </div>
    </article>
  );
}

export default function ReleasesTimeline({
  groups,
  locale,
  copy,
}: {
  groups: readonly ReleaseYearGroup[];
  locale: Locale;
  copy: ReleasesTimelineCopy;
}) {
  const defaultYear: YearSelection = groups[0]?.year ?? "all";
  const [lab, setLab] = useState<LabId | null>(null);
  const [selectedYear, setSelectedYear] = useState<YearSelection>(defaultYear);
  const timelineWrapRef = useRef<HTMLDivElement | null>(null);
  const stickyDockRef = useRef<HTMLElement | null>(null);
  const progressRailRef = useRef<HTMLDivElement | null>(null);

  const entries = useMemo(() => groups.flatMap((group) => group.entries), [groups]);
  const labCounts = useMemo(() => countReleasesByLab(entries), [entries]);

  const labFilteredGroups = useMemo(
    () => groupReleasesByYear(filterReleasesByLab(entries, lab)),
    [entries, lab],
  );
  const availableYears = useMemo(
    () => labFilteredGroups.map((group) => group.year),
    [labFilteredGroups],
  );

  const effectiveYear: YearSelection =
    selectedYear === "all" || availableYears.includes(selectedYear)
      ? selectedYear
      : (availableYears[0] ?? "all");

  const visible = useMemo(
    () =>
      effectiveYear === "all"
        ? labFilteredGroups
        : labFilteredGroups.filter((group) => group.year === effectiveYear),
    [labFilteredGroups, effectiveYear],
  );

  const activeLab = lab === null ? null : (getLab(lab) ?? null);

  // Sync `?lab=` query param and `#slug` / `#year-YYYY` anchors (including ⌘K search jumps).
  useEffect(() => {
    const syncFromUrl = () => {
      const value = new URLSearchParams(window.location.search).get("lab");
      const nextLab = isLabId(value) ? value : null;
      const hash = window.location.hash.replace(/^#/, "");

      if (hash.startsWith("year-")) {
        const parsedYear = Number(hash.slice(5));
        if (Number.isInteger(parsedYear)) {
          setLab(nextLab);
          setSelectedYear(parsedYear);
          return;
        }
      }

      if (hash) {
        const matched = entries.find((entry) => entry.slug === hash);
        if (matched) {
          setLab(nextLab && nextLab === matched.lab ? nextLab : null);
          setSelectedYear(releaseYear(matched.date));
          window.requestAnimationFrame(() => {
            const target = document.getElementById(matched.slug);
            target?.scrollIntoView({ behavior: "smooth", block: "center" });
          });
          return;
        }
      }

      setLab(nextLab);
      if (nextLab !== null) {
        setSelectedYear("all");
      }
    };

    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    window.addEventListener("hashchange", syncFromUrl);
    return () => {
      window.removeEventListener("popstate", syncFromUrl);
      window.removeEventListener("hashchange", syncFromUrl);
    };
  }, [entries]);

  const scrollToTimelineTop = useCallback(() => {
    const wrap = timelineWrapRef.current;
    if (!wrap) return;
    const dockBottom = stickyDockRef.current?.getBoundingClientRect().bottom ?? 128;
    const wrapTop = wrap.getBoundingClientRect().top;
    if (wrapTop < dockBottom) {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const targetY = Math.max(0, window.scrollY + wrapTop - dockBottom - 16);
      window.scrollTo({ top: targetY, behavior: reduced ? "auto" : "smooth" });
    }
  }, []);

  const selectLab = useCallback(
    (next: LabId | null) => {
      if (next === lab) return;
      setLab(next);
      setSelectedYear(next === null ? defaultYear : "all");

      const url = new URL(window.location.href);
      if (next === null) url.searchParams.delete("lab");
      else url.searchParams.set("lab", next);
      window.history.pushState(null, "", `${url.pathname}${url.search}${url.hash}`);
    },
    [defaultYear, lab],
  );

  const selectYear = useCallback(
    (next: YearSelection) => {
      setSelectedYear(next);
      scrollToTimelineTop();
    },
    [scrollToTimelineTop],
  );

  // Single native window scroll: smooth scroll-driven card reveal/fade + live ink
  // spine progress. Pure CSS-variable updates via rAF = zero React re-renders.
  useEffect(() => {
    const wrap = timelineWrapRef.current;
    if (!wrap) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const rows = wrap.querySelectorAll<HTMLElement>("[data-release-row]");
      const rail = progressRailRef.current;

      if (motionQuery.matches) {
        for (const row of rows) {
          row.style.setProperty("--row-vis", "1");
          row.style.setProperty("--row-ty", "0px");
        }
        if (rail) rail.style.transform = "scaleY(1)";
        return;
      }

      const dockBottom = stickyDockRef.current?.getBoundingClientRect().bottom ?? 128;
      const vpBottom = window.innerHeight;
      const wrapRect = wrap.getBoundingClientRect();
      const totalSpan = Math.max(1, wrapRect.height - (vpBottom - dockBottom) * 0.45);
      const progress = Math.min(
        1,
        Math.max(0.04, (dockBottom + (vpBottom - dockBottom) * 0.22 - wrapRect.top) / totalSpan),
      );

      if (rail) {
        rail.style.transform = `scaleY(${progress.toFixed(3)})`;
      }

      const topFadeZone = 84;
      const bottomFadeZone = 110;
      for (const row of rows) {
        const rect = row.getBoundingClientRect();
        const rowCenter = rect.top + rect.height / 2;
        const distFromTop = rowCenter - dockBottom;
        const distFromBottom = vpBottom - rowCenter;

        let vis = 1;
        let ty = 0;
        if (distFromBottom < bottomFadeZone) {
          const ratio = Math.max(0, distFromBottom / bottomFadeZone);
          vis = 0.25 + 0.75 * ratio;
          ty = (1 - ratio) * 14;
        } else if (distFromTop < topFadeZone) {
          const ratio = Math.max(0, distFromTop / topFadeZone);
          vis = 0.3 + 0.7 * ratio;
          ty = -(1 - ratio) * 6;
        }
        row.style.setProperty("--row-vis", vis.toFixed(2));
        row.style.setProperty("--row-ty", `${ty.toFixed(1)}px`);
      }
    };

    const schedule = () => {
      if (rafId === 0) rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [effectiveYear, lab, visible.length]);

  return (
    <div>
      <section aria-labelledby="release-filter-heading" className="mb-6">
        <div className="mb-3 border-b border-[#111111] pb-2">
          <h2
            id="release-filter-heading"
            className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-[#737373]"
          >
            {copy.filterLabel}
          </h2>
        </div>

        <LabIconRail
          labCounts={labCounts}
          activeLab={lab}
          locale={locale}
          copy={copy}
          onSelect={selectLab}
        />
      </section>

      {/* Sticky docked year bar right below the top nav — single buttery page scroll */}
      <nav
        ref={stickyDockRef}
        aria-label={copy.jumpLabel}
        className="sticky top-[76px] z-30 mb-8 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-y border-[#111111] bg-[#F9F9F7] py-1 font-mono text-[11px] uppercase tracking-[0.12em]"
      >
        <div className="flex flex-wrap items-center gap-x-1 gap-y-1 pl-2.5 sm:pl-3">
          <span className="mr-3 text-[10px] font-bold text-[#737373]">{copy.jumpLabel}</span>
          {availableYears.length > 1 && (
            <button
              type="button"
              onClick={() => selectYear("all")}
              aria-pressed={effectiveYear === "all"}
              className={`inline-flex min-h-[44px] items-center border-b-2 px-2.5 font-bold transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#111111] ${
                effectiveYear === "all"
                  ? "border-[#CC0000] text-[#CC0000]"
                  : "border-transparent text-[#525252] hover:border-[#111111] hover:text-[#111111]"
              }`}
            >
              {copy.allYears}
            </button>
          )}
          {availableYears.map((year) => {
            const active = effectiveYear === year;
            return (
              <button
                key={year}
                type="button"
                onClick={() => selectYear(year)}
                aria-pressed={active}
                className={`inline-flex min-h-[44px] items-center border-b-2 px-2.5 font-bold tabular-nums transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#111111] ${
                  active
                    ? "border-[#CC0000] text-[#CC0000]"
                    : "border-transparent text-[#525252] hover:border-[#111111] hover:text-[#111111]"
                }`}
              >
                {year}
              </button>
            );
          })}
        </div>

        {lab !== null && activeLab !== null && (
          <div className="flex items-center gap-2 text-[10px] text-[#525252]">
            <span className="inline-flex items-center gap-1.5">
              <LabIcon lab={lab} className="h-3.5 w-3.5" />
              <strong className="font-bold text-[#111111]">{getLabLabel(activeLab, locale, activeLab.name)}</strong>
            </span>
            <button
              type="button"
              onClick={() => selectLab(null)}
              aria-label={copy.clearFilter}
              className="inline-flex min-h-[44px] items-center gap-1 border border-[#111111] px-2.5 py-1 text-[9px] font-bold text-[#111111] transition-colors duration-150 hover:bg-[#111111] hover:text-[#F9F9F7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
            >
              {copy.clearFilter}
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        )}
      </nav>

      {visible.length === 0 ? (
        <p className="border border-[#111111] px-4 py-10 text-center font-serif text-base italic text-[#737373]">
          {copy.noMatch}
        </p>
      ) : (
        /* Natural single-window scroll: pulls left by 10.75rem on >=1600px viewports
           so the date+lab column sits in the outer left margin while the spine aligns
           flush with the page edge and model cards center cleanly in `max-w-screen-xl`. */
        <div
          ref={timelineWrapRef}
          className="relative min-[1600px]:-ml-[10.75rem]"
        >
          <div className="relative">
            {/* Scroll-linked ink progress rail aligned dead-center on the spine */}
            <div
              ref={progressRailRef}
              aria-hidden="true"
              className="pointer-events-none absolute bottom-16 left-[13px] top-8 z-[1] w-[2px] origin-top bg-[#111111] motion-reduce:hidden sm:left-[calc(10.75rem-1px)]"
              style={{ transform: "scaleY(0.1)" }}
            />

            {visible.map((group, groupIndex) => {
              const isFirstGroup = groupIndex === 0;
              const isLastGroup = groupIndex === visible.length - 1;

              return (
                <section
                  key={group.year}
                  id={`year-${group.year}`}
                  aria-labelledby={`year-${group.year}-heading`}
                  className="scroll-mt-8"
                >
                  {/* Year milestone header plugged directly into the timeline spine */}
                  <div className="grid grid-cols-[1.75rem_minmax(0,1fr)] items-stretch sm:grid-cols-[9.75rem_2rem_minmax(0,1fr)]">
                    <div className="hidden items-end justify-end pb-3 pr-4 sm:flex">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-[#737373]">
                        {visibleLabel(group.entries.length, copy)}
                      </span>
                    </div>

                    <div className="relative flex flex-col items-center" aria-hidden="true">
                      <span
                        className={`w-[2px] flex-1 ${
                          isFirstGroup ? "bg-transparent" : "bg-[#111111]/25"
                        }`}
                      />
                      <span className="relative z-10 flex h-4 w-4 shrink-0 items-center justify-center border-2 border-[#111111] bg-[#111111]">
                        <span className="h-1.5 w-1.5 bg-[#CC0000]" />
                      </span>
                      <span className="h-3 w-[2px] bg-[#111111]/25" />
                    </div>

                    <div
                      className={`flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-[#111111] pb-2 pl-3 sm:pl-4 ${
                        isFirstGroup ? "pt-0" : "pt-8"
                      }`}
                    >
                      <h2
                        id={`year-${group.year}-heading`}
                        className="font-serif text-4xl font-black tracking-tight text-[#111111] sm:text-5xl"
                      >
                        {group.year}
                      </h2>
                      <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373] sm:hidden">
                        {visibleLabel(group.entries.length, copy)}
                      </span>
                    </div>
                  </div>

                  {/* Entries connected along the continuous vertical rail */}
                  <div>
                    {group.entries.map((entry, entryIndex) => {
                      const prevEntry = entryIndex > 0 ? group.entries[entryIndex - 1] : null;
                      const isNewMonth =
                        prevEntry === null ||
                        prevEntry.date.slice(0, 7) !== entry.date.slice(0, 7);
                      const isLastOverall =
                        isLastGroup && entryIndex === group.entries.length - 1;

                      return (
                        <ReleaseRow
                          key={entry.slug}
                          entry={entry}
                          locale={locale}
                          copy={copy}
                          isNewMonth={isNewMonth}
                          isLastOverall={isLastOverall}
                        />
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
