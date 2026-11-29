interface MastheadProps {
  /** 本期 Digest Issue 的刊发日期 YYYY-MM-DD；没有任何一期时为 null */
  issueDate: string | null;
  /** 本期在全部已刊发期数里的序号；无期数时为 null */
  issueNo: number | null;
  /** 已刊发的期数总数 */
  issueCount: number;
}

const EDITION_LABEL = "Daily Edition";

/** 报头日期按 UTC 取，避免服务器本地时区把「今天」改掉 */
function longDate(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date)).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

/**
 * 宽报纸报头：卷号/期号、本期日期、版别，加上刊名与报训。
 * 纯展示组件，数据来自首页的 SSR props。
 */
export default function Masthead({ issueDate, issueNo, issueCount }: MastheadProps) {
  return (
    <header className="border-b-4 border-[#111111] pt-24 sm:pt-28">
      <div className="mx-auto max-w-screen-xl px-4">
        {/* Ears: volume/issue · date · edition */}
        <div className="grid grid-cols-2 items-baseline gap-x-3 gap-y-1 border-b border-[#111111] pb-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#737373] sm:grid-cols-3">
          <span>
            Vol. I &middot; No. {issueNo ?? "—"}
          </span>
          <span className="order-last col-span-2 text-[#111111] sm:order-none sm:col-span-1 sm:text-center">
            {issueDate ? longDate(issueDate) : "No issue yet"}
          </span>
          <span className="text-right text-[#CC0000]">{EDITION_LABEL}</span>
        </div>

        {/* Wordmark */}
        <div className="flex items-center gap-3 py-5 sm:gap-6 sm:py-7">
          <span className="h-px flex-1 bg-[#111111]" aria-hidden="true" />
          <h1 className="text-center font-serif text-[1.75rem] font-black leading-none tracking-tighter text-[#111111] sm:text-5xl lg:text-6xl">
            THE TECH LEDGER
          </h1>
          <span className="h-px flex-1 bg-[#111111]" aria-hidden="true" />
        </div>

        {/* Dateline */}
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-[#111111] pt-2 font-mono text-[9px] uppercase tracking-[0.25em] text-[#737373]">
          <span>All the Tech That&apos;s Fit to Print</span>
          <span>Est. June 2026 &middot; Digital</span>
          <span>
            {issueCount} {issueCount === 1 ? "issue" : "issues"} in the archive
          </span>
        </div>
      </div>
    </header>
  );
}
