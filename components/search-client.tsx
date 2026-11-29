"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { SearchDoc } from "@/lib/search";

const MAX_RESULTS = 50;

export function SearchClient({ docs }: { docs: SearchDoc[] }) {
  const [query, setQuery] = useState("");

  const terms = useMemo(
    () => query.trim().toLowerCase().split(/\s+/).filter(Boolean),
    [query],
  );

  const results = useMemo(() => {
    if (terms.length === 0) return [];
    return docs
      .filter((doc) => {
        const haystack = `${doc.title} ${doc.excerpt} ${doc.sourceName} ${doc.topics.join(" ")}`.toLowerCase();
        return terms.every((term) => haystack.includes(term));
      })
      .slice(0, MAX_RESULTS);
  }, [docs, terms]);

  const searched = terms.length > 0;

  return (
    <div>
      <label htmlFor="search-input" className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#737373]">
        Query
      </label>
      <input
        id="search-input"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="模型、芯片、具身智能…"
        autoComplete="off"
        className="w-full border-b-2 border-[#111111] bg-transparent px-3 py-3 font-serif text-lg text-[#111111] placeholder:text-[#A3A3A3] focus:bg-[#F0F0F0] focus:outline-none"
      />

      <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
        {searched
          ? `${results.length}${results.length === MAX_RESULTS ? "+" : ""} 条命中 · 共索引 ${docs.length} 条`
          : `索引 ${docs.length} 条，覆盖全部已刊发期数`}
      </p>

      {searched && results.length === 0 && (
        <div className="mt-8 border border-[#111111] py-16 text-center">
          <p className="font-serif text-lg italic text-[#737373]">没有匹配的条目。换个词试试。</p>
        </div>
      )}

      {results.length > 0 && (
        <ol className="mt-6">
          {results.map((doc) => (
            <li key={`${doc.date}-${doc.n}`} className="border-b border-[#E5E5E0] py-4">
              <div className="mb-1 flex flex-wrap items-baseline gap-x-3 font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
                <time dateTime={doc.date}>{doc.date}</time>
                <span>#{String(doc.n).padStart(2, "0")}</span>
                <span>{doc.sourceName}</span>
              </div>
              <Link
                href={`/digest/${doc.date}/${doc.n}`}
                className="font-serif text-lg font-bold leading-snug text-[#111111] underline decoration-transparent underline-offset-4 transition-colors hover:text-[#CC0000] hover:decoration-[#CC0000]"
              >
                {doc.title}
              </Link>
              <p className="mt-1 line-clamp-2 font-body text-sm leading-relaxed text-[#525252]">{doc.excerpt}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
