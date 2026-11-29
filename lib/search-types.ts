import type { ReleaseType } from "./releases/schema.ts";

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

/**
 * 一条 Model Release 的索引记录。锚点就是 slug：结果落到
 * `/releases#<slug>`，与年表卡片上的 `id` 同源，所以永远指得到。
 *
 * 两种语言的短注都进索引：检索两边都能命中，展示时按当前语言取一条。
 */
export interface ReleaseSearchItem {
  kind: "release";
  slug: string;
  date: string;
  /** 官方模型名，例如 `GPT-4o` */
  model: string;
  /** 实验室展示名，例如 `OpenAI` */
  lab: string;
  type: ReleaseType;
  openWeights: boolean;
  summary: {
    zh: string;
    en: string;
  };
}

export type SearchItem = DigestSearchItem | ReleaseSearchItem;

export interface SearchIndexPayload {
  /** 索引格式版本；客户端据此判断能否使用（见 SEARCH_INDEX_VERSION） */
  version: number;
  items: SearchItem[];
}

/** 静态端点：与页面同一个构建生成，不走运行时检索服务（ADR-0002） */
export const SEARCH_INDEX_PATH = "/search-index.json";
/**
 * 索引格式版本。改了 SearchItem 的形状就 +1：搜索面板带 `?v=` 取索引，
 * 旧版本的长缓存响应不会被新客户端误读。
 */
export const SEARCH_INDEX_VERSION = 2;
