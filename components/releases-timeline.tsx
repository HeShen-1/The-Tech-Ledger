"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowUpRight, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";
import type { ReleasesTimelineCopy } from "@/lib/page-copy";
import {
  countReleasesByLab,
  filterReleasesByLab,
  getLab,
  groupReleasesByYear,
  isLabId,
  type LabId,
  type ReleaseEntry,
  type ReleaseYearGroup,
} from "@/lib/releases/schema";

/**
 * The Releases timeline. The full dataset is rendered by the server and shipped in
 * the static HTML; this component only narrows what is visible, so the page stays
 * statically rendered while the lab filter remains shareable.
 *
 * The lab lives in `?lab=<id>` and is read/written through the History API rather
 * than the Next router: the route is static, so a query change must not trigger a
 * server round-trip. Popstate keeps back/forward working.
 */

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
  const host = announcementHost(entry.officialUrl);
  const monthStamp = isNewMonth ? formatMonthStamp(entry.date, locale) : "";

  return (
    <article
      id={entry.slug}
      className="group relative grid scroll-mt-28 grid-cols-[1.75rem_minmax(0,1fr)] sm:grid-cols-[9.5rem_2rem_minmax(0,1fr)]"
    >
      {/* Desktop date & lab column (left of spine) */}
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
        <span className="mt-1 block text-[#737373]">{lab?.name ?? entry.lab}</span>
      </div>

      {/* Center vertical spine & geometric node */}
      <div className="relative flex flex-col items-center" aria-hidden="true">
        {/* Upper spine segment connecting from previous item / year header */}
        <span className="h-[2.35rem] w-[2px] bg-[#111111]/25 transition-colors duration-150 group-hover:bg-[#111111]" />

        {/* Node + right horizontal leader tick */}
        <span className="relative z-10 flex h-3 w-3 shrink-0 items-center justify-center">
          <span className="h-2.5 w-2.5 border-2 border-[#111111] bg-[#F9F9F7] transition-[transform,background-color,border-color] duration-200 group-hover:rotate-45 group-hover:border-[#CC0000] group-hover:bg-[#CC0000] group-target:rotate-45 group-target:border-[#CC0000] group-target:bg-[#CC0000]" />
          <span className="pointer-events-none absolute left-full top-1/2 h-px w-3.5 -translate-y-1/2 bg-[#111111]/35 transition-colors duration-150 group-hover:bg-[#CC0000] group-target:bg-[#CC0000] sm:w-4" />
        </span>

        {/* Lower spine segment continuing to next item, or clean terminal cap */}
        {isLastOverall ? (
          <span className="flex flex-col items-center">
            <span className="h-5 w-[2px] bg-[#111111]/35" />
            <span className="h-[2px] w-3 bg-[#111111]" />
          </span>
        ) : (
          <span className="w-[2px] flex-1 bg-[#111111]/25 transition-colors duration-150 group-hover:bg-[#111111]" />
        )}
      </div>

      {/* Release card content (right of spine) */}
      <div
        className={`min-w-0 pb-6 pl-3 pt-4 sm:pl-4 ${
          isLastOverall ? "" : "border-b border-[#E5E5E0]"
        }`}
      >
        <div className="border border-transparent px-3 py-2 transition-[background-color,border-color,box-shadow,transform] duration-150 group-hover:border-[#111111] group-hover:bg-[#F5F5F5] group-hover:shadow-[4px_4px_0_0_#111111] group-target:border-[#CC0000] group-target:bg-[#F5F5F5] group-target:shadow-[4px_4px_0_0_#CC0000]">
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
            <span>{lab?.name ?? entry.lab}</span>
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
  const [lab, setLab] = useState<LabId | null>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: timelineRef,
    offset: ["start 30%", "end 85%"],
  });
  const spineScaleY = useTransform(scrollYProgress, [0, 1], [0, 1]);

  const entries = useMemo(() => groups.flatMap((group) => group.entries), [groups]);
  const labCounts = useMemo(() => countReleasesByLab(entries), [entries]);

  // The static HTML renders the whole archive; the filter engages after hydration.
  useEffect(() => {
    const read = () => {
      const value = new URLSearchParams(window.location.search).get("lab");
      setLab(isLabId(value) ? value : null);
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);

  const selectLab = useCallback(
    (next: LabId | null) => {
      if (next === lab) return;
      setLab(next);
      const url = new URL(window.location.href);
      if (next === null) url.searchParams.delete("lab");
      else url.searchParams.set("lab", next);
      window.history.pushState(null, "", `${url.pathname}${url.search}${url.hash}`);
    },
    [lab],
  );

  const visible = useMemo(
    () => groupReleasesByYear(filterReleasesByLab(entries, lab)),
    [entries, lab],
  );
  const activeLab = lab === null ? null : (getLab(lab) ?? null);

  return (
    <div>
      <section aria-labelledby="release-filter-heading" className="mb-8">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#111111] pb-2">
          <h2
            id="release-filter-heading"
            className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-[#737373]"
          >
            {copy.filterLabel}
          </h2>
          <span aria-live="polite" className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
            {visibleLabel(visible.reduce((sum, group) => sum + group.entries.length, 0), copy)}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label={copy.filterAria}>
          <button
            type="button"
            onClick={() => selectLab(null)}
            aria-pressed={lab === null}
            className={`inline-flex min-h-[44px] items-center gap-1.5 border px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] ${
              lab === null
                ? "border-[#111111] bg-[#111111] text-[#F9F9F7]"
                : "border-[#E5E5E0] text-[#737373] hover:border-[#111111] hover:text-[#111111]"
            }`}
          >
            {copy.allLabs}
            <span className="font-normal opacity-70">{entries.length}</span>
          </button>

          {labCounts.map(({ lab: item, count }) => {
            const active = lab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectLab(active ? null : item.id)}
                aria-pressed={active}
                className={`inline-flex min-h-[44px] items-center gap-1.5 border px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] ${
                  active
                    ? "border-[#111111] bg-[#111111] text-[#F9F9F7]"
                    : "border-[#E5E5E0] text-[#737373] hover:border-[#111111] hover:text-[#111111]"
                }`}
              >
                {item.name}
                <span className="font-normal opacity-70">{count}</span>
              </button>
            );
          })}
        </div>

        {activeLab !== null && (
          <p className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#525252]">
            <span>
              {copy.filteredBy}: <strong className="font-bold text-[#111111]">{activeLab.name}</strong>
            </span>
            <button
              type="button"
              onClick={() => selectLab(null)}
              className="inline-flex min-h-[44px] items-center gap-1 border border-[#111111] px-2 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-[#111111] transition-colors duration-200 hover:bg-[#111111] hover:text-[#F9F9F7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
            >
              {copy.clearFilter}
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </p>
        )}
      </section>

      <nav
        aria-label={copy.jumpLabel}
        className="mb-10 flex flex-wrap items-baseline gap-x-4 gap-y-1 border-y border-[#111111] py-2 font-mono text-[10px] uppercase tracking-[0.15em]"
      >
        <span className="font-bold text-[#737373]">{copy.jumpLabel}</span>
        {visible.map((group) => (
          <a
            key={group.year}
            href={`#year-${group.year}`}
            className="inline-flex min-h-[44px] items-center text-[#111111] underline-offset-4 transition-colors duration-200 hover:text-[#CC0000] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
          >
            {group.year}
          </a>
        ))}
      </nav>

      {visible.length === 0 ? (
        <p className="border border-[#111111] px-4 py-10 text-center font-serif text-base italic text-[#737373]">
          {copy.noMatch}
        </p>
      ) : (
        <div ref={timelineRef} className="relative">
          {/* Scroll-linked ink progress rail aligned dead-center on the spine */}
          {!prefersReducedMotion && (
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-16 left-[13px] top-8 z-[1] w-[2px] origin-top bg-[#111111] sm:left-[calc(10.5rem-1px)]"
              style={{ scaleY: spineScaleY }}
            />
          )}

          {visible.map((group, groupIndex) => {
            const isFirstGroup = groupIndex === 0;
            const isLastGroup = groupIndex === visible.length - 1;

            return (
              <section
                key={group.year}
                id={`year-${group.year}`}
                aria-labelledby={`year-${group.year}-heading`}
                className="scroll-mt-28"
              >
                {/* Year milestone header plugged directly into the timeline spine */}
                <div className="grid grid-cols-[1.75rem_minmax(0,1fr)] items-stretch sm:grid-cols-[9.5rem_2rem_minmax(0,1fr)]">
                  <div className="hidden items-end justify-end pb-3 pr-4 sm:flex">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-[#737373]">
                      {visibleLabel(group.entries.length, copy)}
                    </span>
                  </div>

                  <div className="relative flex flex-col items-center" aria-hidden="true">
                    {/* Connect smoothly from previous year's spine */}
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
      )}
    </div>
  );
}
