import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, FileText, Flame, Github, LineChart, TrendingUp } from "lucide-react";
import { bilingualAlternates } from "@/lib/hreflang";
import { localizedHref, type Locale } from "@/lib/i18n";

export function apiMetadata(locale: Locale): Metadata {
  return {
    title: "API — The Tech Ledger",
    description:
      "The public endpoints behind The Wire and Markets: GitHub Trending, arXiv, Hugging Face, THS and Eastmoney.",
    alternates: bilingualAlternates(locale, "/api"),
  };
}

/**
 * The five endpoints the site reads. The Wire Sources are named in English in
 * both editions; the two Chinese market vendors keep their local name on the
 * Chinese page and an English name on `/en`, where no Chinese UI copy is allowed.
 */
function sourceEntries(locale: Locale) {
  const zh = locale === "zh";
  return [
    {
      name: "GitHub Trending",
      role: "The Wire · code",
      description:
        "Parsed from the server-rendered HTML of github.com/trending (daily). The metric is stars gained today; no API key or paid crawler is involved.",
      url: "https://github.com/trending",
      endpoint: "github.com/trending",
      icon: Github,
    },
    {
      name: "arXiv",
      role: "The Wire · research",
      description:
        "Recent cs.AI / cs.LG / cs.CL submissions from arXiv's official export API (Atom XML), newest first. Papers link to their abstract page, never to a listing.",
      url: "https://info.arxiv.org/help/api/index.html",
      endpoint: "export.arxiv.org/api/query",
      icon: FileText,
    },
    {
      name: "Hugging Face",
      role: "The Wire · models",
      description:
        "Public models API sorted by trendingScore. The metric is the model's trending score; downloads and likes are shown as factual context.",
      url: "https://huggingface.co/models",
      endpoint: "huggingface.co/api/models",
      icon: Flame,
    },
    {
      name: zh ? "同花顺 THS" : "THS",
      role: "Markets · AI-chain names",
      description: zh
        ? "Public hot list, filtered through a concept-tag allow-list kept as content. Only factual fields (name, code, change, heat, concept tags) are published — never vendor commentary."
        : "Public hot list (Tonghuashun), filtered through a concept-tag allow-list kept as content. Only factual fields — name, code, change, heat, concept tags — are published; vendor commentary is never republished.",
      url: "https://eq.10jqka.com.cn/",
      endpoint: "dq.10jqka.com.cn (unofficial)",
      icon: TrendingUp,
    },
    {
      name: zh ? "东方财富 Eastmoney" : "Eastmoney",
      role: "Markets · index quotes",
      description: zh
        ? "Public index quotes for 上证指数, 深证成指 and 创业板指. Values are shown as received, attributed, with a not-investment-advice disclaimer."
        : "Public index quotes for the Shanghai Composite, Shenzhen Component and ChiNext. Values are shown as received, attributed, with a not-investment-advice disclaimer.",
      url: "https://quote.eastmoney.com/",
      endpoint: "push2.eastmoney.com (unofficial)",
      icon: LineChart,
    },
  ];
}

export default function ApiPage({ locale }: { locale: Locale }) {
  const sources = sourceEntries(locale);
  return (
    <main className="mx-auto max-w-screen-xl px-4 py-28">
      <p className="mb-4 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
        Infrastructure
      </p>
      <h1 className="mb-4 font-serif text-4xl font-black text-[#111111] sm:text-5xl">
        Data Sources
      </h1>
      <p className="mb-12 max-w-2xl font-body text-base leading-relaxed text-[#525252]">
        The Tech Ledger reads five public endpoints: three zero-key Sources for The Wire, and two
        market feeds for Markets. No paid general-purpose search API sits in the pipeline.
      </p>

      <div className="grid gap-0 border-l border-t border-[#111111] sm:grid-cols-2 lg:grid-cols-3">
        {sources.map((source) => (
          <div key={source.name} className="border-b border-r border-[#111111] bg-[#F9F9F7] p-6">
            <source.icon className="mb-4 h-7 w-7 text-[#111111]" strokeWidth={1.5} aria-hidden="true" />
            <p className="mb-2 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#CC0000]">
              {source.role}
            </p>
            <h2 className="mb-2 font-serif text-xl font-black text-[#111111]">{source.name}</h2>
            <p className="mb-4 font-body text-sm leading-relaxed text-[#525252]">{source.description}</p>
            <p className="mb-3 font-mono text-[9px] uppercase tracking-[0.12em] text-[#737373]">
              {source.endpoint}
            </p>
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[#CC0000] transition-colors hover:text-[#111111] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
            >
              {source.url.replace("https://", "").replace(/\/$/, "")}
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
        ))}
      </div>

      <div className="mt-16 border-t-2 border-[#111111] pt-8">
        <p className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#737373]">
          Developer API
        </p>
        <p className="mb-4 max-w-2xl font-body text-sm leading-relaxed text-[#525252]">
          The aggregated Wire is available at{" "}
          <code className="border border-[#E5E5E0] bg-[#F5F5F5] px-1.5 py-0.5 font-mono text-xs text-[#111111]">
            /api/trending
          </code>
          ; per-Source health at{" "}
          <code className="border border-[#E5E5E0] bg-[#F5F5F5] px-1.5 py-0.5 font-mono text-xs text-[#111111]">
            /api/sources
          </code>
          ; the market feed at{" "}
          <code className="border border-[#E5E5E0] bg-[#F5F5F5] px-1.5 py-0.5 font-mono text-xs text-[#111111]">
            /api/markets
          </code>
          . Send{" "}
          <code className="border border-[#E5E5E0] bg-[#F5F5F5] px-1.5 py-0.5 font-mono text-xs text-[#111111]">
            x-refresh-token
          </code>{" "}
          (or{" "}
          <code className="border border-[#E5E5E0] bg-[#F5F5F5] px-1.5 py-0.5 font-mono text-xs text-[#111111]">
            ?refresh=
          </code>
          ) to rebuild the Wire on demand.
        </p>
        <p className="max-w-2xl font-body text-sm leading-relaxed text-[#525252]">
          Firecrawl, Tavily and Exa are no longer called by any code path. Their keys stay
          provisioned and documented as reserved for later evaluation.
        </p>
      </div>

      <Link
        href={localizedHref(locale, "/")}
        className="mt-8 inline-flex min-h-[44px] items-center border border-[#111111] bg-[#111111] px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#F9F9F7] transition-all duration-200 hover:bg-[#F9F9F7] hover:text-[#111111] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
      >
        &larr; Back to the Ledger
      </Link>
    </main>
  );
}
