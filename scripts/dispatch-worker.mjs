#!/usr/bin/env node
/**
 * The Tech Ledger standardized Orca worker dispatcher.
 * Mechanically enforces AGENTS.md model whitelists, effort levels,
 * frontend file-count caps, lane invariants, and review scopes.
 *
 * Usage:
 *   node scripts/dispatch-worker.mjs --lane backend [--backend-tier fast|flagship] [--model <m>] [--effort <e>] --task-title "..." --spec-file <path> [--worktree current|new-child --name <slug>] [--dry-run]
 *   node scripts/dispatch-worker.mjs --lane frontend [--frontend-tier flagship|logic|fast|lite] [--model <m>] [--effort <e>] --task-title "..." --spec-file <path> [--worktree current|new-child --name <slug>] [--scope-files <n>] [--allow-large-scope "<reason>"] [--dry-run]
 *   node scripts/dispatch-worker.mjs --lane review [--agent antigravity|codex] [--model <m>] [--effort <e>] [--review-scope backend-critical|milestone|standard] [--review-mode full|incremental] [--base-commit <ref>] --task-title "..." --spec-file <path> [--dry-run]
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ALLOWED_CODEX_MODELS = new Set([
  "gpt-6.3-astra",
  "gpt-6.2-sol",
  "gpt-6.2-astra",
]);
const ALLOWED_CODEX_EFFORTS = new Set(["medium", "high", "xhigh"]);
const ALLOWED_GEMINI_MODELS = new Set([
  "gemini-4-neon",
  "gemini-4-hydrogen",
  "gemini-4-carbon",
]);
const ALLOWED_GEMINI_EFFORTS = new Set(["medium", "high"]);
const ALLOWED_BACKEND_TIERS = new Set(["fast", "flagship"]);
const ALLOWED_FRONTEND_TIERS = new Set(["flagship", "logic", "fast", "lite"]);
const ALLOWED_REVIEW_MODES = new Set(["full", "incremental"]);
const ALLOWED_REVIEW_SCOPES = new Set(["backend-critical", "milestone", "standard"]);
const MAX_FRONTEND_FILES_PER_WORKER = 12;

function detectCurrentBranch(cwd = process.cwd()) {
  const res = spawnSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
    cwd,
    encoding: "utf8",
  });
  if (res.status !== 0) return null;
  const branch = (res.stdout || "").trim();
  if (!branch || branch === "HEAD") return null;
  return branch;
}

function countFrontendTargetFiles(specText) {
  const matches =
    specText.match(/(?:components|app)\/[A-Za-z0-9_./()[\]-]+\.(?:tsx?|css)/g) || [];
  const unique = new Set(matches.filter((p) => !p.includes("*")));
  return [...unique];
}

function buildFrontendPreamble(isIsolatedWorktree) {
  const scopeNote = isIsolatedWorktree
    ? "Stay strictly inside the files assigned in this spec so parallel worktrees merge with zero conflicts. Commit your work on the worktree branch when done."
    : "Stay strictly inside the files assigned in this spec.";
  return `## [Injected] The Tech Ledger Frontend Invariants
- **Newsprint Design Law (non-negotiable)**: 0px border-radius everywhere; no soft shadows (hover lift = \`shadow-[4px_4px_0_0_#111111]\` with \`-translate-x-0.5 -translate-y-0.5\`); no dark mode, no gradients, no blur; accent red \`#CC0000\` rationed (<1%) and NEVER as text on black \`#111111\`; touch targets \`>= 44x44px\`; visible focus rings; respect \`prefers-reduced-motion\`.
- **Conventions**: TypeScript strict, \`import type\` for types, no \`any\`, no \`console.log\`, pure modules stay client-safe, relative imports inside \`lib/\` use \`.ts\` extension.
- **Verification**: run \`npx tsc --noEmit && npm run lint && npm test\` before finishing (and report exact output).
- **Scope**: ${scopeNote}

---
`;
}

function buildBackendPreamble(isIsolatedWorktree) {
  const scopeNote = isIsolatedWorktree
    ? "Stay strictly inside the files assigned in this spec so parallel worktrees merge with zero conflicts. Commit your work on the worktree branch when done."
    : "Stay strictly inside the files assigned in this spec.";
  return `## [Injected] The Tech Ledger Backend & Pipeline Invariants
- **Seven Caching & Pipeline Invariants**: UTC hourly cache keys (\`trending:hourly:v3:YYYY-MM-DDTHH\`, \`markets:hourly:v1:YYYY-MM-DDTHH\`); single-flight dedup; never cache empty or unhealthy payloads; per-Source normalization; \`kvAvailable()\` guard on every KV call; UTC everywhere; \`fetchCache = "force-no-store"\` on KV-reading routes.
- **Conventions**: TypeScript strict, \`import type\` for types, no \`any\`, no \`console.log\` (use \`console.error\` only), relative imports inside \`lib/\` MUST include the \`.ts\` extension so \`node --test\` resolves them directly.
- **Verification**: run \`npx tsc --noEmit && npm run lint && npm test\` before finishing (and report exact output).
- **Scope**: ${scopeNote}

---
`;
}

function buildReviewPreamble(reviewMode, reviewScope, baseCommit) {
  const diffHint = baseCommit
    ? `\n- **Scope**: focus strictly on \`git diff ${baseCommit}..HEAD\` and uncommitted changes; skip unrelated files.`
    : "";
  if (reviewMode === "incremental") {
    return `## [Injected] The Tech Ledger Incremental Re-Review (fast, read-only)
- **Read-only**: do not edit files or re-run heavy builds. Verify every previous P0/P1 is closed, grep for sibling regressions, and check test coverage.${diffHint}
- **Verdict**: report \`NEEDS_FIX\` only if a real P0/P1 remains; otherwise \`PASS\` in <= 15 lines.

---
`;
  }
  const focus =
    reviewScope === "backend-critical"
      ? "caching invariants, UTC consistency, parser/API resilience, security headers/regexes, KV guards, and search/RSS bounds."
      : "cross-cutting P0/P1 defects: hydration/UTC bugs, broken links/anchors, Newsprint design-law violations (red-on-black, radius, gradients, <44px targets), bilingual consistency, caching/pipeline regressions, and security issues.";
  return `## [Injected] The Tech Ledger Independent Review (read-only, P0/P1 only)
- **Read-only**: do not modify files; rely on static inspection and targeted greps.${diffHint}
- **Focus (${reviewScope})**: ${focus}
- **Verdict**: list only verified P0/P1 findings with \`file:line\`, trigger path, and fix; return \`PASS\` if 0 P0/P1 remain.

---
`;
}

function normalizeGemini(rawModel, rawEffort, defaultModel, defaultEffort, allowedModels, label) {
  let model = defaultModel;
  let effort = rawEffort || defaultEffort;
  if (rawModel) {
    const match = rawModel.match(/^(gemini-4-(?:neon|hydrogen|carbon))-(low|medium|high|xhigh)$/);
    if (match) {
      model = match[1];
      if (!rawEffort) effort = match[2];
    } else if (ALLOWED_GEMINI_MODELS.has(rawModel)) {
      model = rawModel;
      if (!rawEffort && model === "gemini-4-carbon") effort = "medium";
    } else {
      console.error(`Rejected: ${label} only allows Gemini models (${[...allowedModels].join(", ")}), got ${rawModel}`);
      process.exit(1);
    }
  }
  if (!allowedModels.has(model)) {
    console.error(`Rejected: ${label} only allows ${[...allowedModels].join(", ")}, got ${model}`);
    process.exit(1);
  }
  if (!ALLOWED_GEMINI_EFFORTS.has(effort)) {
    console.error(`Rejected: Gemini (${model}) effort must be medium or high, got ${effort}`);
    process.exit(1);
  }
  return { model, effort };
}

const args = process.argv.slice(2);
const opts = {
  worktree: "current",
  effort: undefined,
  backendTier: "fast",
  frontendTier: "fast",
  reviewMode: "full",
  reviewScope: "milestone",
  dryRun: false,
  keepSpec: false,
  keepOpen: false,
};

for (let i = 0; i < args.length; i++) {
  const k = args[i];
  if (k === "--dry-run") opts.dryRun = true;
  else if (k === "--keep-open") opts.keepOpen = true;
  else if (k === "--keep-spec") opts.keepSpec = true;
  else if (k.startsWith("--") && args[i + 1] !== undefined) {
    const key = k.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    opts[key] = args[++i];
  }
}

if (!["frontend", "backend", "review"].includes(opts.lane)) {
  console.error("Error: --lane must be backend, frontend, or review");
  process.exit(1);
}
if (!opts.taskTitle || (!opts.specFile && !opts.spec)) {
  console.error("Error: --task-title and (--spec-file or --spec) are required");
  process.exit(1);
}
if ((opts.worktree === "new-child" || opts.worktree === "new-top-level") && !opts.name) {
  console.error(`Error: --worktree ${opts.worktree} requires --name <short-slug>`);
  process.exit(1);
}
if (!ALLOWED_BACKEND_TIERS.has(opts.backendTier)) {
  console.error(`Rejected: invalid --backend-tier ${opts.backendTier}`);
  process.exit(1);
}
if (!ALLOWED_FRONTEND_TIERS.has(opts.frontendTier)) {
  console.error(`Rejected: invalid --frontend-tier ${opts.frontendTier}`);
  process.exit(1);
}
if (!ALLOWED_REVIEW_MODES.has(opts.reviewMode)) {
  console.error(`Rejected: invalid --review-mode ${opts.reviewMode}`);
  process.exit(1);
}
if (!ALLOWED_REVIEW_SCOPES.has(opts.reviewScope)) {
  console.error(`Rejected: invalid --review-scope ${opts.reviewScope}`);
  process.exit(1);
}

const rawSpec = opts.specFile ? readFileSync(resolve(opts.specFile), "utf8") : opts.spec;
const isIsolatedWorktree = opts.worktree !== "current";
let resolvedBaseBranch = opts.baseBranch || null;
if ((opts.worktree === "new-child" || opts.worktree === "new-top-level") && !resolvedBaseBranch) {
  resolvedBaseBranch = detectCurrentBranch(process.cwd());
}

let agent;
let model;
let effort;
let preamble;

if (opts.lane === "frontend") {
  const parsedFiles = countFrontendTargetFiles(rawSpec);
  const declaredCount = opts.scopeFiles ? Number(opts.scopeFiles) : 0;
  const effectiveCount = Math.max(parsedFiles.length, Number.isFinite(declaredCount) ? declaredCount : 0);
  if (effectiveCount > MAX_FRONTEND_FILES_PER_WORKER && !opts.allowLargeScope) {
    console.error(
      `[Gate] Frontend worker targets ${effectiveCount} files (limit ${MAX_FRONTEND_FILES_PER_WORKER}). Split into parallel lanes or pass --allow-large-scope "<reason>".`,
    );
    process.exit(1);
  }

  if (opts.frontendTier === "flagship") {
    const normalized = normalizeGemini(opts.model, opts.effort, "gemini-4-neon", "high", new Set(["gemini-4-neon"]), "frontend flagship");
    agent = "antigravity";
    model = normalized.model;
    effort = normalized.effort;
  } else if (opts.frontendTier === "logic") {
    model = opts.model || "gpt-6.2-sol";
    if (!ALLOWED_CODEX_MODELS.has(model)) {
      console.error(`Rejected: model ${model} not in Codex whitelist`);
      process.exit(1);
    }
    effort = opts.effort || "high";
    if (!ALLOWED_CODEX_EFFORTS.has(effort)) {
      console.error(`Rejected: Codex effort must be medium/high/xhigh, got ${effort}`);
      process.exit(1);
    }
    agent = "codex";
  } else if (opts.frontendTier === "lite") {
    const normalized = normalizeGemini(opts.model, opts.effort, "gemini-4-carbon", "medium", new Set(["gemini-4-carbon"]), "frontend lite");
    agent = "antigravity";
    model = normalized.model;
    effort = normalized.effort;
  } else {
    const normalized = normalizeGemini(opts.model, opts.effort, "gemini-4-hydrogen", "high", new Set(["gemini-4-hydrogen", "gemini-4-carbon"]), "frontend fast");
    agent = "antigravity";
    model = normalized.model;
    effort = normalized.effort;
  }
  preamble = buildFrontendPreamble(isIsolatedWorktree);
} else if (opts.lane === "review") {
  const defaultEffort = opts.reviewMode === "incremental" ? "medium" : opts.reviewScope === "backend-critical" ? "high" : "medium";
  if (opts.agent === "codex") {
    model = opts.model || "gpt-6.2-sol";
    if (!ALLOWED_CODEX_MODELS.has(model)) {
      console.error(`Rejected: review Codex model ${model} not in whitelist`);
      process.exit(1);
    }
    effort = opts.effort || defaultEffort;
    if (!ALLOWED_CODEX_EFFORTS.has(effort)) {
      console.error(`Rejected: Codex effort must be medium/high/xhigh, got ${effort}`);
      process.exit(1);
    }
    if (opts.reviewMode === "incremental" && effort !== "medium") {
      console.error("[Gate] Incremental review requires medium effort");
      process.exit(1);
    }
    agent = "codex";
  } else {
    const defaultModel = opts.reviewMode === "incremental" ? "gemini-4-carbon" : "gemini-4-neon";
    const normalized = normalizeGemini(opts.model, opts.effort, defaultModel, defaultEffort, new Set(["gemini-4-neon", "gemini-4-carbon"]), "review");
    if (opts.reviewMode === "incremental" && normalized.effort !== "medium") {
      console.error("[Gate] Incremental review requires medium effort");
      process.exit(1);
    }
    agent = "antigravity";
    model = normalized.model;
    effort = normalized.effort;
  }
  preamble = buildReviewPreamble(opts.reviewMode, opts.reviewScope, opts.baseCommit);
} else {
  if (opts.agent && opts.agent !== "codex") {
    console.error(`Rejected: backend lane requires codex (GPT), got ${opts.agent}`);
    process.exit(1);
  }
  model = opts.model || (opts.backendTier === "flagship" ? "gpt-6.3-astra" : "gpt-6.2-sol");
  if (!ALLOWED_CODEX_MODELS.has(model)) {
    console.error(`Rejected: backend model ${model} not in Codex whitelist`);
    process.exit(1);
  }
  effort = opts.effort || "high";
  if (!ALLOWED_CODEX_EFFORTS.has(effort)) {
    console.error(`Rejected: Codex effort must be medium/high/xhigh, got ${effort}`);
    process.exit(1);
  }
  agent = "codex";
  preamble = buildBackendPreamble(isIsolatedWorktree);
}

const orcaBin = process.env.ORCA_CLI_COMMAND || (process.platform === "linux" ? "orca-ide" : "orca");
const tempDir = mkdtempSync(join(tmpdir(), "ledger-dispatch-"));
const mergedSpecPath = join(tempDir, `${opts.lane}-spec.md`);
writeFileSync(mergedSpecPath, preamble + rawSpec, "utf8");

const cmdArgs = [
  "orchestration",
  "worker-start",
  ...(opts.on ? ["--on", opts.on] : ["--environment", "local"]),
  "--worktree",
  opts.worktree,
  "--agent",
  agent,
  "--model",
  model,
  "--task-title",
  opts.taskTitle,
  "--spec-file",
  mergedSpecPath,
  "--json",
];
if (opts.name) cmdArgs.push("--name", opts.name);
if (opts.repo) cmdArgs.push("--repo", opts.repo);
if (resolvedBaseBranch) cmdArgs.push("--base-branch", resolvedBaseBranch);
if (effort) cmdArgs.push("--effort", effort);
if (opts.run) cmdArgs.push("--run", opts.run);
if (opts.keepOpen) cmdArgs.push("--keep-open");

console.error(
  `[dispatch] lane=${opts.lane} agent=${agent} model=${model}(${effort}) worktree=${opts.worktree}${resolvedBaseBranch ? ` base=${resolvedBaseBranch}` : ""}`,
);

try {
  if (opts.dryRun) {
    console.log(
      JSON.stringify(
        {
          dryRun: true,
          lane: opts.lane,
          agent,
          model,
          effort,
          baseBranch: resolvedBaseBranch,
          command: [orcaBin, ...cmdArgs],
        },
        null,
        2,
      ),
    );
    process.exit(0);
  }

  const res = spawnSync(orcaBin, cmdArgs, { stdio: "inherit" });
  process.exit(res.status ?? 1);
} finally {
  if (!opts.keepSpec) {
    rmSync(tempDir, { recursive: true, force: true });
  }
}
