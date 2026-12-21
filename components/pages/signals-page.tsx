import type { Metadata } from "next";
import Link from "next/link";
import { SignalSourceHealth } from "@/components/signal-source-health";
import { SignalsTabs } from "@/components/signals-tabs";
import { getTrending } from "@/lib/aggregator";
import { formatAge, formatUtcTime } from "@/lib/format";
import { bilingualAlternates } from "@/lib/hreflang";
import { localizedHref, type Locale } from "@/lib/i18n";
import { getMarkets } from "@/lib/markets";
import { getPageCopy, type SignalsTabsCopy } from "@/lib/page-copy";
import { renderTime } from "@/lib/render-time";
import { getSourceStatuses } from "@/lib/sources";

export function signalsMetadata(locale: Locale): Metadata {
  const { signals } = getPageCopy(locale);
  return {
    title: signals.metaTitle,
    description: signals.metaDescription,
    alternates: bilingualAlternates(locale, "/signals"),
  };
}

/**
 * The complete Wire: every cached Signal, grouped by Source in the All view,
 * with the Markets table on its own tab. Last-updated stamps and per-Source
 * health are always visible, so a missing Source reads as "failed", never as
 * "nothing happened".
 */
export default async function SignalsPage({ locale }: { locale: Locale }) {
  const copy = getPageCopy(locale).signals;
  const [trending, markets] = await Promise.all([getTrending(), getMarkets()]);
  // 本轮的真实 runs 直接交给共享映射，不在页面里重写一遍 SourceStatus。
  const health = await getSourceStatuses(trending.sources);

  const now = renderTime();
  const ages: Record<string, string> = {};
  for (const signal of trending.signals) {
    ages[signal.id] = formatAge(signal.timestamp, now, locale);
  }

  const tabsCopy: SignalsTabsCopy = {
    tabs: copy.tabs,
    groups: copy.groups,
    allHeading: copy.allHeading,
    signalCountLabel: copy.signalCountLabel,
    marketCountLabel: copy.marketCountLabel,
    techStockCountLabel: copy.techStockCountLabel,
    emptyAll: copy.emptyAll,
    emptySource: copy.emptySource,
    marketsUnavailable: copy.marketsUnavailable,
    marketsHeading: copy.marketsHeading,
    techStocksHeading: copy.techStocksHeading,
    techColumns: copy.techColumns,
    marketColumns: copy.marketColumns,
    quoteLabel: copy.quoteLabel,
  };

  const wireUpdated = trending.cachedAt ? formatUtcTime(trending.cachedAt) : "—";
  const marketsUpdated = markets.healthy ? formatUtcTime(markets.updatedAt) : "—";

  return (
    <main className="mx-auto max-w-screen-xl px-4 py-28">
      <p className="mb-4 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
        {copy.eyebrow}
      </p>
      <h1 className="mb-4 font-serif text-4xl font-black text-[#111111] sm:text-5xl">{copy.title}</h1>
      <p className="mb-6 max-w-2xl font-body text-base leading-relaxed text-[#525252]">{copy.intro}</p>

      <div className="mb-10 flex flex-wrap items-baseline gap-x-4 gap-y-2 border-y border-[#111111] py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#737373]">
        <span>
          {trending.signals.length} {copy.signalCountLabel}
        </span>
        <span aria-hidden="true">&middot;</span>
        <span>{copy.updated(wireUpdated, marketsUpdated)}</span>
        {trending.stale && (
          <span className="border border-[#CC0000] px-1.5 py-0.5 font-bold text-[#CC0000]">
            {copy.stale}
          </span>
        )}
      </div>

      <section aria-labelledby="source-health-heading" className="mb-12">
        <h2
          id="source-health-heading"
          className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-[#737373]"
        >
          {copy.healthHeading}
        </h2>
        <SignalSourceHealth
          sources={health}
          feed={{
            healthy: markets.healthy,
            count: markets.indices.length + (markets.techStocks?.length ?? 0) + markets.hot.length,
          }}
          copy={{
            heading: copy.feedHeading,
            healthy: copy.feedHealthy,
            unhealthy: copy.feedUnhealthy,
            statusLabels: copy.statusLabels,
            namesLabel: copy.marketCountLabel,
          }}
        />
      </section>

      <SignalsTabs
        signals={trending.signals}
        ages={ages}
        markets={markets}
        copy={tabsCopy}
        locale={locale}
      />

      <Link
        href={localizedHref(locale, "/")}
        className="mt-12 inline-flex min-h-[44px] items-center border border-[#111111] bg-[#111111] px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#F9F9F7] transition-all duration-200 hover:bg-[#F9F9F7] hover:text-[#111111] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
      >
        {copy.backHome}
      </Link>
    </main>
  );
}
