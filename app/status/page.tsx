import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";
import Link from "next/link";
import { getTrending } from "@/lib/aggregator";
import { getSourceStatuses } from "@/lib/sources";
import { getReportDates } from "@/lib/reports";
import { getDigest, getDigestDates } from "@/lib/digest";
import { kvAvailable } from "@/lib/cache";

export const metadata: Metadata = {
  title: "Status — The Tech Ledger",
  description: "Live state of The Tech Ledger: latest issue, trending edition, source health and report snapshots.",
};

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;

const STATUS_LABEL: Record<string, string> = {
  ok: "ok",
  skipped: "未配置",
  timeout: "超时",
  error: "错误",
  unknown: "无数据",
};

function formatUtc(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E5E5E0] py-2">
      <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#737373]">{label}</span>
      <span className="font-mono text-xs text-[#111111]">{value}</span>
    </div>
  );
}

export default async function StatusPage() {
  const [trending, sources, reportDates] = await Promise.all([
    getTrending(),
    getSourceStatuses(),
    getReportDates(),
  ]);
  const digestDates = getDigestDates();
  const latestIssue = digestDates[0] ? getDigest(digestDates[0]) : null;

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-screen-xl px-4 pb-24 pt-28">
        <div className="mb-10 ml-4 border-l-[3px] border-[#CC0000] pl-4 sm:ml-8">
          <p className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#CC0000]">
            System
          </p>
          <h1 className="mb-3 font-serif text-4xl font-black tracking-tight text-[#111111] sm:text-5xl">
            出版状态
          </h1>
          <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
            每次请求实时读取 · 不做缓存
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <section className="border border-[#111111] p-6">
            <h2 className="mb-4 font-serif text-2xl font-black text-[#111111]">最新一期</h2>
            {latestIssue ? (
              <>
                <Row label="期数" value={latestIssue.date} />
                <Row label="条目" value={`${latestIssue.items.length} 条`} />
                <Row label="已刊发" value={`${digestDates.length} 期`} />
                <Link
                  href={`/digest/${latestIssue.date}/1`}
                  className="mt-4 inline-block font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#CC0000] underline underline-offset-4"
                >
                  打开最新一条 →
                </Link>
              </>
            ) : (
              <p className="font-body text-sm italic text-[#737373]">还没有任何一期。</p>
            )}
          </section>

          <section className="border border-[#111111] p-6">
            <h2 className="mb-4 font-serif text-2xl font-black text-[#111111]">热点版</h2>
            <Row label="去重信号" value={`${trending.total} 条`} />
            <Row label="页面展示" value={`${trending.signals.length} 条`} />
            <Row label="缓存命中" value={trending.cached ? "是" : "否"} />
            <Row label="回落数据" value={trending.stale ? "是（上游失败）" : "否"} />
            <Row label="快照时间" value={formatUtc(trending.cachedAt)} />
          </section>

          <section className="border border-[#111111] p-6">
            <h2 className="mb-4 font-serif text-2xl font-black text-[#111111]">存储</h2>
            <Row label="Redis / KV" value={kvAvailable() ? "已连接" : "未配置"} />
            <Row label="报告快照" value={`${reportDates.length} 天`} />
            <Row label="最近快照" value={reportDates[0] ?? "—"} />
            <p className="mt-4 font-body text-xs leading-relaxed text-[#737373]">
              缓存键按 UTC 日滚动；上游全挂时回落到最近一次成功结果，不会写入空结果。
            </p>
          </section>

          <section className="border border-[#111111] p-6">
            <h2 className="mb-4 font-serif text-2xl font-black text-[#111111]">来源</h2>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-[#111111]">
                  <th className="py-2 font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">来源</th>
                  <th className="py-2 font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">状态</th>
                  <th className="py-2 text-right font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">条数</th>
                  <th className="py-2 text-right font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">耗时</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((source) => (
                  <tr key={source.name} className="border-b border-[#E5E5E0]">
                    <td className="py-2 font-serif text-sm text-[#111111]">{source.name}</td>
                    <td className={`py-2 font-mono text-[11px] ${source.status === "ok" ? "text-[#111111]" : "text-[#CC0000]"}`}>
                      {STATUS_LABEL[source.status] ?? source.status}
                    </td>
                    <td className="py-2 text-right font-mono text-[11px] text-[#111111]">{source.count}</td>
                    <td className="py-2 text-right font-mono text-[11px] text-[#111111]">
                      {source.status === "unknown" ? "—" : `${source.latency} ms`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-4 font-body text-xs leading-relaxed text-[#737373]">
              耗时是最近一次真实抓取时记录的；命中缓存时不会重新计时，因此可能明显偏小。
            </p>
          </section>
        </div>

        <p className="mt-10 font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
          报告与快照由「刊发」触发（ADR-0001），不存在定时任务。
        </p>
      </main>
      <Footer />
    </>
  );
}
