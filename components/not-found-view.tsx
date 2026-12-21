import Link from "next/link";
import { localizedHref, type Locale } from "@/lib/i18n";
import { getPageCopy } from "@/lib/page-copy";

/** Styled 404 used by both root layouts; the home link follows the current edition. */
export function NotFoundView({ locale = "zh" }: { locale?: Locale }) {
  const copy = getPageCopy(locale).system;

  return (
    <div className="mx-auto flex max-w-screen-xl flex-col items-center px-4 py-28 text-center">
      <p className="mb-4 font-serif text-8xl font-black leading-none text-[#E5E5E0]">
        {copy.notFoundEyebrow}
      </p>
      <h1 className="mb-3 font-serif text-3xl font-black text-[#111111]">
        {copy.notFoundTitle}
      </h1>
      <p className="mb-8 max-w-md font-body text-sm leading-relaxed text-[#525252]">
        {copy.notFoundBody}
      </p>
      <Link
        href={localizedHref(locale, "/")}
        className="inline-flex min-h-[44px] items-center border border-[#111111] bg-[#111111] px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#F9F9F7] transition-colors duration-200 hover:bg-[#F9F9F7] hover:text-[#111111] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
      >
        {copy.notFoundBackHome}
      </Link>
    </div>
  );
}
