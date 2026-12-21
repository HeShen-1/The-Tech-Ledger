import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const output = "lib/generated";
mkdirSync(output, { recursive: true });

function files(directory, pattern) {
  return readdirSync(directory).filter((name) => pattern.test(name)).sort()
    .map((name) => join(directory, name));
}

function writeBundle(filename, name, entries) {
  const source = `export const ${name} = ${JSON.stringify(entries, null, 2)} as const;\n`;
  writeFileSync(join(output, filename), source);
}

const digests = files("content/digest", /^\d{4}-\d{2}-\d{2}\.json$/).reverse().map((file) => {
  const issue = JSON.parse(readFileSync(file, "utf8"));
  if (file !== join("content/digest", `${issue.date}.json`) ||
      !Array.isArray(issue.items) || !issue.items.length) {
    throw new Error(`Invalid digest issue in ${file}`);
  }
  return issue;
});
const releases = files("content/releases", /^\d{4}\.json$/).flatMap((file) => {
  const entries = JSON.parse(readFileSync(file, "utf8"));
  if (!Array.isArray(entries)) throw new Error(`Expected release array in ${file}`);
  return entries;
});

writeBundle("digests-bundle.ts", "DIGEST_BUNDLE", digests);
writeBundle("releases-bundle.ts", "RELEASES_BUNDLE", releases);
