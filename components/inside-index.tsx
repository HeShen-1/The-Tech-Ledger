import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export interface InsideIndexSection {
  /** 双位序号，报头风格 */
  index: string;
  label: string;
  detail: string;
  href: string;
}

/**
 * Inside Index：头版底部的版块索引，只列出当前真实存在的路由。
 * 标题与版块计数由 `lib/page-copy.ts` 提供，两种语言各自取自己的文案。
 */
export default function InsideIndex({
  sections,
  heading,
  count,
}: {
  sections: InsideIndexSection[];
  heading: string;
  count: string;
}) {
  return (
    <nav aria-labelledby="inside-index-heading" className="mx-auto max-w-screen-xl px-4 pb-20 pt-14">
      <div className="mb-4 flex items-baseline justify-between gap-3 border-b-2 border-[#111111] pb-2">
        <h2
          id="inside-index-heading"
          className="font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#737373]"
        >
          {heading}
        </h2>
        <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
          {count}
        </span>
      </div>

      <div className="grid border-l border-t border-[#111111] sm:grid-cols-3">
        {sections.map((section) => (
          <Link
            key={section.href}
            href={section.href}
            className="group relative flex flex-col border-b border-r border-[#111111] bg-[#F9F9F7] p-5 transition-[transform,box-shadow] duration-200 hover:z-10 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[#F5F5F5] hover:shadow-[4px_4px_0_0_#111111] focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
          >
            <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-[#CC0000]">
              {section.index}
            </span>
            <span className="mt-2 flex items-baseline justify-between gap-2">
              <span className="font-serif text-xl font-black text-[#111111] transition-colors duration-200 group-hover:text-[#CC0000]">
                {section.label}
              </span>
              <ArrowUpRight
                className="h-4 w-4 flex-shrink-0 text-[#111111] transition-opacity duration-200 group-hover:text-[#CC0000]"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </span>
            <span className="mt-2 font-body text-sm leading-relaxed text-[#525252]">
              {section.detail}
            </span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
