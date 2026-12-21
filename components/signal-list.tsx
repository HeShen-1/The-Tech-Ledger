"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useState } from "react";
import type { Signal, SourceStatus } from "@/lib/types";
import { SignalCard } from "./signal-card";
import { SourceBreakdown } from "./source-breakdown";

type SourceFilter = "all" | Signal["source"];

const tabs: { key: SourceFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "github", label: "GitHub" },
  { key: "arxiv", label: "arXiv" },
  { key: "huggingface", label: "Hugging Face" },
];

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05 } },
};

const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.16, 1, 0.3, 1] } },
};

const staticVariants = {
  hidden: {},
  show: {},
};

export function SignalList({
  signals,
  sources,
  ages,
}: {
  signals: Signal[];
  sources: SourceStatus[];
  ages?: Record<string, string>;
}) {
  const [filter, setFilter] = useState<SourceFilter>("all");
  const prefersReducedMotion = useReducedMotion();
  const filtered = filter === "all" ? signals : signals.filter((s) => s.source === filter);

  if (signals.length === 0) {
    return (
      <section id="trending" className="mx-auto max-w-screen-xl px-4 py-16">
        <div className="border border-[#111111] py-16 text-center">
          <p className="font-serif text-lg italic text-[#737373]">
            No signals detected. The presses are quiet.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section id="trending" className="mx-auto max-w-screen-xl px-4 py-8">
      {/* Section header */}
      <div className="mb-6 border-b-4 border-[#111111] pb-3">
        <h2 className="font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#737373]">
          The Wire
        </h2>
      </div>

      {/* Signal count */}
      <p className="mb-4 font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
        {signals.length} signals across {new Set(signals.map((s) => s.source)).size} sources
      </p>

      {/* Source tabs */}
      <div className="mb-6 flex flex-wrap gap-1" role="group" aria-label="Filter signals by source">
        {tabs.map((t) => {
          const active = filter === t.key;
          const count = t.key === "all" ? signals.length : signals.filter((s) => s.source === t.key).length;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setFilter(t.key)}
              aria-pressed={active}
              className={`inline-flex min-h-[44px] items-center gap-1.5 border px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.15em] transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]
                ${active
                  ? "border-[#111111] bg-[#111111] text-[#F9F9F7]"
                  : "border-[#E5E5E0] bg-transparent text-[#737373] hover:border-[#111111] hover:text-[#111111]"
                }`}
            >
              {t.label}
              <span className={active ? "text-[#E5E5E0]" : "text-[#737373]"}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Signal cards */}
      <motion.div
        variants={prefersReducedMotion ? staticVariants : container}
        initial={prefersReducedMotion ? false : "hidden"}
        animate="show"
        key={filter}
      >
        {filtered.slice(0, 10).map((signal, i) => (
          <motion.div key={signal.id} variants={prefersReducedMotion ? staticVariants : item}>
            <SignalCard signal={signal} index={i} age={ages?.[signal.id]} />
          </motion.div>
        ))}
        {filtered.length === 0 && (
          <div className="border border-[#111111] py-12 text-center">
            <p className="font-serif text-base italic text-[#737373]">No signals from this source right now.</p>
          </div>
        )}
      </motion.div>

      {/* Source desk — compact summary below */}
      <div className="mt-12 border-t-4 border-[#111111] pt-6">
        <SourceBreakdown sources={sources} />
      </div>
    </section>
  );
}
