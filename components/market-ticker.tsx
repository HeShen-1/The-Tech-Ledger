import { formatPrice, formatSignedPercent, formatUtcTime, moveColor } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { getPageCopy } from "@/lib/page-copy";
import type { MarketsResponse } from "@/lib/types";

export function MarketCaptureTime({ updatedAt, locale }: { updatedAt: string; locale: Locale }) {
  return (
    <time dateTime={updatedAt} className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.1em] text-[#595959]">
      {getPageCopy(locale).wire.staleBadge} &middot; {updatedAt.slice(0, 10)} {formatUtcTime(updatedAt)}
    </time>
  );
}

/**
 * Market marquee. It shows index moves, or hot-name moves when index quotes
 * are missing. Hovering pauses it and `prefers-reduced-motion` turns it off.
 *
 * The ticker is hidden when there are no rows. Attribution and the
 * investment advice disclaimer appear alongside the quotes.
 */
export default function MarketTicker({
  markets,
  label,
  locale,
}: {
  markets: MarketsResponse;
  label: string;
  locale: Locale;
}) {
  const quotes = markets.indices.length > 0 ? markets.indices : markets.hot.slice(0, 3);
  if (quotes.length === 0) return null;

  const renderQuote = (quote: (typeof quotes)[number]) => (
    <span key={quote.code} className="flex items-baseline gap-2 whitespace-nowrap">
      <span className="font-serif text-xs font-bold text-[#111111]">{quote.name}</span>
      {"price" in quote && (
        <span className="font-mono text-[11px] text-[#111111]">{formatPrice(quote.price)}</span>
      )}
      <span
        className="font-mono text-[11px] font-bold"
        style={{ color: moveColor(quote.changePercent) }}
      >
        {formatSignedPercent(quote.changePercent)}
      </span>
    </span>
  );

  const strip = (duplicate: boolean) => (
    <div
      className="flex shrink-0 items-center gap-8 pr-8"
      aria-hidden={duplicate ? "true" : undefined}
    >
      {quotes.map(renderQuote)}
    </div>
  );

  return (
    <section
      aria-label={`${label} ticker`}
      className="group/ticker border-b border-[#111111] bg-[#F5F5F5]"
    >
      <div className="mx-auto flex max-w-screen-xl items-center gap-4 px-4 py-2">
        <span className="shrink-0 border border-[#111111] bg-[#111111] px-2 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#F9F9F7]">
          {label}
        </span>
        <div className="min-w-0 flex-1 overflow-hidden md:hidden">
          <div className="flex w-max animate-ticker-scroll group-hover/ticker:[animation-play-state:paused] motion-reduce:animate-none">
            {strip(false)}
            {strip(true)}
          </div>
        </div>
        <div className="hidden min-w-0 flex-1 items-center justify-between gap-6 md:flex">
          {quotes.map(renderQuote)}
        </div>
      </div>
      <p className="mx-auto max-w-screen-xl px-4 pb-1.5 font-mono text-[9px] leading-relaxed tracking-[0.05em] text-[#737373]">
        {markets.attribution[locale]}
        <span className="mx-2" aria-hidden="true">
          &middot;
        </span>
        <span className="font-bold uppercase text-[#525252]">{markets.disclaimer[locale]}</span>
        {markets.stale && (
          <>
            <span className="mx-2" aria-hidden="true">&middot;</span>
            <MarketCaptureTime updatedAt={markets.updatedAt} locale={locale} />
          </>
        )}
      </p>
    </section>
  );
}
