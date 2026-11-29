import type { Metadata } from "next";
import Link from "next/link";
import ReleasesTimeline from "@/components/releases-timeline";
import { bilingualAlternates } from "@/lib/hreflang";
import { localizedHref, type Locale } from "@/lib/i18n";
import { getPageCopy } from "@/lib/page-copy";
import { getReleases, getReleaseStats } from "@/lib/releases";
import { groupReleasesByYear } from "@/lib/releases/schema";

export function releasesMetadata(locale: Locale): Metadata {
  const { releases } = getPageCopy(locale);
  return {
    title: releases.metaTitle,
    description: releases.metaDescription,
    alternates: bilingualAlternates(locale, "/releases"),
  };
}

/**
 * The Releases archive: a chronological timeline of Model Releases, grouped by
 * year with anchors, filtered by lab through `?lab=`. Everything is rendered from
 * the in-repo dataset at build time, so the page is static — the filter is the only
 * client-side behaviour.
 */
export default function ReleasesPage({ locale }: { locale: Locale }) {
  const copy = getPageCopy(locale).releases;
  const entries = getReleases();
  const groups = groupReleasesByYear(entries);
  const stats = getReleaseStats(entries);

  return (
    <main className="mx-auto max-w-screen-xl px-4 py-28">
      <p className="mb-4 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
        {copy.eyebrow}
      </p>
      <h1 className="mb-4 font-serif text-4xl font-black text-[#111111] sm:text-5xl">{copy.title}</h1>
      <p className="mb-6 max-w-2xl font-body text-base leading-relaxed text-[#525252]">{copy.intro}</p>

      <div className="mb-10 flex flex-wrap items-baseline gap-x-4 gap-y-2 border-y border-[#111111] py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#737373]">
        <span>
          {stats.total === 0
            ? copy.emptyArchive
            : copy.stats(stats.total, stats.labs, stats.earliest, stats.latest)}
        </span>
        {stats.total > 0 && (
          <>
            <span aria-hidden="true">&middot;</span>
            <span>{copy.openWeightsStat(stats.openWeights, stats.total)}</span>
          </>
        )}
      </div>

      {entries.length === 0 ? (
        <p className="border border-[#111111] px-4 py-16 text-center font-serif text-base italic text-[#737373]">
          {copy.emptyArchive}
        </p>
      ) : (
        <ReleasesTimeline groups={groups} locale={locale} copy={copy.timeline} />
      )}

      <Link
        href={localizedHref(locale, "/")}
        className="mt-6 inline-flex min-h-[44px] items-center border border-[#111111] bg-[#111111] px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#F9F9F7] transition-all duration-200 hover:bg-[#F9F9F7] hover:text-[#111111] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
      >
        {copy.backHome}
      </Link>
    </main>
  );
}
