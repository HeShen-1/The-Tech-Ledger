import type { Metadata } from "next";
import SignalsPage, { signalsMetadata } from "@/components/pages/signals-page";

export const revalidate = 3600;
export const dynamic = "force-static";
export const fetchCache = "force-no-store";

export function generateMetadata(): Metadata {
  return signalsMetadata("en");
}

export default function EnglishSignalsPage() {
  return <SignalsPage locale="en" />;
}
