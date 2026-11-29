import type { Signal, SourceKey } from "./types";

/** Round-robin order for the front-page edition. */
const SOURCE_ORDER: SourceKey[] = ["github", "arxiv", "huggingface"];

/**
 * The front page is an *edited* edition, not a raw top-30 slice. GitHub and
 * Hugging Face carry fetch-time timestamps while arXiv carries publication
 * dates, so a slow research week can let the two fast Sources fill all ten rail
 * rows. This interleaves each Source's own ranked order before re-sorting by
 * `rankScore`, guaranteeing every Source a voice in the ten rows.
 *
 * `/signals` does not use this helper: it shows the unedited, globally ranked
 * Wire and every Signal of every Source.
 */
export function selectEditionSignals(signals: Signal[], limit: number): Signal[] {
  if (limit <= 0) return [];

  const queues = new Map<SourceKey, Signal[]>(SOURCE_ORDER.map((source) => [source, []]));
  for (const signal of signals) {
    queues.get(signal.source)?.push(signal);
  }

  const picked: Signal[] = [];
  let depth = 0;
  while (picked.length < limit) {
    let added = false;
    for (const source of SOURCE_ORDER) {
      const next = queues.get(source)?.[depth];
      if (!next) continue;
      picked.push(next);
      added = true;
      if (picked.length >= limit) break;
    }
    if (!added) break;
    depth += 1;
  }

  return picked.sort((a, b) => b.rankScore - a.rankScore);
}
