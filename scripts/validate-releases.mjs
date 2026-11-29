#!/usr/bin/env node
/**
 * Validate the Model Releases dataset and print a summary.
 *
 *   node scripts/validate-releases.mjs            # whole dataset
 *   node scripts/validate-releases.mjs --file content/releases/2025.json
 *
 * Wired as `npm run validate:releases`; the same schema validates at build time,
 * so this script exists for authors to check a file before committing it.
 */
import { readFileSync } from "node:fs";
import { loadReleases, releaseFiles } from "../lib/releases.ts";
import {
  RELEASE_TYPES,
  countReleasesByLab,
  releaseYear,
  validateReleaseEntries,
} from "../lib/releases/schema.ts";

const args = process.argv.slice(2);
const fileIndex = args.indexOf("--file");
const single = fileIndex >= 0 ? args[fileIndex + 1] : null;

function summarise(label, entries) {
  const years = [...new Set(entries.map((entry) => releaseYear(entry.date)))].sort();
  const labs = countReleasesByLab(entries);
  const types = RELEASE_TYPES.map((type) => [type, entries.filter((e) => e.type === type).length]);
  const open = entries.filter((entry) => entry.openWeights).length;

  console.log(`\n${label}`);
  console.log(`  entries : ${entries.length}`);
  console.log(`  span    : ${years[0] ?? "—"} → ${years[years.length - 1] ?? "—"} (${years.length} years)`);
  console.log(`  labs    : ${labs.length} — ${labs.map(({ lab, count }) => `${lab.name} ${count}`).join(", ")}`);
  console.log(`  types   : ${types.map(([type, count]) => `${type} ${count}`).join(", ")}`);
  console.log(`  weights : ${open} open / ${entries.length - open} closed`);
}

try {
  if (single) {
    const entries = validateReleaseEntries(
      JSON.parse(readFileSync(single, "utf8")),
      single,
    );
    summarise(single, entries);
    const expectedYear = Number(single.match(/(\d{4})\.json$/)?.[1]);
    if (expectedYear) {
      const stray = entries.filter((entry) => releaseYear(entry.date) !== expectedYear);
      if (stray.length > 0) {
        console.error(
          `\n[releases] ${single}: ${stray.length} entr${stray.length === 1 ? "y" : "ies"} belong in another year: ${stray
            .map((entry) => entry.slug)
            .join(", ")}`,
        );
        process.exit(1);
      }
    }
    console.log("\nOK");
  } else {
    const entries = loadReleases();
    if (releaseFiles().length === 0) {
      console.error("[releases] no content/releases/*.json files found");
      process.exit(1);
    }
    summarise(`content/releases/*.json (${releaseFiles().join(", ")})`, entries);
    console.log("\nOK — the whole dataset validates.");
  }
} catch (error) {
  console.error(`\n${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
