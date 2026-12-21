import Link from "next/link";
import { MarketCaptureTime } from "@/components/market-ticker";
import type { Locale } from "@/lib/i18n";
import type { MarketsCopy } from "@/lib/page-copy";
import { formatHeat, formatPrice, formatSignedPercent, moveColor } from "@/lib/format";
import type { MarketsResponse } from "@/lib/types";

export function MarketIndexQuotes({ indices }: { indices: MarketsResponse["indices"] }) {
  return (
    <ul className="mt-3 grid grid-cols-3 gap-3">
      {indices.map((index) => (
        <li key={index.code}>
          <a
            href={index.quoteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group block min-h-[44px] border border-transparent p-1.5 -m-1.5 transition-colors duration-200 hover:border-[#111111] hover:bg-[#F5F5F5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
          >
            <span className="block font-serif text-xs font-bold leading-tight text-[#111111] underline-offset-4 transition-colors duration-200 group-hover:text-[#CC0000] group-hover:underline">
              {index.name}
            </span>
            <span className="mt-1 block font-mono text-sm font-bold text-[#111111]">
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
      ))}
    </ul>
  );
}

/**
 * The compact Markets strip: three index quotes plus the top AI-chain hot
 * names. Factual fields only, each row linking to its quote page, with the
 * feed's attribution and "not investment advice" disclaimer always visible.
 *
 * Each available feed is shown on its own when the other feed is missing.
 */
export default function MarketsStrip({
  markets,
  copy,
  viewAllHref,
  locale,
}: {
  markets: MarketsResponse;
  copy: MarketsCopy;
  viewAllHref: string;
  locale: Locale;
}) {
  const hasIndices = markets.indices.length > 0;
  const hot = markets.hot.slice(0, 5);
  if (!hasIndices && hot.length === 0) return null;

  return (
    <section id="markets" aria-labelledby="markets-heading" className="mx-auto max-w-screen-xl px-4 pt-14">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-[#111111] pb-2">
        <h2
          id="markets-heading"
          className="font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#737373]"
        >
          {copy.heading}
        </h2>
        {markets.stale && <MarketCaptureTime updatedAt={markets.updatedAt} locale={locale} />}
        <Link
          href={viewAllHref}
          className="font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-[#111111] underline-offset-4 transition-colors duration-200 hover:text-[#CC0000] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
        >
          {copy.viewAll}
        </Link>
      </div>

      <div className={`grid border-l border-t border-[#111111] ${hasIndices && hot.length > 0 ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]" : ""}`}>
        {hasIndices && (
          <div className="border-b border-r border-[#111111] p-4">
            <p className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#737373]">
              {copy.indicesHeading}
            </p>
            <MarketIndexQuotes indices={markets.indices} />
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
