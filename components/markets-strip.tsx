"use client";

import Link from "next/link";
import { MarketCaptureTime, MarketSessionBadges } from "@/components/market-ticker";
import { useLiveMarkets } from "@/components/use-live-markets";
import {
  formatCurrencyPrice,
  formatHeat,
  formatPrice,
  formatSignedPercent,
  moveColor,
} from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { getPageCopy, type MarketsCopy } from "@/lib/page-copy";
import type { MarketsResponse } from "@/lib/types";

export function MarketIndexQuotes({
  indices,
  locale = "zh",
}: {
  indices: MarketsResponse["indices"];
  locale?: Locale;
}) {
  const regionCopy = getPageCopy(locale).markets.regions;

  return (
    <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
      {indices.map((index) => {
        const displayName = locale === "en" && index.nameEn ? index.nameEn : index.name;
        return (
          <li key={index.code} className="border border-[#E5E5E0] bg-[#F9F9F7]">
            <a
              href={index.quoteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group block min-h-[44px] p-2.5 transition-colors duration-200 hover:border-[#111111] hover:bg-[#F5F5F5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="truncate font-serif text-xs font-bold leading-tight text-[#111111] underline-offset-4 transition-colors duration-200 group-hover:text-[#CC0000] group-hover:underline">
                  {displayName}
                </span>
                {index.region && (
                  <span className="shrink-0 font-mono text-[8px] font-bold uppercase tracking-[0.12em] text-[#737373]">
                    {regionCopy[index.region]}
                  </span>
                )}
              </div>
              <span className="mt-1.5 block font-mono text-sm font-bold text-[#111111]">
                {formatPrice(index.price)}
              </span>
              <span
                className="mt-0.5 block font-mono text-[10px] font-bold"
                style={{ color: moveColor(index.changePercent) }}
              >
                {formatSignedPercent(index.changePercent)}
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The Front Page Markets section:
 * - Row 1: Global tech & benchmark indices (CN / HK / US)
 * - Row 2: Global AI core tech stocks (US + HK) alongside A-share AI-chain hot names
 *
 * Syncs with `/api/markets` via `useLiveMarkets`, always shows market session
 * status + update timestamp, and degrades gracefully if any feed is missing.
 */
export default function MarketsStrip({
  markets: initialMarkets,
  copy,
  viewAllHref,
  locale,
}: {
  markets: MarketsResponse;
  copy: MarketsCopy;
  viewAllHref: string;
  locale: Locale;
}) {
  const { markets, sessions } = useLiveMarkets(initialMarkets);
  const hasIndices = markets.indices.length > 0;
  const techStocks = (markets.techStocks ?? []).slice(0, 8);
  const hot = markets.hot.slice(0, 5);
  if (!hasIndices && techStocks.length === 0 && hot.length === 0) return null;

  return (
    <section id="markets" aria-labelledby="markets-heading" className="mx-auto max-w-screen-xl px-4 pt-14">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#111111] pb-2">
        <div className="flex flex-wrap items-center gap-3">
          <h2
            id="markets-heading"
            className="font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#737373]"
          >
            {copy.heading}
          </h2>
          <MarketSessionBadges sessions={sessions} locale={locale} />
          <MarketCaptureTime updatedAt={markets.updatedAt} locale={locale} stale={markets.stale} />
        </div>
        <Link
          href={viewAllHref}
          className="font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-[#111111] underline-offset-4 transition-colors duration-200 hover:text-[#CC0000] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
        >
          {copy.viewAll}
        </Link>
      </div>

      <div className="border-l border-t border-[#111111]">
        {hasIndices && (
          <div className="border-b border-r border-[#111111] p-4">
            <p className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#737373]">
              {copy.indicesHeading}
            </p>
            <MarketIndexQuotes indices={markets.indices} locale={locale} />
          </div>
        )}

        {(techStocks.length > 0 || hot.length > 0) && (
          <div
            className={`grid ${
              techStocks.length > 0 && hot.length > 0
                ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]"
                : ""
            }`}
          >
            {techStocks.length > 0 && (
              <div className="border-b border-r border-[#111111] p-4">
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#737373]">
                  {copy.techStocksHeading}
                </p>
                <ol className="mt-2 grid gap-x-4 sm:grid-cols-2 lg:grid-cols-1">
                  {techStocks.map((stock) => {
                    const displayName =
                      locale === "en" && stock.nameEn ? stock.nameEn : stock.name;
                    return (
                      <li
                        key={stock.code}
                        className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 border-b border-[#E5E5E0] py-2 last:border-b-0"
                      >
                        <span className="border border-[#E5E5E0] px-1 py-0.5 font-mono text-[8px] font-bold uppercase text-[#737373]">
                          {copy.regions[stock.region]}
                        </span>
                        <a
                          href={stock.quoteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] items-center font-serif text-sm font-bold text-[#111111] underline-offset-4 transition-colors duration-200 hover:text-[#CC0000] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                        >
                          {displayName}
                        </a>
                        <span className="font-mono text-[10px] text-[#737373]">{stock.code}</span>
                        <span className="ml-auto font-mono text-xs font-medium text-[#111111]">
                          {formatCurrencyPrice(stock.price, stock.currency)}
                        </span>
                        <span
                          className="min-w-[60px] text-right font-mono text-[11px] font-bold"
                          style={{ color: moveColor(stock.changePercent) }}
                        >
                          {formatSignedPercent(stock.changePercent)}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}

            {hot.length > 0 && (
              <div className="border-b border-r border-[#111111] p-4">
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#737373]">
                  {copy.hotHeading}
                </p>
                <ol className="mt-2">
                  {hot.map((entry, index) => (
                    <li
                      key={entry.code}
                      className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-[#E5E5E0] py-2 last:border-b-0"
                    >
                      <span className="w-5 font-serif text-sm font-black text-[#737373]">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <a
                        href={entry.quoteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center font-serif text-sm font-bold text-[#111111] underline-offset-4 transition-colors duration-200 hover:text-[#CC0000] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                      >
                        {entry.name}
                      </a>
                      <span className="font-mono text-[10px] text-[#737373]">{entry.code}</span>
                      <span
                        className="font-mono text-[10px] font-bold"
                        style={{ color: moveColor(entry.changePercent) }}
                      >
                        {formatSignedPercent(entry.changePercent)}
                      </span>
                      <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#737373]">
                        {copy.conceptsLabel} {entry.concepts.join(" / ")}
                      </span>
                      <span className="ml-auto font-mono text-[9px] uppercase tracking-[0.12em] text-[#737373]">
                        {formatHeat(entry.heat, locale)}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}
      </div>

      <p className="border-b border-l border-r border-[#111111] px-4 py-2 font-mono text-[9px] leading-relaxed tracking-[0.05em] text-[#737373]">
        {markets.attribution[locale]}
        <span className="mx-2" aria-hidden="true">
          &middot;
        </span>
        <span className="font-bold uppercase text-[#525252]">{markets.disclaimer[locale]}</span>
      </p>
    </section>
  );
}
