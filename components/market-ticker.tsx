"use client";

import { useEffect, useRef } from "react";
import { useLiveMarkets } from "@/components/use-live-markets";
import {
  formatCurrencyPrice,
  formatMarketClock,
  formatPrice,
  formatSignedPercent,
  formatUtcTime,
  moveColor,
} from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import type { MarketSessionStatus } from "@/lib/markets/session";
import { getPageCopy } from "@/lib/page-copy";
import type { MarketHotName, MarketIndexQuote, MarketsResponse, MarketTechStock } from "@/lib/types";

type TickerItem = MarketIndexQuote | MarketTechStock | MarketHotName;

const SCROLL_SPEED_PX_PER_SEC = 34;

export function MarketCaptureTime({
  updatedAt,
  locale,
  stale = false,
}: {
  updatedAt: string;
  locale: Locale;
  stale?: boolean;
}) {
  const copy = getPageCopy(locale);
  if (stale) {
    return (
      <time
        dateTime={updatedAt}
        className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.1em] text-[#CC0000]"
      >
        {copy.wire.staleBadge} &middot; {updatedAt.slice(0, 10)} {formatUtcTime(updatedAt)}
      </time>
    );
  }
  return (
    <time
      dateTime={updatedAt}
      className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.1em] text-[#595959]"
    >
      {copy.markets.updatedPrefix} {formatMarketClock(updatedAt, locale)}
    </time>
  );
}

export function MarketSessionBadges({
  sessions,
  locale,
}: {
  sessions: MarketSessionStatus;
  locale: Locale;
}) {
  const copy = getPageCopy(locale).markets;
  const items: Array<{ key: "cn" | "hk" | "us"; open: boolean }> = [
    { key: "cn", open: sessions.cn },
    { key: "hk", open: sessions.hk },
    { key: "us", open: sessions.us },
  ];

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em]">
      {items.map(({ key, open }) => (
        <span
          key={key}
          className={`inline-flex items-center gap-1 border px-1.5 py-0.5 ${
            open
              ? "border-[#111111] bg-[#111111] text-[#F9F9F7]"
              : "border-[#D4D4CE] bg-transparent text-[#737373]"
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 ${open ? "bg-[#CC0000]" : "bg-[#A3A3A3]"}`}
          />
          <span>{copy.regions[key]}</span>
          <span className={open ? "text-[#E5E5E0]" : "text-[#737373]"}>
            {open ? copy.sessionOpen : copy.sessionClosed}
          </span>
        </span>
      ))}
    </span>
  );
}

function displayQuoteName(quote: TickerItem, locale: Locale): string {
  if (locale === "en" && "nameEn" in quote && quote.nameEn) {
    return quote.nameEn;
  }
  return quote.name;
}

function displayQuotePrice(quote: TickerItem): string | null {
  if (!("price" in quote)) return null;
  if ("currency" in quote) return formatCurrencyPrice(quote.price, quote.currency);
  return formatPrice(quote.price);
}

/**
 * Crisp integer-pixel market marquee.
 *
 * Uses native `scrollLeft` stepped strictly in whole CSS pixels rather than a
 * giant composited CSS `transform: translateX(-50%)` layer, which keeps LCD
 * subpixel antialiasing razor-sharp by default (not only on hover). Hover,
 * keyboard focus, hidden tabs, and `prefers-reduced-motion` pause scrolling.
 */
export default function MarketTicker({
  markets: initialMarkets,
  label,
  locale,
}: {
  markets: MarketsResponse;
  label: string;
  locale: Locale;
}) {
  const { markets, sessions } = useLiveMarkets(initialMarkets);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(false);

  const techBellwethers = (markets.techStocks ?? []).slice(0, 6);
  const hotTop = markets.hot.slice(0, 5);
  const quotes: TickerItem[] = [...markets.indices, ...techBellwethers, ...hotTop];

  useEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track || quotes.length === 0) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motionQuery.matches) return;

    let rafId = 0;
    let lastTime = performance.now();
    let carry = 0;

    const tick = (now: number) => {
      const dt = Math.min(now - lastTime, 100);
      lastTime = now;

      if (!pausedRef.current && !document.hidden && !motionQuery.matches) {
        carry += (dt / 1000) * SCROLL_SPEED_PX_PER_SEC;
        const step = Math.floor(carry);
        if (step >= 1) {
          carry -= step;
          const halfWidth = Math.floor(track.scrollWidth / 2);
          if (halfWidth > 0) {
            let next = viewport.scrollLeft + step;
            if (next >= halfWidth) next -= halfWidth;
            viewport.scrollLeft = next;
          }
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [quotes.length]);

  if (quotes.length === 0) return null;

  const stripQuotes = Array.from({ length: Math.ceil(6 / quotes.length) }, () => quotes).flat();
  const quoteClass =
    "flex min-h-[44px] shrink-0 items-baseline gap-2 whitespace-nowrap py-3";
  const regionCopy = getPageCopy(locale).markets.regions;

  const renderQuote = (quote: TickerItem, index: number, duplicate: boolean) => {
    const key = `${quote.code}-${index}`;
    const priceText = displayQuotePrice(quote);
    const regionLabel = "region" in quote && quote.region ? regionCopy[quote.region] : null;
    const content = (
      <>
        {regionLabel && (
          <span className="border border-[#D4D4CE] px-1 py-0.5 font-mono text-[9px] font-bold uppercase leading-none text-[#525252]">
            {regionLabel}
          </span>
        )}
        <span className="font-sans text-xs font-semibold tracking-tight">
          {displayQuoteName(quote, locale)}
        </span>
        {priceText && (
          <span className="font-mono text-xs font-medium text-[#111111]">{priceText}</span>
        )}
        <span
          className="font-mono text-xs font-bold"
          style={{ color: moveColor(quote.changePercent) }}
        >
          {formatSignedPercent(quote.changePercent)}
        </span>
      </>
    );

    return quote.quoteUrl ? (
      <a
        key={key}
        href={quote.quoteUrl}
        target="_blank"
        rel="noopener noreferrer"
        tabIndex={duplicate ? -1 : undefined}
        aria-hidden={duplicate || undefined}
        className={`${quoteClass} text-[#111111] hover:text-[#CC0000] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#CC0000]`}
      >
        {content}
      </a>
    ) : (
      <span key={key} aria-hidden={duplicate || undefined} className={`${quoteClass} text-[#111111]`}>
        {content}
      </span>
    );
  };

  const strip = (duplicate: boolean) => (
    <div
      className={`flex min-w-[min(100vw,80rem)] shrink-0 items-center justify-around gap-8 px-4 ${duplicate ? "motion-reduce:hidden" : ""}`}
      aria-hidden={duplicate ? "true" : undefined}
    >
      {stripQuotes.map((quote, index) =>
        renderQuote(quote, index, duplicate || index >= quotes.length),
      )}
    </div>
  );

  return (
    <section
      aria-label={`${label} ticker`}
      className="border-b border-[#111111] bg-[#F5F5F5]"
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
      <div className="mx-auto flex max-w-screen-xl items-center gap-4 px-4 py-1.5">
        <span className="shrink-0 border border-[#111111] bg-[#111111] px-2 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#F9F9F7]">
          {label}
        </span>
        <div
          ref={viewportRef}
          className="min-w-0 flex-1 overflow-x-hidden has-[:focus-visible]:overflow-x-auto motion-reduce:overflow-x-auto"
        >
          <div ref={trackRef} className="flex w-max">
            {strip(false)}
            {strip(true)}
          </div>
        </div>
      </div>
      <div className="mx-auto flex max-w-screen-xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 pb-2">
        <p className="font-mono text-[9px] leading-relaxed tracking-[0.05em] text-[#737373]">
          {markets.attribution[locale]}
          <span className="mx-2" aria-hidden="true">
            &middot;
          </span>
          <span className="font-bold uppercase text-[#525252]">{markets.disclaimer[locale]}</span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <MarketSessionBadges sessions={sessions} locale={locale} />
          <MarketCaptureTime updatedAt={markets.updatedAt} locale={locale} stale={markets.stale} />
        </div>
      </div>
    </section>
  );
}
