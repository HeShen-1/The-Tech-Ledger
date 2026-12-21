"use client";

import type { Locale } from "@/lib/i18n";
import { getPageCopy } from "@/lib/page-copy";

export function ErrorFallback({
  reset,
  locale = "zh",
}: {
  reset: () => void;
  locale?: Locale;
}) {
  const copy = getPageCopy(locale).system;

  return (
    <div className="mx-auto flex max-w-screen-xl flex-col items-center px-4 py-28 text-center">
      <p className="mb-4 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
        {copy.errorEyebrow}
      </p>
      <h2 className="mb-4 font-serif text-4xl font-black text-[#111111]">
        {copy.errorTitle}
      </h2>
      <p className="mb-8 max-w-md font-body text-sm leading-relaxed text-[#525252]">
        {copy.errorBody}
      </p>
      <button
        type="button"
        onClick={reset}
        className="inline-flex min-h-[44px] items-center border border-[#111111] bg-[#111111] px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#F9F9F7] transition-colors duration-200 hover:bg-[#F9F9F7] hover:text-[#111111] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
      >
        {copy.errorRetry}
      </button>
    </div>
  );
}
