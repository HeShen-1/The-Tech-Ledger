// OpenNext's route cache is not a Workers static asset. Copy only the public
// article documents, never cache metadata, Flight payloads or source JSON.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const read = file => readFileSync(file, "utf8");
const id = read(".next/BUILD_ID").trim();
if (!/^[\w-]+$/.test(id) || read(".open-next/assets/BUILD_ID").trim() !== id) {
  throw new Error("Digest assets and Next build IDs differ");
}

const prefix = `/_ledger/${id}`;
const { headers } = JSON.parse(read(".next/routes-manifest.json")).headers.find(rule => rule.source === "/(.*)");
const { routes } = JSON.parse(read(".next/prerender-manifest.json"));
const { items } = JSON.parse(read(".next/server/app/search-index.json.body"));
const articles = items.filter(item => item.kind === "digest");
for (const { date, n } of articles) {
  const path = `/digest/${date}/${n}`;
  if (!/^\/digest\/\d{4}-\d{2}-\d{2}\/[1-9]\d*$/.test(path) ||
      routes[path]?.srcRoute !== "/digest/[date]/[n]" || routes[path].response !== "complete") {
    throw new Error("Missing or invalid prerendered Digest Item");
  }
  const destination = `.open-next/assets${prefix}${path}.html`;
  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(`.next/server/app${path}.html`, destination);
}
const config = { prefix, headers: Object.fromEntries(headers.map(({ key, value }) => [key, value])) };
writeFileSync(".open-next/digest-assets.mjs", `export default ${JSON.stringify(config)};\n`);
console.log(`[assets] ${articles.length} Digest Item HTML documents`);
