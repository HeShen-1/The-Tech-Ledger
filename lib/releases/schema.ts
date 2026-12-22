/**
 * Model Releases dataset — the contract every `content/releases/<year>.json` file
 * must satisfy, plus the pure helpers the Releases page and its tests share.
 *
 * This module is deliberately pure: no `node:*` and no `next/*`. Client components
 * import the lab/type registries and the filter helpers from here; the filesystem
 * reader lives in `lib/releases.ts`. Keep it that way or the filter UI starts
 * pulling `fs` into the browser bundle.
 *
 * One Model Release = one dated release event, curated by hand (never scraped) and
 * backed by an official announcement URL. The schema is documented for maintainers
 * in `docs/releases.md`.
 */

/** The archive opens with the ChatGPT era; nothing earlier belongs here. */
export const RELEASE_DATE_MIN = "2022-11-01";
/** A generous upper bound; the real guard against future dates is review, not code. */
export const RELEASE_DATE_MAX = "2030-12-31";

export const RELEASE_TYPES = [
  "llm",
  "reasoning",
  "multimodal",
  "image",
  "video",
  "audio",
  "code",
  "embedding",
] as const;

export type ReleaseType = (typeof RELEASE_TYPES)[number];

export interface ReleaseLab {
  readonly id: string;
  readonly name: string;
  readonly nameZh?: string;
  readonly region: "global" | "china";
}

/**
 * The labs the archive tracks. `id` is the stable filter key (and part of every
 * slug); `name` is the display name shown on cards and chips. Add a lab here before
 * using it in the dataset — validation rejects unknown ids.
 *
 * Order is the chip order on the Releases page: global labs first, then Chinese
 * labs, each roughly oldest-community to newest.
 */
export const LABS = [
  { id: "openai", name: "OpenAI", region: "global" },
  { id: "anthropic", name: "Anthropic", region: "global" },
  { id: "google", name: "Google DeepMind", region: "global" },
  { id: "meta", name: "Meta", region: "global" },
  { id: "mistral", name: "Mistral AI", region: "global" },
  { id: "xai", name: "xAI", region: "global" },
  { id: "cohere", name: "Cohere", region: "global" },
  { id: "stability", name: "Stability AI", region: "global" },
  { id: "microsoft", name: "Microsoft", region: "global" },
  { id: "nvidia", name: "NVIDIA", region: "global" },
  { id: "amazon", name: "Amazon", region: "global" },
  { id: "alibaba", name: "Alibaba", nameZh: "阿里 · 通义", region: "china" },
  { id: "deepseek", name: "DeepSeek", region: "china" },
  { id: "moonshot", name: "Moonshot AI", nameZh: "Kimi · 月之暗面", region: "china" },
  { id: "zhipu", name: "Zhipu AI", nameZh: "智谱 · Z.ai", region: "china" },
  { id: "minimax", name: "MiniMax", region: "china" },
  { id: "baidu", name: "Baidu", nameZh: "百度 · 文心", region: "china" },
  { id: "bytedance", name: "ByteDance", nameZh: "字节 · Seed", region: "china" },
  { id: "tencent", name: "Tencent", nameZh: "腾讯 · 混元", region: "china" },
  { id: "01ai", name: "01.AI", nameZh: "零一万物", region: "china" },
  { id: "baichuan", name: "Baichuan AI", nameZh: "百川智能", region: "china" },
  { id: "stepfun", name: "StepFun", nameZh: "阶跃星辰", region: "china" },
  { id: "iflytek", name: "iFlytek", nameZh: "讯飞 · 星火", region: "china" },
  { id: "huawei", name: "Huawei", nameZh: "华为 · 盘古", region: "china" },
  { id: "shanghai-ai-lab", name: "Shanghai AI Lab", nameZh: "上海 AI Lab", region: "china" },
  { id: "openbmb", name: "OpenBMB", nameZh: "面壁智能", region: "china" },
  { id: "kuaishou", name: "Kuaishou", nameZh: "快手 · 可灵", region: "china" },
] as const satisfies readonly ReleaseLab[];

export type LabId = (typeof LABS)[number]["id"];

/** The literal lab definition (id narrowed to a known id, name and region literal). */
export type LabDefinition = (typeof LABS)[number];

const LAB_BY_ID = new Map<string, ReleaseLab>(LABS.map((lab) => [lab.id, lab]));

export function getLab(id: string): ReleaseLab | undefined {
  return LAB_BY_ID.get(id);
}

export function getLabLabel(lab: ReleaseLab | undefined, locale: "zh" | "en", fallback = ""): string {
  if (!lab) return fallback;
  return locale === "zh" ? (lab.nameZh ?? lab.name) : lab.name;
}

export function isLabId(value: unknown): value is LabId {
  return typeof value === "string" && LAB_BY_ID.has(value);
}

export function isReleaseType(value: unknown): value is ReleaseType {
  return typeof value === "string" && (RELEASE_TYPES as readonly string[]).includes(value);
}

/** One short note per language; content is never machine-translated at render time. */
export interface ReleaseNote {
  readonly zh: string;
  readonly en: string;
}

/** One dated release event. Every field is required except `parameters`. */
export interface ReleaseEntry {
  /** `YYYY-MM-DD-<lab>-<model-slug>`, globally unique and never reused. */
  readonly slug: string;
  /** Announcement date, `YYYY-MM-DD`. */
  readonly date: string;
  readonly lab: LabId;
  /** Official model name as the lab writes it, e.g. `GPT-4o`, `Claude 3 Opus`. */
  readonly model: string;
  readonly type: ReleaseType;
  /** True only when the weights are actually downloadable. */
  readonly openWeights: boolean;
  /** Officially published size, e.g. `70B`, `8x7B MoE`, `671B (37B active)`. Omitted when undisclosed. */
  readonly parameters?: string;
  /** The announcement itself — never a search, listing or aggregator page. */
  readonly officialUrl: string;
  readonly note: ReleaseNote;
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const SLUG_RE = /^(\d{4}-\d{2}-\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)$/;
const PARAMETERS_RE = /^\d/;

/**
 * Hosts that are search engines or aggregators, never a lab's own announcement.
 * The URL check is a smoke alarm: it cannot prove an announcement, only catch the
 * obvious mistakes (search results, Wikipedia, Hugging Face model cards used as a
 * substitute for the announcement).
 */
const NON_ANNOUNCEMENT_HOSTS = [
  "google.com",
  "google.co.jp",
  "google.co.uk",
  "bing.com",
  "duckduckgo.com",
  "www.baidu.com",
  "baike.baidu.com",
  "www.sogou.com",
  "www.so.com",
  "wikipedia.org",
  "huggingface.co",
  "github.com",
  "arxiv.org",
  "news.ycombinator.com",
  "reddit.com",
  "medium.com",
  "substack.com",
];

const SEARCH_PATH_RE = /(^|\/)(search|query|results)(\/|$)/i;
const SEARCH_QUERY_RE = /(^|&)(q|q_?text|query|keyword)=/i;

/** A human-readable failure that names the file, index and slug it came from. */
function fail(source: string, index: number, detail: string): never {
  throw new Error(`[releases] ${source}[${index}] ${detail}`);
}

function requireString(value: unknown, source: string, index: number, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    fail(source, index, `is missing a non-empty \`${field}\``);
  }
  return value;
}

function isRealDate(value: string): boolean {
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function releaseYear(date: string): number {
  return Number(date.slice(0, 4));
}

/** Collapse run-together whitespace so a note can never break a card. */
function isCleanText(value: string): boolean {
  return value === value.replace(/\s+/g, " ").trim();
}

function validateOfficialUrl(value: string, source: string, index: number): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    fail(source, index, `has an unparseable officialUrl: ${value}`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    fail(source, index, `officialUrl must be http(s): ${value}`);
  }
  if (url.username || url.password || url.port) {
    fail(source, index, `officialUrl must not carry credentials or a port: ${value}`);
  }
  const host = url.hostname.toLowerCase();
  if (!host.includes(".")) {
    fail(source, index, `officialUrl needs a real host: ${value}`);
  }
  if (NON_ANNOUNCEMENT_HOSTS.some((blocked) => host === blocked || host.endsWith(`.${blocked}`))) {
    fail(source, index, `officialUrl points at an aggregator, not the announcement: ${value}`);
  }
  if (SEARCH_PATH_RE.test(url.pathname) || SEARCH_QUERY_RE.test(url.search)) {
    fail(source, index, `officialUrl looks like a search page: ${value}`);
  }
  return value;
}

function validateNote(value: unknown, source: string, index: number): ReleaseNote {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    fail(source, index, "is missing its bilingual note");
  }
  const note = value as Record<string, unknown>;
  const zh = requireString(note.zh, source, index, "note.zh");
  const en = requireString(note.en, source, index, "note.en");
  if (!/[\u4e00-\u9fff]/.test(zh)) {
    fail(source, index, "note.zh must be written in Chinese");
  }
  if (/[\u4e00-\u9fff]/.test(en)) {
    fail(source, index, "note.en must be written in English");
  }
  for (const [locale, text] of [["zh", zh], ["en", en]] as const) {
    if (text.length < 12 || text.length > 180) {
      fail(source, index, `note.${locale} must be 12-180 characters (got ${text.length})`);
    }
    if (!isCleanText(text)) {
      fail(source, index, `note.${locale} has stray whitespace or a line break`);
    }
  }
  return { zh, en };
}

/**
 * Validate one dataset file. Throws on the first bad entry with the file name, the
 * index and the offending field — a bad entry must stop the build, not degrade it.
 */
export function validateReleaseEntries(input: unknown, source = "releases"): ReleaseEntry[] {
  if (!Array.isArray(input)) {
    throw new Error(`[releases] ${source}: expected a JSON array of Model Releases`);
  }

  const seen = new Set<string>();
  const entries = input.map((value, index) => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      fail(source, index, "is not an object");
    }
    const raw = value as Record<string, unknown>;

    const date = requireString(raw.date, source, index, "date");
    if (!isRealDate(date)) fail(source, index, `has an invalid date: ${date}`);
    if (date < RELEASE_DATE_MIN || date > RELEASE_DATE_MAX) {
      fail(source, index, `date ${date} is outside ${RELEASE_DATE_MIN}..${RELEASE_DATE_MAX}`);
    }

    const lab = raw.lab;
    if (!isLabId(lab)) fail(source, index, `has an unknown lab: ${String(lab)}`);

    const slug = requireString(raw.slug, source, index, "slug");
    const slugMatch = SLUG_RE.exec(slug);
    if (!slugMatch) fail(source, index, `has a malformed slug: ${slug}`);
    if (slugMatch[1] !== date) {
      fail(source, index, `slug ${slug} does not start with its date ${date}`);
    }
    if (!slugMatch[2].startsWith(`${lab}-`) && slugMatch[2] !== lab) {
      fail(source, index, `slug ${slug} does not name its lab ${lab} after the date`);
    }
    if (seen.has(slug)) fail(source, index, `duplicates the slug ${slug}`);
    seen.add(slug);

    const model = requireString(raw.model, source, index, "model");
    if (model.length < 2 || model.length > 80) {
      fail(source, index, `model must be 2-80 characters (got ${model.length})`);
    }
    if (!isCleanText(model)) fail(source, index, "model has stray whitespace");

    const type = raw.type;
    if (!isReleaseType(type)) fail(source, index, `has an unknown type: ${String(type)}`);

    if (typeof raw.openWeights !== "boolean") {
      fail(source, index, "openWeights must be true or false");
    }

    let parameters: string | undefined;
    if (raw.parameters !== undefined) {
      if (typeof raw.parameters !== "string" || !PARAMETERS_RE.test(raw.parameters)) {
        fail(source, index, `parameters must start with a digit, e.g. "70B" (got ${String(raw.parameters)})`);
      }
      if (raw.parameters.length > 40 || !isCleanText(raw.parameters)) {
        fail(source, index, "parameters is longer than 40 characters or has stray whitespace");
      }
      if (!/[BM]\b/i.test(raw.parameters)) {
        fail(source, index, `parameters must carry a unit, e.g. "70B" (got ${raw.parameters})`);
      }
      parameters = raw.parameters;
    }

    const officialUrl = validateOfficialUrl(
      requireString(raw.officialUrl, source, index, "officialUrl"),
      source,
      index,
    );

    const note = validateNote(raw.note, source, index);

    const entry: ReleaseEntry = {
      slug,
      date,
      lab,
      model,
      type,
      openWeights: raw.openWeights,
      officialUrl,
      note,
      ...(parameters === undefined ? {} : { parameters }),
    };
    return entry;
  });

  return entries;
}

/** Cross-file guard: slugs are the anchor ids, so they must be unique everywhere. */
export function assertUniqueSlugs(entries: readonly ReleaseEntry[]): void {
  const seen = new Map<string, ReleaseEntry>();
  for (const entry of entries) {
    const clash = seen.get(entry.slug);
    if (clash) {
      throw new Error(
        `[releases] duplicate slug ${entry.slug} (${clash.lab} ${clash.date} and ${entry.lab} ${entry.date})`,
      );
    }
    seen.set(entry.slug, entry);
  }
}

/** Newest first; same-day releases fall back to slug so the order is deterministic. */
export function compareReleasesDesc(a: ReleaseEntry, b: ReleaseEntry): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  if (a.slug === b.slug) return 0;
  return a.slug < b.slug ? 1 : -1;
}

export interface ReleaseYearGroup {
  readonly year: number;
  readonly entries: readonly ReleaseEntry[];
}

/** Group an already sorted (newest-first) list into year sections, newest year first. */
export function groupReleasesByYear(entries: readonly ReleaseEntry[]): ReleaseYearGroup[] {
  const groups: { year: number; entries: ReleaseEntry[] }[] = [];
  for (const entry of entries) {
    const year = releaseYear(entry.date);
    const last = groups[groups.length - 1];
    if (last?.year === year) {
      last.entries.push(entry);
    } else {
      groups.push({ year, entries: [entry] });
    }
  }
  return groups;
}

/** Filter by lab id; `null` means every lab. Never mutates the input. */
export function filterReleasesByLab(
  entries: readonly ReleaseEntry[],
  lab: LabId | null,
): readonly ReleaseEntry[] {
  if (lab === null) return entries;
  return entries.filter((entry) => entry.lab === lab);
}

/** Per-lab counts in registry order, for the filter chips. */
export function countReleasesByLab(
  entries: readonly ReleaseEntry[],
): { lab: LabDefinition; count: number }[] {
  const counts = new Map<string, number>();
  for (const entry of entries) counts.set(entry.lab, (counts.get(entry.lab) ?? 0) + 1);
  return LABS.filter((lab) => (counts.get(lab.id) ?? 0) > 0).map((lab) => ({
    lab,
    count: counts.get(lab.id) ?? 0,
  }));
}
