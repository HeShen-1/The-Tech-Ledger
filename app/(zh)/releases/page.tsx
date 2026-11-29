import type { Metadata } from "next";
import ReleasesPage, { releasesMetadata } from "@/components/pages/releases-page";

// 静态页面：数据集在构建时读入并校验，筛选只发生在客户端。
export const dynamic = "force-static";

export function generateMetadata(): Metadata {
  return releasesMetadata("zh");
}

export default function ChineseReleasesPage() {
  return <ReleasesPage locale="zh" />;
}
