"use client";

import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { Signal, SourceKey } from "@/lib/types";

export interface WireRow {
  signal: Signal;
  /** Pre-rendered on the server so hydration cannot shift the time label. */
  age: string;
}

export type WireTab = "all" | SourceKey;

const TAB_ORDER: WireTab[] = ["all", "github", "arxiv", "huggingface"];

/** Serialisable copy: the server resolves every function into a string. */
export interface WireRailCopy {
  heading: string;
  note: string;
  staleBadge: string;
  stale: string;
  viewAll: string;
  empty: string;
  filteredEmpty: Record<WireTab, string>;
  tabs: Record<WireTab, string>;
}

/**
 * The Wire rail: the ten highest-ranked Signals, filterable by Source. Ranks
 * and ages are resolved before this component runs; switching tabs only
 * changes which of the ten rows are visible.
 */
export function WireRail({
  rows,
  stale,
  viewAllHref,
  copy,
}: {
  rows: WireRow[];
  stale: boolean;
  viewAllHref: string;
  copy: WireRailCopy;
}) {
  const [tab, setTab] = useState<WireTab>("all");
  const filtered = tab === "all" ? rows : rows.filter((row) => row.signal.source === tab);

  return (
    <section id="wire" aria-labelledby="wire-heading" className="mx-auto max-w-screen-xl px-4 pt-14">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-[#111111] pb-2">
        <h2
          id="wire-heading"
          className="font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#737373]"
        >
          {copy.heading}
        </h2>
        <div className="flex items-baseline gap-4">
          <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
            {copy.note}
          </span>
          <Link
            href={viewAllHref}
            className="font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-[#111111] underline-offset-4 transition-colors duration-200 hover:text-[#CC0000] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
          >
            {copy.viewAll}
          </Link>
        </div>
      </div>

      {stale && (
        <p className="mb-4 border border-[#111111] bg-[#F5F5F5] px-3 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#525252]">
          <span className="font-bold text-[#CC0000]">{copy.staleBadge}</span>
          <span className="mx-2" aria-hidden="true">
            &middot;
          </span>
          {copy.stale}
        </p>
      )}

      {rows.length === 0 ? (
        <p className="border border-[#111111] py-10 text-center font-serif text-base italic text-[#737373]">
          {copy.empty}
        </p>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-1" role="group" aria-label={copy.heading}>
            {TAB_ORDER.map((key) => {
              const count =
                key === "all" ? rows.length : rows.filter((row) => row.signal.source === key).length;
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  aria-pressed={active}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 border px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.15em] transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] ${
                    active
                      ? "border-[#111111] bg-[#111111] text-[#F9F9F7]"
                      : "border-[#E5E5E0] bg-transparent text-[#737373] hover:border-[#111111] hover:text-[#111111]"
                  }`}
                >
                  {copy.tabs[key]}
                  <span className={active ? "text-[#E5E5E0]" : "text-[#737373]"}>{count}</span>
                </button>
              );
            })}
          </div>

          <ol className="border-t border-[#111111]">
            {filtered.map((row, index) => (
              <li key={row.signal.id} className="border-b border-[#E5E5E0]">
                <a
                  href={row.signal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group/row grid grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-3 px-2 py-3 transition-[transform,box-shadow] duration-200 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[#F5F5F5] hover:shadow-[4px_4px_0_0_#111111] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#111111]"
                >
                  <span className="font-serif text-xl font-black leading-none text-[#111111]">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-serif text-base font-bold leading-snug text-[#111111] transition-colors duration-200 group-hover/row:text-[#CC0000]">
                      {row.signal.title}
                    </span>
                    <span className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-mono text-[9px] uppercase tracking-[0.12em] text-[#737373]">
                      <span className="font-bold text-[#111111]">{row.signal.sourceLabel}</span>
                      <span>{row.signal.scoreLabel}</span>
                      <span>{row.age}</span>
                      <span className="border border-[#E5E5E0] px-1 py-0.5">{row.signal.category}</span>
                    </span>
                  </span>
                  <ExternalLink
                    className="h-3.5 w-3.5 flex-shrink-0 text-[#111111] opacity-0 transition-opacity duration-200 group-hover/row:opacity-100"
                    aria-hidden="true"
                  />
                </a>
              </li>
            ))}
          </ol>

          {filtered.length === 0 && (
            <p className="border border-[#111111] py-8 text-center font-serif text-base italic text-[#737373]">
              {copy.filteredEmpty[tab]}
            </p>
          )}
        </>
      )}
    </section>
  );
}
