import type { Metadata } from "next";
import ReportsPage, { reportsMetadata } from "@/components/pages/reports-page";

export function generateMetadata(): Metadata {
  return reportsMetadata("zh");
}

export default function ChineseReportsPage() {
  return <ReportsPage />;
}
