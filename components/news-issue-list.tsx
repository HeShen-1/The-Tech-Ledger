import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { digestItemHref, type Digest, type DigestItem } from "@/lib/digest";
import { newsHref } from "@/lib/news";

interface NewsIssueListProps {
  issue: Digest;
  /** 已经过来源筛选的条目 */
  items: DigestItem[];
  issueNo: number | null;
  source: string | null;
}

/** 一期日报的完整目录：期内序号、标题、原文日期与来源、摘要 */
export function NewsIssueList({ issue, items, issueNo, source }: NewsIssueListProps) {
  return (
    <section id={issue.date} aria-labelledby="issue-heading" className="scroll-mt-28">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 border-b-2 border-[#111111] pb-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2
            id="issue-heading"
            className="font-serif text-2xl font-black tracking-tight text-[#111111] sm:text-3xl"
          >
            {issue.date}
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
            {issueNo ? `第 ${issueNo} 期` : "存档期"} &middot; 共 {issue.items.length} 条
          </span>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
          {source ? `筛选后 ${items.length} 条` : "本期全目录"}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="border border-[#111111] px-6 py-16 text-center">
          <p className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
            Filtered Out
          </p>
          <h3 className="mb-3 font-serif text-xl font-black leading-tight text-[#111111] sm:text-2xl">
            本期没有来源「{source}」的条目。
          </h3>
          <p className="mx-auto max-w-xl font-body text-sm leading-relaxed text-[#525252]">
            这一期共刊发 {issue.items.length} 条，来自{" "}
            {new Set(issue.items.map((item) => item.sourceName)).size} 个来源。清除来源筛选即可看到全部条目。
          </p>
          <Link
            href={newsHref({ date: issue.date })}
            className="mt-6 inline-flex min-h-[44px] items-center border border-[#111111] bg-[#111111] px-5 py-3 font-mono text-[10px] font-bold uppercase tracking-widest text-[#F9F9F7] transition-colors duration-200 hover:bg-[#F9F9F7] hover:text-[#111111] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
          >
            查看本期全部条目
          </Link>
        </div>
      ) : (
        <div className="border-t-2 border-[#111111]">
          {items.map((item) => (
            <article
              key={item.n}
              className="group border-b border-[#E5E5E0] px-1 py-5 transition-colors duration-200 hover:bg-[#F5F5F5] sm:px-3"
            >
              <div className="flex items-baseline gap-3 sm:gap-4">
                <span className="min-w-[40px] font-serif text-xl font-black leading-none text-[#111111] sm:text-2xl">
                  {String(item.n).padStart(2, "0")}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-serif text-base font-black leading-tight text-[#111111] lg:text-lg">
                    <Link
                      href={digestItemHref(issue.date, item.n)}
                      className="transition-colors duration-200 hover:text-[#CC0000] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
                    >
                      {item.title}
                    </Link>
                  </h3>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[#737373]">
                    <span>原文发布 {item.date}</span>
                    <span aria-hidden="true">&middot;</span>
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1 font-bold normal-case tracking-normal text-[#525252] underline-offset-4 transition-colors duration-200 hover:text-[#CC0000] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                      style={{ textDecorationColor: "#CC0000" }}
                    >
                      {item.sourceName}
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                  <p className="mt-2 font-body text-sm leading-relaxed text-[#525252] line-clamp-3">
                    {item.summary}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
