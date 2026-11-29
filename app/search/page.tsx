import type { Metadata } from "next";
import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";
import { SearchClient } from "@/components/search-client";
import { getSearchDocs } from "@/lib/search";

export const metadata: Metadata = {
  title: "Search — The Tech Ledger",
  description: "Search every published digest issue of The Tech Ledger.",
};

export default function SearchPage() {
  const docs = getSearchDocs();

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-screen-xl px-4 pb-24 pt-28">
        <div className="mb-10 ml-4 border-l-[3px] border-[#CC0000] pl-4 sm:ml-8">
          <p className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
            Index
          </p>
          <h1 className="mb-3 font-serif text-4xl font-black tracking-tight text-[#111111] sm:text-5xl">
            检索
          </h1>
          <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
            构建期索引 · 覆盖全部 {docs.length} 条已刊发资讯
          </p>
        </div>

        <div className="mx-4 border border-[#111111] p-6 sm:mx-8">
          <SearchClient docs={docs} />
        </div>
      </main>
      <Footer />
    </>
  );
}
