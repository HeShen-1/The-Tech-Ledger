import type { Metadata } from "next";
import ReleasesPage, { releasesMetadata } from "@/components/pages/releases-page";

// Static page: the dataset is read and validated at build time; filtering is
// client-side only, so no request reads the filesystem.
export const dynamic = "force-static";

export function generateMetadata(): Metadata {
  return releasesMetadata("en");
}

export default function EnglishReleasesPage() {
  return <ReleasesPage locale="en" />;
}
