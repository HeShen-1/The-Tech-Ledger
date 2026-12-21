import type { Metadata } from "next";
import ReportsPage, { reportsMetadata } from "@/components/pages/reports-page";

// 页面读 Wire、Markets 与 KV 快照（都是 no-store fetch），因此按请求渲染；
// KV 读必须绕开 Next 的 Data Cache（invariant 7）。
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export function generateMetadata(): Metadata {
  return reportsMetadata("zh");
}

export default function ChineseReportsPage() {
  return <ReportsPage locale="zh" />;
}
