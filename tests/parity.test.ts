import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { commandBuilders } from "../src/discord/app.js";
import {
  LOG_TYPES,
  LOG_TYPE_COLORS,
  LOG_TYPE_EMOJIS,
  LOG_TYPE_LABELS,
} from "../src/domain/logTypes.js";

// 📌 Fixture extracted from the production copy by compiling it and
// serializing its command builders and log-type catalogs. Updated in
// #5 when the log-type catalog grew from 12 to 21 types, and in the
// 2026-12-27 log review when it grew to 25 types.
interface Fixture {
  commands: Array<Record<string, unknown>>;
  logTypes: string[];
  labels: Record<string, string>;
  emojis: Record<string, string>;
  colors: Record<string, number>;
}

const fixture = JSON.parse(
  readFileSync(join(process.cwd(), "tests", "fixtures", "commands.json"), "utf8"),
) as Fixture;

test("slash command definitions match the production fixture exactly", () => {
  const actual = JSON.parse(JSON.stringify(commandBuilders.map((b) => b.toJSON()))) as Array<
    Record<string, unknown>
  >;
  assert.deepEqual(actual, fixture.commands);
  assert.deepEqual(
    actual.map((c) => c.name),
    ["log", "watching", "vc", "ping"],
  );
});

test("log type catalog matches the production fixture", () => {
  assert.deepEqual([...LOG_TYPES], fixture.logTypes);
  assert.equal(LOG_TYPES.length, 25);
  assert.deepEqual(LOG_TYPE_LABELS, fixture.labels);
  assert.deepEqual(LOG_TYPE_EMOJIS, fixture.emojis);
  assert.deepEqual(LOG_TYPE_COLORS, fixture.colors);
});
