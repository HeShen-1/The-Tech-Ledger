import type { Metadata } from "next";
import ReportsPage, { reportsMetadata } from "@/components/pages/reports-page";

// The page reads the Wire, Markets and KV snapshots through no-store fetches, so
// it renders per request; KV reads must bypass Next's Data Cache (invariant 7).
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export function generateMetadata(): Metadata {
  return reportsMetadata("en");
}

export default function EnglishReportsPage() {
  return <ReportsPage locale="en" />;
}
