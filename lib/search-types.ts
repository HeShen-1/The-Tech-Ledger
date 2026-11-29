/**
 * 构建期搜索索引的共享形状（客户端与服务端都从这里取类型）。
 * 这里不能有 fs / digest 读取——索引数据由 lib/search.ts 在构建时生成，
 * 浏览器只在第一次打开搜索时才去取它。
 */

/** 一条 Digest Item 的索引记录 */
export interface DigestSearchItem {
  kind: "digest";
  /** 所属 Digest Issue 的刊发日期 YYYY-MM-DD */
  date: string;
  /** 期内序号 */
  n: number;
  title: string;
  /** 截断后的摘要，只为检索与结果预览，不是全文 */
  summary: string;
  sourceName: string;
}

/** 后续票（#17）把 Model Releases 加进来时扩展这个联合类型 */
export type SearchItem = DigestSearchItem;

export interface SearchIndexPayload {
  /** 索引格式版本；客户端据此判断能否使用 */
  version: number;
  items: SearchItem[];
}

/** 静态端点：与页面同一个构建生成，不走运行时检索服务（ADR-0002） */
export const SEARCH_INDEX_PATH = "/search-index.json";
export const SEARCH_INDEX_VERSION = 1;
