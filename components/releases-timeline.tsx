"use client";

import { ArrowUpRight, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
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

function ReleaseRow({
  entry,
  locale,
  copy,
}: {
  entry: ReleaseEntry;
  locale: Locale;
  copy: ReleasesTimelineCopy;
}) {
  const lab = getLab(entry.lab);
  const host = announcementHost(entry.officialUrl);

  return (
    <article
      id={entry.slug}
      className="grid scroll-mt-28 gap-x-4 gap-y-2 border-b border-[#E5E5E0] px-2 py-5 transition-colors duration-200 hover:bg-[#F5F5F5] sm:grid-cols-[7.5rem_minmax(0,1fr)]"
    >
      <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#737373]">
        <time dateTime={entry.date} className="block font-bold text-[#111111]">
          {entry.date}
        </time>
        <span className="mt-1 block">{lab?.name ?? entry.lab}</span>
      </div>

      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1.5">
          <h3 className="font-serif text-lg font-black leading-tight text-[#111111] sm:text-xl">
            <a
              href={entry.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1 underline-offset-4 transition-colors duration-200 hover:text-[#CC0000] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
            >
              {entry.model}
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            </a>
          </h3>
          <span className="border border-[#E5E5E0] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-[#525252]">
            {copy.typeLabels[entry.type]}
          </span>
          <span
            className={
              entry.openWeights
                ? "border border-[#111111] bg-[#111111] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-[#F9F9F7]"
                : "border border-[#E5E5E0] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-[#737373]"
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

        <p className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-[#737373]">
          {copy.officialLabel} · {host}
        </p>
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

  const selectLab = useCallback((next: LabId | null) => {
    setLab(next);
    const url = new URL(window.location.href);
    if (next === null) url.searchParams.delete("lab");
    else url.searchParams.set("lab", next);
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);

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
            className="min-h-[44px] inline-flex items-center text-[#111111] underline-offset-4 transition-colors duration-200 hover:text-[#CC0000] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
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
        visible.map((group) => (
          <section
            key={group.year}
            id={`year-${group.year}`}
            aria-labelledby={`year-${group.year}-heading`}
            className="scroll-mt-28 pb-8"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-[#111111] pb-2">
              <h2
                id={`year-${group.year}-heading`}
                className="font-serif text-4xl font-black tracking-tight text-[#111111] sm:text-5xl"
              >
                {group.year}
              </h2>
              <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
                {visibleLabel(group.entries.length, copy)}
              </span>
            </div>
            <div className="border-t border-[#E5E5E0]">
              {group.entries.map((entry) => (
                <ReleaseRow key={entry.slug} entry={entry} locale={locale} copy={copy} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
