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

const stackItems = [
  { name: "Next.js 16", role: "Framework — SSR, API Routes, App Router", url: "https://nextjs.org" },
  { name: "Tailwind CSS", role: "Styling — utility-first design tokens", url: "https://tailwindcss.com" },
  { name: "Framer Motion", role: "Animation — staggered entry, spring physics", url: "https://framer.com/motion" },
  { name: "Cloudflare Workers", role: "Runtime — edge SSR and API routes via OpenNext", url: "https://workers.cloudflare.com" },
  { name: "Cloudflare Workers KV", role: "Caching — hourly Wire and Markets windows", url: "https://developers.cloudflare.com/kv/" },
  { name: "DeepSeek", role: "Editorial — daily, weekly and monthly reports", url: "https://www.deepseek.com" },
  { name: "Public endpoints", role: "Data — GitHub, arXiv, Hugging Face, THS, Eastmoney", url: "https://news.riverkits.com/api" },
  { name: "Lucide", role: "Icons — sharp, minimal, consistent", url: "https://lucide.dev" },
];

export default function AboutPage({ locale }: { locale: Locale }) {
  return (
    <main className="mx-auto max-w-screen-xl px-4 py-28">
      {/* ===== Section 1: Masthead ===== */}
      <section className="mb-20">
        <p className="mb-4 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
          The Masthead
        </p>
        <h1 className="mb-4 font-serif text-4xl font-black text-[#111111] sm:text-5xl lg:text-6xl">
          About The Tech Ledger
        </h1>
        <p className="max-w-xl font-body text-lg italic leading-relaxed text-[#525252]">
          &ldquo;All the Tech That&rsquo;s Fit to Print.&rdquo;
        </p>
        <div className="mt-6 flex items-center gap-3">
          <div className="h-px w-12 bg-[#CC0000]" />
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#737373]">
            Est. June 2026 &middot; Digital Edition
          </span>
        </div>
      </section>

      {/* ===== Section 2: Brand landing ===== */}
      <section className="mb-20 border-y-2 border-[#111111] py-12">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div>
            <p className="mb-4 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
              The Brand
            </p>
            <h2 className="max-w-2xl font-serif text-4xl font-black leading-[1.02] tracking-tight text-[#111111] sm:text-5xl">
              One edition a day.
              <span
                className="mt-1 block w-fit italic"
                style={{ borderBottom: "3px solid #CC0000", paddingBottom: "0.04em" }}
              >
                No infinite scroll.
              </span>
            </h2>
            <p className="mt-6 max-w-xl font-body text-base leading-relaxed text-[#525252]">
              The Tech Ledger is a daily broadsheet for the technology industry: a ranked front page, one
              curated AI digest issue, and the reports that connect them. Everything is edited, dated and
              attributed — so you can close the tab knowing what was worth your attention today.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href={localizedHref(locale, "/")}
                className="inline-flex min-h-[44px] items-center border border-[#111111] bg-[#111111] px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#F9F9F7] transition-colors duration-200 hover:bg-[#F9F9F7] hover:text-[#111111] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
              >
                Today&rsquo;s edition &rarr;
              </Link>
              <Link
                href={localizedHref(locale, "/news")}
                className="inline-flex min-h-[44px] items-center border border-[#111111] px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#111111] transition-colors duration-200 hover:bg-[#F5F5F5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
              >
                Browse the archive
              </Link>
              <Link
                href={localizedHref(locale, "/reports")}
                className="inline-flex min-h-[44px] items-center border border-[#111111] px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#111111] transition-colors duration-200 hover:bg-[#F5F5F5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
              >
                Open the reports
              </Link>
            </div>
          </div>

          <aside className="self-start border border-[#111111] bg-[#F9F9F7]">
            <div className="border-b border-[#111111] px-5 py-3">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#111111]">
                The Ledger, in brief
              </p>
            </div>
            <dl>
              {[
                ["Cadence", "Daily edition"],
                ["Digest", "One curated AI issue"],
                ["Reports", "Publish-triggered snapshots"],
                ["Archive", "All published issues"],
                ["Edition", "Vol. I · Digital"],
              ].map(([term, detail]) => (
                <div
                  key={term}
                  className="flex items-baseline justify-between gap-4 border-b border-[#E5E5E0] px-5 py-3 last:border-b-0"
                >
                  <dt className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#737373]">{term}</dt>
                  <dd className="text-right font-serif text-sm font-bold text-[#111111]">{detail}</dd>
                </div>
              ))}
            </dl>
          </aside>
        </div>
      </section>

      {/* ===== Section 3: Mission ===== */}
      <section className="mb-20">
        <p className="mb-6 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
          The Mission
        </p>
        <div className="space-y-5 font-body text-base leading-relaxed text-[#525252]">
          <p>
            <span className="float-left mr-3 font-serif text-7xl font-black leading-[0.7] text-[#111111]">T</span>
            he technology landscape moves fast. Every day, thousands of repositories star on GitHub,
            new models climb Hugging Face, and breakthrough papers land on arXiv. But keeping up means
            checking a dozen tabs, filtering noise, and still missing what matters.
          </p>
          <p>
            <strong className="font-bold text-[#111111]">The Tech Ledger</strong> solves this. It is a single page that
            aggregates trending signals from the most important sources in software engineering and AI research, then
            presents them with the clarity and hierarchy of a well-edited newspaper. No infinite scroll. No algorithmic
            feed. No dark patterns. Just ink and paper, rendered in pixels.
          </p>
          <p>
            Built as a demonstration of full-stack capability — from API integration and caching strategy to typographic
            design and animation — The Tech Ledger is equal parts engineering portfolio and daily utility.
          </p>
        </div>
      </section>

      {/* ===== Section 4: How It Works ===== */}
      <section className="mb-20">
        <p className="mb-6 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
          How It Works
        </p>
        <div className="space-y-6">
          <p className="font-body text-base leading-relaxed text-[#525252]">
            Once an hour, the pipeline reads three public platform endpoints in parallel to gather the latest signals:
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { step: "01", title: "Read", desc: "GitHub Trending HTML, the arXiv export API and Hugging Face's models API are parsed by one adapter each.", color: "#111111" },
              { step: "02", title: "Rank", desc: "Each Source is normalised within itself, then compared across Sources with a half-life time decay.", color: "#111111" },
              { step: "03", title: "Edit", desc: "The Wire and Markets become the front page; the Report editorial is written on Publish.", color: "#CC0000" },
            ].map((s) => (
              <div key={s.step} className="border border-[#111111] p-5">
                <span className="font-mono text-[10px] font-bold text-[#737373]">STEP {s.step}</span>
                <h3 className="mt-1 font-serif text-lg font-black text-[#111111]">{s.title}</h3>
                <p className="mt-2 font-body text-sm leading-relaxed text-[#525252]">{s.desc}</p>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-3 pt-4">
            <div className="flex-1 h-px bg-[#E5E5E0]" />
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#737373]">Deduplicate &amp; Rank</span>
            <div className="flex-1 h-px bg-[#E5E5E0]" />
          </div>
          <p className="font-body text-sm leading-relaxed text-[#525252]">
            Duplicate stories across sources are merged by URL normalization and title similarity. Results are ranked
            by a composite score with exponential time decay — fresher signals surface to the top. The Wire and Markets
            are cached in Cloudflare Workers KV on an hourly UTC window, so upstreams are hit once an hour while repeat visits stay instant.
          </p>
        </div>
      </section>

      {/* ===== Section 5: The Stack ===== */}
      <section className="mb-20">
        <p className="mb-6 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
          The Stack
        </p>
        <div className="grid gap-0 border-l border-t border-[#111111] sm:grid-cols-2 lg:grid-cols-4">
          {stackItems.map((item) => (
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
              <p className="mt-1.5 font-mono text-[10px] leading-relaxed text-[#737373]">{item.role}</p>
            </a>
          ))}
        </div>
      </section>

      {/* ===== Section 6: Edition ===== */}
      <section className="border-t-4 border-[#111111] pt-10">
        <p className="mb-6 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#737373]">
          Edition
        </p>
        <div className="mx-auto max-w-2xl space-y-3 text-center font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
          <p>
            <span className="text-[#111111] font-bold">Vol. I</span> &middot; Printed in Digital &middot; Est. June 2026
          </p>
          <p>
            <span className="text-[#111111] font-bold">Publisher</span> &middot; The Tech Ledger Press
          </p>
          <p>
            <span className="text-[#111111] font-bold">Editor-in-Chief</span> &middot; He Wenwan
          </p>
          <p className="pt-2 text-[#525252] normal-case tracking-normal">
            Built as an open-source portfolio project. All source code available on request.
            Designed in the Newsprint tradition — zero radius, sharp geometry, visible grid lines,
            and typographic hierarchy inspired by the golden age of print journalism.
          </p>
        </div>
      </section>

      <Link
        href={localizedHref(locale, "/")}
        className="mt-12 inline-flex items-center gap-2 border border-[#111111] bg-[#111111] px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#F9F9F7] transition-all duration-200 hover:bg-[#F9F9F7] hover:text-[#111111] min-h-[44px]"
      >
        &larr; Back to the Ledger
      </Link>
    </main>
  );
}
