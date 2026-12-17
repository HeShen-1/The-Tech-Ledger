import type { Metadata } from "next";
import NewsArchivePage, {
  newsMetadata,
  type NewsPageProps,
} from "@/components/pages/news-page";

export async function generateMetadata({ searchParams }: NewsPageProps): Promise<Metadata> {
  return newsMetadata("zh", await searchParams);
}

export default async function ChineseNewsPage({ searchParams }: NewsPageProps) {
  return <NewsArchivePage locale="zh" searchParams={await searchParams} />;
}
