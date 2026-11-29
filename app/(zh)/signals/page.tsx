import type { Metadata } from "next";
import SignalsPage, { signalsMetadata } from "@/components/pages/signals-page";

// 完整 Wire：静态渲染、每小时重新验证；KV 读绕过 Data Cache。
export const revalidate = 3600;
export const dynamic = "force-static";
export const fetchCache = "force-no-store";

export function generateMetadata(): Metadata {
  return signalsMetadata("zh");
}

export default function ChineseSignalsPage() {
  return <SignalsPage locale="zh" />;
}
