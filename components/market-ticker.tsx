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
 * Market marquee. Index moves precede hot-name moves. Hover pauses it.
 * Keyboard focus and reduced motion make the strip scroll by hand.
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
  const quotes = [...markets.indices, ...markets.hot];
  if (quotes.length === 0) return null;

  const stripQuotes = Array.from({ length: Math.ceil(6 / quotes.length) }, () => quotes).flat();
  const quoteClass = "flex min-h-[44px] shrink-0 items-baseline gap-2 whitespace-nowrap py-3";

  const renderQuote = (quote: (typeof quotes)[number], index: number, duplicate: boolean) => {
    const key = `${quote.code}-${index}`;
    const content = <>
      <span className="font-serif text-xs font-bold">{quote.name}</span>
      {"price" in quote && (
        <span className="font-mono text-[11px] text-[#111111]">{formatPrice(quote.price)}</span>
      )}
      <span
        className="font-mono text-[11px] font-bold"
        style={{ color: moveColor(quote.changePercent) }}
      >
        {formatSignedPercent(quote.changePercent)}
      </span>
    </>;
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
      {stripQuotes.map((quote, index) => renderQuote(quote, index, duplicate || index >= quotes.length))}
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
        <div className="min-w-0 flex-1 overflow-clip has-[:focus-visible]:overflow-x-auto motion-reduce:overflow-x-auto">
          <div className="flex w-max animate-ticker-scroll group-hover/ticker:[animation-play-state:paused] has-[:focus-visible]:animate-none motion-reduce:animate-none">
            {strip(false)}
            {strip(true)}
          </div>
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
