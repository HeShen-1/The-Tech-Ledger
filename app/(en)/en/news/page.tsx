import type { Metadata } from "next";
import NewsArchivePage, {
  newsMetadata,
  type NewsPageProps,
} from "@/components/pages/news-page";

export async function generateMetadata({ searchParams }: NewsPageProps): Promise<Metadata> {
  return newsMetadata("en", await searchParams);
}

export default async function EnglishNewsPage({ searchParams }: NewsPageProps) {
  return <NewsArchivePage locale="en" searchParams={await searchParams} />;
}
