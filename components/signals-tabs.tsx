"use client";

import { ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { MarketCaptureTime, MarketSessionBadges } from "@/components/market-ticker";
import { MarketIndexQuotes } from "@/components/markets-strip";
import { useLiveMarkets } from "@/components/use-live-markets";
import {
  formatCurrencyPrice,
  formatHeat,
  formatPrice,
  formatSignedPercent,
  moveColor,
} from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { getPageCopy, type SignalsTabsCopy } from "@/lib/page-copy";
import { SOURCE_ORDER } from "@/lib/sources/definitions";
import type { MarketsResponse, Signal, SourceKey } from "@/lib/types";

type SignalsTab = "all" | SourceKey | "markets";

const TAB_ORDER: SignalsTab[] = ["all", ...SOURCE_ORDER, "markets"];

function tabFromHash(hash: string): SignalsTab | null {
  const key = hash.replace(/^#/, "");
  return TAB_ORDER.includes(key as SignalsTab) ? (key as SignalsTab) : null;
}

/**
 * The complete Wire with Source tabs, plus the Markets table. All data (including
 * relative ages) is resolved on the server; this component only switches which
 * already-rendered slice is visible.
 */
export function SignalsTabs({
  signals,
  ages,
  markets: initialMarkets,
  copy,
  locale,
}: {
  signals: Signal[];
  ages: Record<string, string>;
  markets: MarketsResponse;
  copy: SignalsTabsCopy;
  locale: Locale;
}) {
  const { markets, sessions } = useLiveMarkets(initialMarkets);
  const [tab, setTab] = useState<SignalsTab>("all");
  const [marketsScrollTick, setMarketsScrollTick] = useState(0);

  useEffect(() => {
    const syncFromHash = (resetOnEmpty: boolean) => {
      const next = tabFromHash(window.location.hash);
      if (next) {
        setTab(next);
        if (next === "markets") setMarketsScrollTick((n) => n + 1);
      } else if (resetOnEmpty && window.location.hash === "") {
        setTab("all");
      }
    };

    syncFromHash(false);
    const onHashChange = () => syncFromHash(true);
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    if (tab !== "markets" || marketsScrollTick === 0) return;
    const target = document.getElementById("markets");
    if (!target) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }, [tab, marketsScrollTick]);

  const selectTab = (next: SignalsTab) => {
    setTab(next);
    const url = new URL(window.location.href);
    url.hash = next === "all" ? "" : `#${next}`;
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  };

  const bySource = new Map<SourceKey, Signal[]>(SOURCE_ORDER.map((source) => [source, []]));
  for (const signal of signals) bySource.get(signal.source)?.push(signal);

  const visibleSources =
    tab === "all" ? SOURCE_ORDER : tab === "markets" ? [] : SOURCE_ORDER.filter((s) => s === tab);

  const renderRows = (source: SourceKey) => {
    const rows = bySource.get(source) ?? [];
    return (
      <section key={source} className="mt-10 first:mt-0" aria-labelledby={`wire-${source}`}>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#111111] pb-2">
          <h3
            id={`wire-${source}`}
            className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-[#111111]"
          >
            {copy.groups[source]}
          </h3>
          <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
            {rows.length} {copy.signalCountLabel}
          </span>
        </div>
        {rows.length === 0 ? (
          <p className="border border-[#E5E5E0] px-4 py-6 font-body text-sm italic text-[#737373]">
            {copy.groups[source]} {copy.emptySource}
          </p>
        ) : (
          <ol className="border-t border-[#E5E5E0]">
            {rows.map((signal, index) => (
              <li key={signal.id} className="border-b border-[#E5E5E0]">
                <article className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 px-2 py-4">
                  <span className="pt-0.5 font-serif text-xl font-black leading-none text-[#111111]">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <h4 className="font-serif text-base font-bold leading-snug text-[#111111]">
                      <a
                        href={signal.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-start gap-1 underline-offset-4 transition-colors duration-200 hover:text-[#CC0000] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                      >
                        {signal.title}
                        <ExternalLink className="mt-1 h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                    </h4>
                    <p className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-mono text-[9px] uppercase tracking-[0.12em] text-[#737373]">
                      <span className="font-bold text-[#111111]">{signal.sourceLabel}</span>
                      <span>{signal.scoreLabel}</span>
                      <span>{ages[signal.id] ?? "—"}</span>
                      <span className="border border-[#E5E5E0] px-1 py-0.5">{signal.category}</span>
                    </p>
                    {signal.summary && (
                      <p className="mt-2 font-body text-sm leading-relaxed text-[#525252] line-clamp-3">
                        {signal.summary}
                      </p>
                    )}
                  </div>
                </article>
              </li>
            ))}
          </ol>
        )}
      </section>
    );
  };

  const renderMarkets = () => {
    const marketsCopy = getPageCopy(locale).markets;
    const techStocks = markets.techStocks ?? [];
    const hasAny =
      markets.indices.length > 0 || techStocks.length > 0 || markets.hot.length > 0;

    return (
      <section id="markets" aria-labelledby="markets-table-heading" className="mt-10 first:mt-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#111111] pb-2">
          <div className="flex flex-wrap items-center gap-3">
            <h3
              id="markets-table-heading"
              className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-[#111111]"
            >
              {copy.marketsHeading}
            </h3>
            <MarketSessionBadges sessions={sessions} locale={locale} />
            <MarketCaptureTime updatedAt={markets.updatedAt} locale={locale} stale={markets.stale} />
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
            {techStocks.length > 0 && `${techStocks.length} ${copy.techStockCountLabel}`}
            {techStocks.length > 0 && markets.hot.length > 0 && " · "}
            {markets.hot.length > 0 && `${markets.hot.length} ${copy.marketCountLabel}`}
            {techStocks.length === 0 && markets.hot.length === 0 && "—"}
          </span>
        </div>

        {!hasAny && (
          <p className="border border-[#111111] px-4 py-8 font-body text-sm italic text-[#737373]">
            {copy.marketsUnavailable}
          </p>
        )}

        {markets.indices.length > 0 && (
          <div className="mb-6 border border-[#111111] p-4">
            <p className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#737373]">
              {marketsCopy.indicesHeading}
            </p>
            <MarketIndexQuotes indices={markets.indices} locale={locale} />
          </div>
        )}

        {techStocks.length > 0 && (
          <div className="mb-6">
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h4 className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#737373]">
                {copy.techStocksHeading}
              </h4>
              <span className="font-mono text-[9px] uppercase tracking-[0.15em] text-[#737373]">
                {techStocks.length} {copy.techStockCountLabel}
              </span>
            </div>
            <div className="overflow-x-auto border border-[#111111]">
              <table className="w-full min-w-[600px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#111111] bg-[#F5F5F5] font-mono text-[9px] uppercase tracking-[0.15em] text-[#737373]">
                    <th scope="col" className="px-3 py-2 font-bold">{copy.techColumns.name}</th>
                    <th scope="col" className="px-3 py-2 font-bold">{copy.techColumns.region}</th>
                    <th scope="col" className="px-3 py-2 text-right font-bold">{copy.techColumns.price}</th>
                    <th scope="col" className="px-3 py-2 text-right font-bold">{copy.techColumns.change}</th>
                    <th scope="col" className="px-3 py-2 text-right font-bold">{copy.techColumns.changePercent}</th>
                    <th scope="col" className="px-3 py-2 text-right font-bold">{copy.techColumns.quote}</th>
                  </tr>
                </thead>
                <tbody>
                  {techStocks.map((stock) => {
                    const displayName =
                      locale === "en" && stock.nameEn ? stock.nameEn : stock.name;
                    const signedChange = `${stock.change > 0 ? "+" : ""}${formatPrice(stock.change)}`;
                    return (
                      <tr key={stock.code} className="border-b border-[#E5E5E0] last:border-b-0">
                        <td className="px-3 py-2">
                          <span className="font-serif text-sm font-bold text-[#111111]">{displayName}</span>
                          <span className="ml-2 font-mono text-[10px] text-[#737373]">{stock.code}</span>
                        </td>
                        <td className="px-3 py-2">
                          <span className="border border-[#E5E5E0] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.1em] text-[#525252]">
                            {marketsCopy.regions[stock.region]}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-xs font-bold text-[#111111]">
                          {formatCurrencyPrice(stock.price, stock.currency)}
                        </td>
                        <td
                          className="px-3 py-2 text-right font-mono text-xs"
                          style={{ color: moveColor(stock.change) }}
                        >
                          {signedChange}
                        </td>
                        <td
                          className="px-3 py-2 text-right font-mono text-xs font-bold"
                          style={{ color: moveColor(stock.changePercent) }}
                        >
                          {formatSignedPercent(stock.changePercent)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <a
                            href={stock.quoteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[44px] items-center font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#CC0000] underline-offset-4 transition-colors duration-200 hover:text-[#111111] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                          >
                            {copy.quoteLabel}
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {markets.hot.length > 0 && (
          <div>
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h4 className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#737373]">
                {marketsCopy.hotHeading}
              </h4>
              <span className="font-mono text-[9px] uppercase tracking-[0.15em] text-[#737373]">
                {markets.hot.length} {copy.marketCountLabel}
              </span>
            </div>
            <div className="overflow-x-auto border border-[#111111]">
              <table className="w-full min-w-[640px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#111111] bg-[#F5F5F5] font-mono text-[9px] uppercase tracking-[0.15em] text-[#737373]">
                    <th scope="col" className="px-3 py-2 font-bold">{copy.marketColumns.rank}</th>
                    <th scope="col" className="px-3 py-2 font-bold">{copy.marketColumns.name}</th>
                    <th scope="col" className="px-3 py-2 text-right font-bold">{copy.marketColumns.change}</th>
                    <th scope="col" className="px-3 py-2 text-right font-bold">{copy.marketColumns.heat}</th>
                    <th scope="col" className="px-3 py-2 font-bold">{copy.marketColumns.concepts}</th>
                    <th scope="col" className="px-3 py-2 text-right font-bold">{copy.marketColumns.quote}</th>
                  </tr>
                </thead>
                <tbody>
                  {markets.hot.map((entry, index) => (
                    <tr key={entry.code} className="border-b border-[#E5E5E0] last:border-b-0">
                      <td className="px-3 py-2 font-serif text-sm font-black text-[#737373]">
                        {String(index + 1).padStart(2, "0")}
                      </td>
                      <td className="px-3 py-2">
                        <span className="font-serif text-sm font-bold text-[#111111]">{entry.name}</span>
                        <span className="ml-2 font-mono text-[10px] text-[#737373]">{entry.code}</span>
                      </td>
                      <td
                        className="px-3 py-2 text-right font-mono text-xs font-bold"
                        style={{ color: moveColor(entry.changePercent) }}
                      >
                        {formatSignedPercent(entry.changePercent)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-[11px] text-[#525252]">
                        {formatHeat(entry.heat, locale)}
                      </td>
                      <td className="px-3 py-2">
                        <span className="flex flex-wrap gap-1">
                          {entry.concepts.map((concept) => (
                            <span
                              key={concept}
                              className="border border-[#E5E5E0] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-[#525252]"
                            >
                              {concept}
                            </span>
                          ))}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <a
                          href={entry.quoteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] items-center font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#CC0000] underline-offset-4 transition-colors duration-200 hover:text-[#111111] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                        >
                          {copy.quoteLabel}
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <p className="mt-3 border border-[#E5E5E0] px-3 py-2 font-mono text-[9px] leading-relaxed tracking-[0.05em] text-[#737373]">
          {markets.attribution[locale]}
          <span className="mx-2" aria-hidden="true">
            &middot;
          </span>
          <span className="font-bold uppercase text-[#525252]">{markets.disclaimer[locale]}</span>
        </p>
      </section>
    );
  };

  return (
    <div>
      <div className="flex flex-wrap gap-1 border-b-2 border-[#111111] pb-4" role="group" aria-label={copy.allHeading}>
        {TAB_ORDER.map((key) => {
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => selectTab(key)}
              aria-pressed={active}
              className={`inline-flex min-h-[44px] items-center gap-1.5 border px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.15em] transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] ${
                active
                  ? "border-[#111111] bg-[#111111] text-[#F9F9F7]"
                  : "border-[#E5E5E0] bg-transparent text-[#737373] hover:border-[#111111] hover:text-[#111111]"
              }`}
            >
              {copy.tabs[key]}
            </button>
          );
        })}
      </div>

      {tab === "markets" ? (
        renderMarkets()
      ) : signals.length === 0 ? (
        <p className="mt-8 border border-[#111111] px-4 py-10 text-center font-serif text-base italic text-[#737373]">
          {copy.emptyAll}
        </p>
      ) : (
        visibleSources.map((source) => renderRows(source))
      )}
    </div>
  );
}
