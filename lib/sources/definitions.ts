import type { SourceKey } from "../types.ts";

/**
 * The Wire's Sources, as pure data. The server pipeline and the client tabs
 * both read this file, so a new Source starts here: its typed fetcher map and
 * parser are the only other places the compiler insists on.
 */
export interface SourceDefinition {
  key: SourceKey;
  name: string;
  /** Host shown on every Signal row (`sourceLabel`). */
  host: string;
  /** Half-life used by `score × exp(-ageHours / halfLife)`. */
  halfLifeHours: number;
}

export const SOURCE_DEFINITIONS: readonly SourceDefinition[] = [
  { key: "github", name: "GitHub Trending", host: "github.com", halfLifeHours: 6 },
  { key: "arxiv", name: "arXiv", host: "arxiv.org", halfLifeHours: 168 },
  { key: "huggingface", name: "Hugging Face", host: "huggingface.co", halfLifeHours: 24 },
];

/** Render order for every Wire view, derived from the definitions above. */
export const SOURCE_ORDER: SourceKey[] = SOURCE_DEFINITIONS.map(
  (definition) => definition.key,
);
