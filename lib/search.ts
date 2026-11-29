import { getAllDigests, type Digest } from "./digest";
import {
  SEARCH_INDEX_VERSION,
  type DigestSearchItem,
  type SearchIndexPayload,
} from "./search-types";

/**
 * 每条摘要保留的字符数。索引与页面同源（ADR-0002）：构建期从 content/digest
 * 生成，整个 JSON 现在约 280 KB，远低于 1 MB 的上限。
 */
const EXCERPT_CHARS = 140;

/**
 * 把已刊发的 Digest Issues 摊平成索引记录。搜索面板、/search-index.json
 * 与 /news 的检索结果都走这条路径，保证索引与页面、与服务端过滤三处同源。
 */
export function toSearchItems(digests: Digest[]): DigestSearchItem[] {
  return digests.flatMap((issue) =>
    issue.items.map((item) => ({
      kind: "digest" as const,
      date: issue.date,
      n: item.n,
      title: item.title,
      summary: item.summary.slice(0, EXCERPT_CHARS),
      sourceName: item.sourceName,
    })),
  );
}

/**
 * 构建期搜索索引：只来自已刊发的 Digest Issues，因此索引与页面永远同版本，
 * 不需要运行时检索服务，也不会出现「索引里有、页面上没有」的条目。
 */
export function buildSearchIndex(): SearchIndexPayload {
  return { version: SEARCH_INDEX_VERSION, items: toSearchItems(getAllDigests()) };
}
