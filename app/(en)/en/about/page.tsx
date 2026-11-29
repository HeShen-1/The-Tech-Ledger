import type { Metadata } from "next";
import AboutPage, { aboutMetadata } from "@/components/pages/about-page";

export function generateMetadata(): Metadata {
  return aboutMetadata("en");
}

export default function EnglishAboutPage() {
  return <AboutPage locale="en" />;
}
