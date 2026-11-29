import type { Metadata } from "next";
import ApiPage, { apiMetadata } from "@/components/pages/api-page";

export function generateMetadata(): Metadata {
  return apiMetadata("en");
}

export default function EnglishApiPage() {
  return <ApiPage locale="en" />;
}
