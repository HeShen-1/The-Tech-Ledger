import { getAllDigests } from "./digest";

export interface SearchDoc {
  date: string;
  n: number;
  title: string;
  excerpt: string;
  sourceName: string;
  topics: string[];
}

/**
 * 构建期生成的搜索索引（ADR-0002）：只来自已刊发的 **Digest Issue**，
 * 因此索引与内容永远同源，不需要运行时检索服务。
 * 摘录截断到 160 字，让整份索引保持在可随页面下发的体积。
 */
export function getSearchDocs(): SearchDoc[] {
  return getAllDigests().flatMap((issue) =>
    issue.items.map((item) => ({
      date: issue.date,
      n: item.n,
      title: item.title,
      excerpt: item.summary.slice(0, 160),
      sourceName: item.sourceName,
      topics: item.topics ?? [],
    })),
  );
}
