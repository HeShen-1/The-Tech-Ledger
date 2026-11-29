import type { Metadata } from "next";
import ReportsPage, { reportsMetadata } from "@/components/pages/reports-page";

export function generateMetadata(): Metadata {
  return reportsMetadata("en");
}

export default function EnglishReportsPage() {
  return <ReportsPage />;
}
