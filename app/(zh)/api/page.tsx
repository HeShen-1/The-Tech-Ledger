import type { Metadata } from "next";
import ApiPage, { apiMetadata } from "@/components/pages/api-page";

export function generateMetadata(): Metadata {
  return apiMetadata("zh");
}

export default function ChineseApiPage() {
  return <ApiPage locale="zh" />;
}
