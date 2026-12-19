// ------------------------------------------------------------
// Import-boundary check for the layered architecture.
//
// Layers (a layer may import itself and the layers below it):
// discord  -> domain, platform, config
// domain   -> platform, config
// platform -> config
// config   -> (nothing else in src/)
//
// src/index.ts is the composition root and may import any layer.
// Only src/discord/ may import discord.js. Tests are exempt.
// ------------------------------------------------------------
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const srcRoot = join(root, "src");

const ALLOWED = {
  config: ["config"],
  platform: ["platform", "config"],
  domain: ["domain", "platform", "config"],
  discord: ["discord", "domain", "platform", "config"],
};

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) yield* walk(path);
    else if (path.endsWith(".ts")) yield path;
  }
}

function layerOf(path) {
  const rel = relative(srcRoot, path);
  const [first] = rel.split(sep);
  // --------------------
  // src/index.ts -> null
  // --------------------
  return first in ALLOWED ? first : null;
}

const violations = [];
for (const file of walk(srcRoot)) {
  const layer = layerOf(file);
  const text = readFileSync(file, "utf8");
  if (layer !== "discord" && /from\s+["']discord\.js["']/.test(text)) {
    violations.push(`${relative(root, file)} imports discord.js outside src/discord/`);
  }
  for (const match of text.matchAll(/(?:from\s+|import\s*\(\s*)["'](\.[^"']+)["']/g)) {
    const target = resolve(dirname(file), match[1].replace(/\.js$/, ".ts"));
    if (!target.startsWith(srcRoot)) continue;
    const targetLayer = layerOf(target);
    if (targetLayer === null) {
      violations.push(`${relative(root, file)} imports the composition root (${match[1]})`);
      continue;
    }
    // -------------------------------------
    // composition root may import any layer
    // -------------------------------------
    if (layer === null) continue;
    if (!ALLOWED[layer].includes(targetLayer)) {
      violations.push(`${relative(root, file)} (${layer}) -> ${targetLayer} (${match[1]})`);
    }
  }
}

if (violations.length > 0) {
  console.error(`Import boundary violations (${violations.length}):`);
  for (const v of violations) console.error(`  ${v}`);
  process.exit(1);
}
console.log("Import boundaries OK");
