import { formatPrice, formatSignedPercent, moveColor } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import type { MarketsResponse } from "@/lib/types";

/**
 * Market-index marquee. It scrolls index moves instead of the retired
 * source-count ticker; hovering pauses it, and `prefers-reduced-motion` turns
 * the animation off entirely (the first copy stays readable and static).
 *
 * A failed feed hides the ticker — no error bar. Attribution and the
 * "not investment advice" disclaimer ride along, because the ticker is a
 * Markets surface too, not just decoration.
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
  if (!markets.healthy || markets.indices.length === 0) return null;

  const renderQuote = (index: MarketsResponse["indices"][number]) => (
    <span key={index.code} className="flex items-baseline gap-2 whitespace-nowrap">
      <span className="font-serif text-xs font-bold text-[#111111]">{index.name}</span>
      <span className="font-mono text-[11px] text-[#111111]">{formatPrice(index.price)}</span>
      <span
        className="font-mono text-[11px] font-bold"
        style={{ color: moveColor(index.changePercent) }}
      >
        {formatSignedPercent(index.changePercent)}
      </span>
    </span>
  );

  const strip = (duplicate: boolean) => (
    <div
      className="flex shrink-0 items-center gap-8 pr-8"
      aria-hidden={duplicate ? "true" : undefined}
    >
      {markets.indices.map(renderQuote)}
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
          {markets.indices.map(renderQuote)}
        </div>
      </div>
      <p className="mx-auto max-w-screen-xl px-4 pb-1.5 font-mono text-[9px] leading-relaxed tracking-[0.05em] text-[#737373]">
        {markets.attribution[locale]}
        <span className="mx-2" aria-hidden="true">
          &middot;
        </span>
        <span className="font-bold uppercase text-[#525252]">{markets.disclaimer[locale]}</span>
      </p>
    </section>
  );
}
