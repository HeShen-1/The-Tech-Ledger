import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const externalRepo = process.env.DIGEST_CONTENT_REPO?.trim();
const externalRef = process.env.DIGEST_CONTENT_REF?.trim() || "main";
const externalToken =
  process.env.DIGEST_CONTENT_TOKEN?.trim() || process.env.GH_TOKEN?.trim() || "";

// In Cloudflare Workers Builds (where DIGEST_CONTENT_REPO is configured),
// `npm ci` triggers `postinstall` right before `npm run cf:build` → `prebuild`.
// Skipping the external tarball download during `postinstall` avoids fetching
// the private archive twice in a single deploy while still letting fresh local
// clones and GitHub CI (which lack DIGEST_CONTENT_REPO) generate local bundles.
if (process.env.npm_lifecycle_event === "postinstall" && externalRepo) {
  console.log("[bundles] skipped external fetch during postinstall (will run in prebuild)");
  process.exit(0);
}

const output = "lib/generated";
mkdirSync(output, { recursive: true });

function files(directory, pattern) {
  return readdirSync(directory)
    .filter((name) => pattern.test(name))
    .sort()
    .map((name) => join(directory, name));
}

function writeBundle(filename, source) {
  writeFileSync(join(output, filename), source);
}

function readDigestsFromDir(directory) {
  return files(directory, /^\d{4}-\d{2}-\d{2}\.json$/)
    .reverse()
    .map((file) => {
      const issue = JSON.parse(readFileSync(file, "utf8"));
      if (
        file !== join(directory, `${issue.date}.json`) ||
        !Array.isArray(issue.items) ||
        !issue.items.length
      ) {
        throw new Error(`Invalid digest issue in ${file}`);
      }
      return issue;
    });
}

async function fetchExternalDigests(repo, ref, token) {
  const url = `https://api.github.com/repos/${repo}/tarball/${encodeURIComponent(ref)}`;
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "The-Tech-Ledger-Bundler/1.0",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const res = await fetch(url, { headers, redirect: "follow" });
  if (!res.ok) {
    throw new Error(
      `Failed to fetch DIGEST_CONTENT_REPO (${repo}@${ref}): HTTP ${res.status}`,
    );
  }
  const tmp = mkdtempSync(join(tmpdir(), "ledger-external-digests-"));
  try {
    const tarball = join(tmp, "archive.tar.gz");
    const extractDir = join(tmp, "extracted");
    mkdirSync(extractDir, { recursive: true });
    writeFileSync(tarball, Buffer.from(await res.arrayBuffer()));
    execFileSync("tar", ["-xzf", tarball, "-C", extractDir]);
    const roots = readdirSync(extractDir);
    if (roots.length === 0) {
      throw new Error(`Empty archive from DIGEST_CONTENT_REPO (${repo}@${ref})`);
    }
    const digestDir = join(extractDir, roots[0], "content", "digest");
    const issues = readDigestsFromDir(digestDir);
    if (issues.length === 0) {
      throw new Error(`No digest issues found in ${repo}@${ref}:content/digest`);
    }
    return issues;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

let digests;
let digestSource = "local";
if (externalRepo) {
  digests = await fetchExternalDigests(externalRepo, externalRef, externalToken);
  digestSource = "external";
} else {
  digests = readDigestsFromDir("content/digest");
}

const releases = files("content/releases", /^\d{4}\.json$/).flatMap((file) => {
  const entries = JSON.parse(readFileSync(file, "utf8"));
  if (!Array.isArray(entries)) throw new Error(`Expected release array in ${file}`);
  return entries;
});

// Emit compact JSON.parse payloads with explicit types instead of gigantic
// `as const` object literals so tsc, Turbopack, and workerd stay fast.
writeBundle(
  "digests-bundle.ts",
  `import type { Digest } from "../digest.ts";\n` +
    `export const DIGEST_BUNDLE_SOURCE: "local" | "external" = ${JSON.stringify(digestSource)};\n` +
    `export const DIGEST_BUNDLE: readonly Digest[] = JSON.parse(${JSON.stringify(JSON.stringify(digests))}) as readonly Digest[];\n`,
);
writeBundle(
  "releases-bundle.ts",
  `export const RELEASES_BUNDLE: readonly unknown[] = JSON.parse(${JSON.stringify(JSON.stringify(releases))}) as readonly unknown[];\n`,
);
console.log(
  `[bundles] digests=${digests.length} (source=${digestSource}), releases=${releases.length}`,
);
