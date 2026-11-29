import type { Metadata } from "next";
import FrontPage, { frontPageMetadata } from "@/components/pages/front-page";

export const revalidate = 3600;

export function generateMetadata(): Metadata {
  return frontPageMetadata("en");
}

export default function EnglishFrontPage() {
  return <FrontPage locale="en" />;
}
