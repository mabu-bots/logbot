// ------------------------------------------------------------
// Public-readiness scan: fail if personal infrastructure data or
// secrets leak into the repository.
//
// Checks (tracked text files only, node_modules/dist excluded):
// 1. Discord webhook URLs with a real-looking token part
// 2. Discord/GitHub token shapes, private keys
// 3. Snowflake-like IDs (17-20 digits) outside the allowlist.
// Test fixtures use obviously fake IDs (repeated digits,
// 1000000000000000xx, 123456789012345678).
// 4. Private IPs and personal-infrastructure names
// 5. The legacy bot-suite name outside the parity fixture
//
// History mode (--history) additionally scans every added line in the
// history reachable from HEAD, for material removed from the working
// tree but still present in the current branch history. It deliberately
// does not scan other refs: pre-redesign archive branches/tags and old
// release tags are retained legacy history outside the current branch,
// and scanning them would fail CI on material this redesign removed.
// ------------------------------------------------------------
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SKIP_DIRS = new Set(["node_modules", "dist", ".git", "data"]);
const TEXT_EXT = /\.(ts|js|mjs|cjs|json|md|yml|yaml|sh|bat|sql|example|service|txt)$/;

const SNOWFLAKE_ALLOWED = [
  /^(\d)\1{16,19}$/, // repeated-digit fakes, e.g. 111111111111111111
  /^10{15}\d{2}$/,
  /^1234567890\d{8}$/,
  /^20{15}\d{2}$/,
];

// ------------------------------------------------------------
// Legacy name, assembled from fragments so this script itself does
// not contain the literal it searches for.
// ------------------------------------------------------------
const LEGACY_NAME = new RegExp("p" + "1228", "i");
// ------------------------------------------------------------
// Personal-infrastructure names, assembled from fragments so this
// script does not contain the literals it searches for.
// ------------------------------------------------------------
const INFRA_NAME = new RegExp(["tail" + "scale", "cono" + "ha", "\\.ts\\.net\\b"].join("|"), "i");
const LEGACY_NAME_ALLOWED = new Set(["tests/fixtures/commands.json", "scripts/check-public.mjs"]);

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) yield* walk(path);
    else if (TEXT_EXT.test(entry) || entry === ".env.example") yield path;
  }
}

function scanLine(line, at, problems, rel) {
  if (/discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]{20,}/.test(line)) {
    problems.push(`${at}: Discord webhook URL with token`);
  }
  if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(line)) {
    problems.push(`${at}: private key material`);
  }
  if (/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b|github_pat_[A-Za-z0-9_]{20,}/.test(line)) {
    problems.push(`${at}: GitHub token`);
  }
  if (/\b[\w-]{24,}\.[\w-]{6}\.[\w-]{27,}\b/.test(line)) {
    problems.push(`${at}: Discord bot token shape`);
  }
  if (INFRA_NAME.test(line)) {
    problems.push(`${at}: personal infrastructure name`);
  }
  for (const match of line.matchAll(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g)) {
    if (!match[0].startsWith("127.") && match[0] !== "0.0.0.0") {
      problems.push(`${at}: non-loopback IPv4 ${match[0]}`);
    }
  }
  for (const match of line.matchAll(/\b\d{17,20}\b/g)) {
    if (!SNOWFLAKE_ALLOWED.some((pattern) => pattern.test(match[0]))) {
      problems.push(`${at}: snowflake-like ID ${match[0]}`);
    }
  }
  if (LEGACY_NAME.test(line) && !LEGACY_NAME_ALLOWED.has(rel)) {
    problems.push(`${at}: legacy name outside the parity fixture`);
  }
}

const problems = [];
for (const file of walk(root)) {
  const rel = relative(root, file).split(sep).join("/");
  if (rel === "package-lock.json") continue;
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, index) => {
    scanLine(line, `${rel}:${index + 1}`, problems, rel);
  });
}

if (process.argv.includes("--history")) {
  const patch = execFileSync(
    "git",
    ["log", "HEAD", "-p", "-U0", "--", ".", ":!package-lock.json"],
    { cwd: root, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 },
  );
  let commit = "?";
  let file = "";
  for (const line of patch.split("\n")) {
    if (line.startsWith("commit ")) commit = line.slice(7, 14);
    if (line.startsWith("+++ b/")) file = line.slice(6);
    if (!line.startsWith("+") || line.startsWith("+++")) continue;
    if (file === "scripts/check-public.mjs") continue;
    scanLine(line.slice(1), `history@${commit} ${file}`, problems, file);
  }
}

if (problems.length > 0) {
  console.error(`Public-readiness problems (${problems.length}):`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log("Public-readiness scan OK");
