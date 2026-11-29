import { getAllDigests, type Digest } from "./digest.ts";
import { getReleases } from "./releases.ts";
import { getLab, type ReleaseEntry } from "./releases/schema.ts";
import {
  SEARCH_INDEX_VERSION,
  type DigestSearchItem,
  type ReleaseSearchItem,
  type SearchIndexPayload,
} from "./search-types.ts";

/**
 * 每条摘要保留的字符数。索引与页面同源（ADR-0002）：构建期从 content/digest
 * 与 content/releases 生成。整个 JSON 现在约 330 KB，远低于 1 MB 的上限；
 * MAX_INDEX_BYTES 在构建期兜底，防止索引悄悄膨胀。
 */
const EXCERPT_CHARS = 140;
/** Model Release 的双语短注各自截断到这里，检索够用又不会把索引撑大。 */
const NOTE_CHARS = 160;

/**
 * 索引的硬上限。超过就让构建失败：搜索面板是懒加载的，一个几 MB 的索引
 * 会把首屏之后的每一次搜索都拖慢，而且没人会注意到它是什么时候胖起来的。
 */
export const MAX_INDEX_BYTES = 1_000_000;

/**
 * 把已刊发的 Digest Issues 摊平成索引记录。搜索面板与 /news 的检索结果都走
 * 这条路径，保证索引与页面、与服务端过滤三处同源。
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

/** 把已校订的 Model Releases 摊平成索引记录（读取端已经校验过数据集）。 */
export function toReleaseSearchItems(
  releases: readonly ReleaseEntry[],
): ReleaseSearchItem[] {
  return releases.map((entry) => ({
    kind: "release" as const,
    slug: entry.slug,
    date: entry.date,
    model: entry.model,
    lab: getLab(entry.lab)?.name ?? entry.lab,
    type: entry.type,
    openWeights: entry.openWeights,
    summary: {
      zh: entry.note.zh.slice(0, NOTE_CHARS),
      en: entry.note.en.slice(0, NOTE_CHARS),
    },
  }));
}

/**
 * 共享索引的 Digest 切片。`/search-index.json` 与 `/news` 的内联检索都从这里
 * 取日报记录，后者不必读 Model Releases，也可以把页面已经读到的期数传进来避免
 * 重复 I/O；测试会钉住它与整份索引里的 Digest 条目逐项一致。
 */
export function buildDigestSearchItems(
  digests: Digest[] = getAllDigests(),
): DigestSearchItem[] {
  return toSearchItems(digests);
}

/**
 * 构建期搜索索引：只来自已刊发的 Digest Issues 与已校订的 Model Releases，
 * 因此索引与页面永远同版本，不需要运行时检索服务，也不会出现「索引里有、
 * 页面上没有」的条目。
 */
export function buildSearchIndex(): SearchIndexPayload {
  const payload: SearchIndexPayload = {
    version: SEARCH_INDEX_VERSION,
    items: [...buildDigestSearchItems(), ...toReleaseSearchItems(getReleases())],
  };

  const bytes = Buffer.byteLength(JSON.stringify(payload), "utf8");
  if (bytes > MAX_INDEX_BYTES) {
    throw new Error(
      `[search] index is ${bytes} bytes, over the ${MAX_INDEX_BYTES}-byte budget — trim excerpts or split the payload`,
    );
  }

  return payload;
}
