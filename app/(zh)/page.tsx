import type { Metadata } from "next";
import FrontPage, { frontPageMetadata } from "@/components/pages/front-page";

// 头版是「今天这一期」：静态渲染，按小时重新验证；真正的换版由 digest 合并后的部署带来。
// force-static 让 no-store 的 KV 读取仍然产出静态页（每小时重新渲染一次，而不是每个请求）。
export const revalidate = 3600;
export const dynamic = "force-static";
// KV 读走 fetch，必须绕开 Next 的 Data Cache（invariant 7）。
export const fetchCache = "force-no-store";

export function generateMetadata(): Metadata {
  return frontPageMetadata("zh");
}

export default function ChineseFrontPage() {
  return <FrontPage locale="zh" />;
}
