import type { Metadata } from "next";
import AboutPage, { aboutMetadata } from "@/components/pages/about-page";

export function generateMetadata(): Metadata {
  return aboutMetadata("zh");
}

export default function ChineseAboutPage() {
  return <AboutPage locale="zh" />;
}
