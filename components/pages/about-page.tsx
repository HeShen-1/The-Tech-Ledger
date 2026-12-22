import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { bilingualAlternates } from "@/lib/hreflang";
import { localizedHref, type Locale } from "@/lib/i18n";
import { getPageCopy } from "@/lib/page-copy";

export function aboutMetadata(locale: Locale): Metadata {
  const { title, description } = getPageCopy(locale).aboutMeta;
  return {
    title,
    description,
    alternates: bilingualAlternates(locale, "/about"),
  };
}

export default function AboutPage({ locale }: { locale: Locale }) {
  const copy = getPageCopy(locale).about;

  return (
    <main className="mx-auto max-w-screen-xl px-4 py-28">
      {/* ===== Section 1: Masthead ===== */}
      <section className="mb-20">
        <p className="mb-4 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
          {copy.mastheadEyebrow}
        </p>
        <h1 className="mb-4 font-serif text-4xl font-black text-[#111111] sm:text-5xl lg:text-6xl">
          {copy.title}
        </h1>
        <p
          className={`max-w-xl font-body text-lg leading-relaxed text-[#525252] ${
            locale === "en" ? "italic" : ""
          }`}
        >
          {copy.tagline}
        </p>
        <div className="mt-6 flex items-center gap-3">
          <div className="h-px w-12 bg-[#CC0000]" />
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#737373]">
            {copy.established}
          </span>
        </div>
      </section>

      {/* ===== Section 2: Brand landing ===== */}
      <section className="mb-20 border-y-2 border-[#111111] py-12">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div>
            <p className="mb-4 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
              {copy.brandEyebrow}
            </p>
            <h2 className="max-w-2xl font-serif text-4xl font-black leading-[1.08] tracking-tight text-[#111111] sm:text-5xl">
              {copy.brandHeadlineLine1}
              <span
                className={`mt-1 block w-fit ${copy.brandItalicSecondLine ? "italic" : ""}`}
                style={{ borderBottom: "3px solid #CC0000", paddingBottom: "0.06em" }}
              >
                {copy.brandHeadlineLine2}
              </span>
            </h2>
            <p className="mt-6 max-w-xl font-body text-base leading-relaxed text-[#525252]">
              {copy.brandLead}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href={localizedHref(locale, "/")}
                className="inline-flex min-h-[44px] items-center border border-[#111111] bg-[#111111] px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#F9F9F7] transition-colors duration-200 hover:bg-[#F9F9F7] hover:text-[#111111] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
              >
                {copy.ctaToday}
              </Link>
              <Link
                href={localizedHref(locale, "/news")}
                className="inline-flex min-h-[44px] items-center border border-[#111111] px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#111111] transition-colors duration-200 hover:bg-[#F5F5F5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
              >
                {copy.ctaArchive}
              </Link>
              <Link
                href={localizedHref(locale, "/reports")}
                className="inline-flex min-h-[44px] items-center border border-[#111111] px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#111111] transition-colors duration-200 hover:bg-[#F5F5F5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
              >
                {copy.ctaReports}
              </Link>
            </div>
          </div>

          <aside className="self-start border border-[#111111] bg-[#F9F9F7]">
            <div className="border-b border-[#111111] px-5 py-3">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#111111]">
                {copy.briefHeading}
              </p>
            </div>
            <dl>
              {copy.briefRows.map(([term, detail]) => (
                <div
                  key={term}
                  className="flex items-baseline justify-between gap-4 border-b border-[#E5E5E0] px-5 py-3 last:border-b-0"
                >
                  <dt className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#737373]">
                    {term}
                  </dt>
                  <dd className="text-right font-serif text-sm font-bold text-[#111111]">
                    {detail}
                  </dd>
                </div>
              ))}
            </dl>
          </aside>
        </div>
      </section>

      {/* ===== Section 3: Mission ===== */}
      <section className="mb-20">
        <p className="mb-6 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
          {copy.missionEyebrow}
        </p>
        <div className="max-w-3xl space-y-5 font-body text-base leading-relaxed text-[#525252]">
          <p>
            {copy.missionDropCap && (
              <span className="float-left mr-3 font-serif text-7xl font-black leading-[0.7] text-[#111111]">
                {copy.missionDropCap}
              </span>
            )}
            {copy.missionLead}
          </p>
          <p>
            {copy.missionParagraph2Prefix}
            <strong className="font-bold text-[#111111]">{copy.missionParagraph2Strong}</strong>
            {copy.missionParagraph2Suffix}
          </p>
          <p>{copy.missionParagraph3}</p>
        </div>
      </section>

      {/* ===== Section 4: How It Works ===== */}
      <section className="mb-20">
        <p className="mb-6 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
          {copy.howEyebrow}
        </p>
        <div className="space-y-6">
          <p className="max-w-3xl font-body text-base leading-relaxed text-[#525252]">
            {copy.howIntro}
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            {copy.howSteps.map((s) => (
              <div key={s.step} className="border border-[#111111] p-5">
                <span className="font-mono text-[10px] font-bold text-[#737373]">
                  {copy.howStepPrefix} {s.step}
                </span>
                <h3 className="mt-1 font-serif text-lg font-black text-[#111111]">{s.title}</h3>
                <p className="mt-2 font-body text-sm leading-relaxed text-[#525252]">{s.desc}</p>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-3 pt-4">
            <div className="h-px flex-1 bg-[#E5E5E0]" />
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#737373]">
              {copy.howDivider}
            </span>
            <div className="h-px flex-1 bg-[#E5E5E0]" />
          </div>
          <p className="max-w-3xl font-body text-sm leading-relaxed text-[#525252]">
            {copy.howFootnote}
          </p>
        </div>
      </section>

      {/* ===== Section 5: The Stack ===== */}
      <section className="mb-20">
        <p className="mb-6 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
          {copy.stackEyebrow}
        </p>
        <div className="grid gap-0 border-l border-t border-[#111111] sm:grid-cols-2 lg:grid-cols-4">
          {copy.stackItems.map((item) => (
            <a
              key={item.name}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group border-b border-r border-[#111111] p-5 transition-[transform,box-shadow,background-color] duration-200 hover:bg-[#F5F5F5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#111111]"
            >
              <div className="flex items-start justify-between">
                <h3 className="font-serif text-sm font-black text-[#111111]">{item.name}</h3>
                <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-[#CC0000] opacity-0 transition-opacity group-hover:opacity-100" />
              </div>
              <p className="mt-1.5 font-mono text-[10px] leading-relaxed text-[#737373]">
                {item.role}
              </p>
            </a>
          ))}
        </div>
      </section>

      {/* ===== Section 6: Edition ===== */}
      <section className="border-t-4 border-[#111111] pt-10">
        <p className="mb-6 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#737373]">
          {copy.editionEyebrow}
        </p>
        <div className="mx-auto max-w-2xl space-y-3 text-center font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
          <p>
            <span className="font-bold text-[#111111]">{copy.editionVol}</span> &middot;{" "}
            {copy.editionVolRest}
          </p>
          <p>
            <span className="font-bold text-[#111111]">{copy.editionPublisherLabel}</span> &middot;{" "}
            {copy.editionPublisherValue}
          </p>
          <p>
            <span className="font-bold text-[#111111]">{copy.editionEditorLabel}</span> &middot;{" "}
            {copy.editionEditorValue}
          </p>
          <p className="pt-2 normal-case tracking-normal text-[#525252]">
            {copy.editionSourcePrefix}
            <a
              href="https://github.com/HeShen-1/The-Tech-Ledger"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#111111] underline underline-offset-4 transition-colors hover:text-[#CC0000]"
            >
              {copy.editionSourceLinkLabel}
            </a>
            {copy.editionSourceSuffix} {copy.editionDesignNote}
          </p>
        </div>
      </section>

      <Link
        href={localizedHref(locale, "/")}
        className="mt-12 inline-flex min-h-[44px] items-center gap-2 border border-[#111111] bg-[#111111] px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#F9F9F7] transition-all duration-200 hover:bg-[#F9F9F7] hover:text-[#111111]"
      >
        {copy.backCta}
      </Link>
    </main>
  );
}
