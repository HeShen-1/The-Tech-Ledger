import { formatPrice, formatSignedPercent, moveColor } from "@/lib/format";
import type { MarketsResponse } from "@/lib/types";

/**
 * Market-index marquee. It scrolls index moves instead of the retired
 * source-count ticker; hovering pauses it, and `prefers-reduced-motion` turns
 * the animation off entirely (the first copy stays readable and static).
 *
 * A failed feed hides the ticker — no error bar.
 */
export default function MarketTicker({
  markets,
  label,
}: {
  markets: MarketsResponse;
  label: string;
}) {
  if (!markets.healthy || markets.indices.length === 0) return null;

  const strip = (duplicate: boolean) => (
    <div
      className="flex shrink-0 items-center gap-8 pr-8"
      aria-hidden={duplicate ? "true" : undefined}
    >
      {markets.indices.map((index) => (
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
      ))}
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
        <div className="min-w-0 flex-1 overflow-hidden">
          <div className="flex w-max animate-ticker-scroll group-hover/ticker:[animation-play-state:paused] motion-reduce:animate-none">
            {strip(false)}
            {strip(true)}
          </div>
        </div>
      </div>
    </section>
  );
}
