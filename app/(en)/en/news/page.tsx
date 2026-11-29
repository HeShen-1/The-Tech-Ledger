import type { Metadata } from "next";
import NewsArchivePage, {
  newsMetadata,
  type NewsPageProps,
} from "@/components/pages/news-page";

export function generateMetadata({ searchParams }: NewsPageProps): Metadata {
  return newsMetadata("en", searchParams);
}

export default function EnglishNewsPage({ searchParams }: NewsPageProps) {
  return <NewsArchivePage locale="en" searchParams={searchParams} />;
}
