import type { Metadata } from "next";
import FrontPage, { frontPageMetadata } from "@/components/pages/front-page";

// 头版是「今天这一期」：静态渲染，按小时重新验证；真正的换版由 digest 合并后的部署带来。
export const revalidate = 3600;

export function generateMetadata(): Metadata {
  return frontPageMetadata("zh");
}

export default function ChineseFrontPage() {
  return <FrontPage locale="zh" />;
}
