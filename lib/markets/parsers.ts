import type {
  MarketHotName,
  MarketIndexQuote,
  MarketRegion,
  MarketTechStock,
} from "../types.ts";

/**
 * Pure adapters for the Markets feed. Like the Wire parsers, they are the
 * brittle seam: Tencent Finance, THS and Eastmoney are unofficial public
 * endpoints, so each payload shape is normalised and tested against checked-in
 * fixtures.
 *
 * Hard rule: vendor commentary is never read. THS payloads include an
 * `analyse` essay and an `analyse_title`; neither field is touched here, so no
 * commentary can reach the cache, the API or the page. Only factual fields —
 * name, code, price, change, heat, concept tags — plus a quote link are returned.
 */

export interface IndexDescriptor {
  symbol: string;
  code: string;
  name: string;
  nameEn: string;
  region: MarketRegion;
  quoteUrl: string;
}

export interface TechStockDescriptor {
  symbol: string;
  code: string;
  name: string;
  nameEn: string;
  region: "us" | "hk";
  currency: "USD" | "HKD";
  quoteUrl: string;
}

/** Index quote page on Eastmoney (indices use the `zs` prefix). */
function indexQuoteUrl(code: string): string {
  return `https://quote.eastmoney.com/zs${code}.html`;
}

/** Stock quote page on Eastmoney; the exchange depends on the code prefix. */
function stockQuoteUrl(code: string): string {
  const exchange = /^6/.test(code) ? "sh" : /^[48]/.test(code) ? "bj" : "sz";
  return `https://quote.eastmoney.com/${exchange}${code}.html`;
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && value.trim() !== "-") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/**
 * Eastmoney `ulist.np` payload → three index quotes, in the order requested.
 * `f2` = price, `f3` = change %, `f4` = change amount, `f12` = code, `f14` = name.
 */
export function parseEastmoneyIndices(payload: unknown): MarketIndexQuote[] {
  const root = asRecord(payload);
  const data = asRecord(root?.data);
  const diff = data?.diff;
  if (!Array.isArray(diff)) return [];

  const quotes: MarketIndexQuote[] = [];
  for (const row of diff) {
    const record = asRecord(row);
    if (!record) continue;
    const name = asString(record.f14);
    const code = asString(record.f12);
    const price = toNumber(record.f2);
    const change = toNumber(record.f4);
    const changePercent = toNumber(record.f3);
    if (!name || !code || price === null || change === null || changePercent === null) {
      continue;
    }
    quotes.push({
      name,
      code,
      price,
      change,
      changePercent,
      quoteUrl: indexQuoteUrl(code),
    });
  }
  return quotes;
}

/** Case-insensitive substring match against the reviewable allow-list. */
export function matchesConcept(tag: string, allowList: readonly string[]): boolean {
  const normalized = tag.toLowerCase();
  return allowList.some((term) => {
    const wanted = term.trim().toLowerCase();
    return wanted.length > 0 && normalized.includes(wanted);
  });
}

/**
 * THS hot list → AI-chain hot names only. `rate` is the vendor heat value,
 * `rise_and_fall` is the change percentage and `tag.concept_tag` holds the
 * concept labels the allow-list filters on.
 *
 * Returns at most `limit` rows, in the vendor's hot-rank order. A name with no
 * allow-listed concept is dropped entirely.
 */
export function parseThsHotList(
  payload: unknown,
  allowList: readonly string[],
  limit = 10,
): MarketHotName[] {
  const root = asRecord(payload);
  const data = asRecord(root?.data);
  const stockList = data?.stock_list;
  if (!Array.isArray(stockList)) return [];

  const hot: MarketHotName[] = [];
  for (const row of stockList) {
    if (hot.length >= limit) break;
    const record = asRecord(row);
    if (!record) continue;
    const name = asString(record.name);
    const code = asString(record.code);
    const changePercent = toNumber(record.rise_and_fall);
    const heat = toNumber(record.rate);
    if (!name || !code || changePercent === null || heat === null) continue;

    const tag = asRecord(record.tag);
    const rawConcepts = tag?.concept_tag;
    if (!Array.isArray(rawConcepts)) continue;

    const concepts = Array.from(
      new Set(
        rawConcepts
          .map((value) => asString(value))
          .filter((value): value is string => value !== null)
          .filter((value) => matchesConcept(value, allowList)),
      ),
    ).slice(0, 4);
    if (concepts.length === 0) continue;

    hot.push({
      name,
      code,
      changePercent,
      heat,
      concepts,
      quoteUrl: stockQuoteUrl(code),
    });
  }
  return hot;
}

/**
 * Tencent Finance `qt.gtimg.cn/q=...` payload → factual index & tech-equity
 * quotes, preserving the configured display order.
 *
 * Each line has the shape `v_<symbol>="f0~f1~f2~price~...~f31(chg)~f32(pct)~..."`.
 * Field indices used: 3 = latest price, 31 = change amount, 32 = change percent.
 */
export function parseTencentQuotes(
  rawText: unknown,
  indexDescriptors: readonly IndexDescriptor[],
  stockDescriptors: readonly TechStockDescriptor[],
): { indices: MarketIndexQuote[]; techStocks: MarketTechStock[] } {
  if (typeof rawText !== "string" || !rawText.trim()) {
    return { indices: [], techStocks: [] };
  }

  const rows = new Map<string, { price: number; change: number; changePercent: number }>();
  for (const line of rawText.split(/\r?\n/)) {
    const match = line.trim().match(/^v_([^=]+)="([^"]*)";?$/);
    if (!match) continue;
    const [, symbol, payload] = match;
    if (!payload) continue;
    const fields = payload.split("~");
    const price = toNumber(fields[3]);
    const change = toNumber(fields[31]);
    const changePercent = toNumber(fields[32]);
    if (price === null || price <= 0 || change === null || changePercent === null) {
      continue;
    }
    rows.set(symbol, { price, change, changePercent });
  }

  const indices: MarketIndexQuote[] = [];
  for (const desc of indexDescriptors) {
    const quote = rows.get(desc.symbol);
    if (!quote) continue;
    indices.push({
      name: desc.name,
      nameEn: desc.nameEn,
      code: desc.code,
      region: desc.region,
      price: quote.price,
      change: quote.change,
      changePercent: quote.changePercent,
      quoteUrl: desc.quoteUrl,
    });
  }

  const techStocks: MarketTechStock[] = [];
  for (const desc of stockDescriptors) {
    const quote = rows.get(desc.symbol);
    if (!quote) continue;
    techStocks.push({
      name: desc.name,
      nameEn: desc.nameEn,
      code: desc.code,
      region: desc.region,
      price: quote.price,
      change: quote.change,
      changePercent: quote.changePercent,
      currency: desc.currency,
      quoteUrl: desc.quoteUrl,
    });
  }

  return { indices, techStocks };
}
