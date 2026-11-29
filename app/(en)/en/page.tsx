import type { Metadata } from "next";
import FrontPage, { frontPageMetadata } from "@/components/pages/front-page";

export const revalidate = 3600;
export const dynamic = "force-static";
// KV 读走 fetch，必须绕开 Next 的 Data Cache（invariant 7）。
export const fetchCache = "force-no-store";

export function generateMetadata(): Metadata {
  return frontPageMetadata("en");
}

export default function EnglishFrontPage() {
  return <FrontPage locale="en" />;
}
