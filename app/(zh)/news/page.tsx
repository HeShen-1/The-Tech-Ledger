import type { Metadata } from "next";
import NewsArchivePage, {
  newsMetadata,
  type NewsPageProps,
} from "@/components/pages/news-page";

export function generateMetadata({ searchParams }: NewsPageProps): Metadata {
  return newsMetadata("zh", searchParams);
}

export default function ChineseNewsPage({ searchParams }: NewsPageProps) {
  return <NewsArchivePage locale="zh" searchParams={searchParams} />;
}
