import assert from "node:assert/strict";
import { test } from "node:test";
import {
  attachmentList,
  attachmentsChanged,
  diffRoles,
  formatBytes,
} from "../src/discord/events/helpers.js";

// 🧪 テスト: 表示ヘルパー（添付一覧・ロール差分）

test("attachmentList hides names and URLs when content recording is off", () => {
  const value = attachmentList(
    [{ id: "a1", name: "secret.png", url: "https://example.invalid/secret.png", size: 10 }],
    false,
  );
  assert.equal(value, "1件（内容は記録されていません）");
  assert.doesNotMatch(value, /secret/);
});

test("attachmentList caps the list at ten entries", () => {
  const items = Array.from({ length: 12 }, (_, index) => ({
    id: `a${index}`,
    name: `f${index}.txt`,
    size: 1,
  }));
  const value = attachmentList(items, true);
  assert.match(value, /…ほか2件/);
  assert.doesNotMatch(value, /f10\.txt/);
});

test("attachmentsChanged compares by id regardless of order", () => {
  assert.equal(attachmentsChanged([{ id: "a" }, { id: "b" }], [{ id: "b" }, { id: "a" }]), false);
  assert.equal(attachmentsChanged([{ id: "a" }], [{ id: "b" }]), true);
  assert.equal(attachmentsChanged([], []), false);
});

test("formatBytes uses readable units", () => {
  assert.equal(formatBytes(512), "512 B");
  assert.equal(formatBytes(2048), "2.0 KB");
  assert.equal(formatBytes(5 * 1024 * 1024), "5.0 MB");
  assert.equal(formatBytes(undefined), "サイズ不明");
});

test("diffRoles returns only added and removed roles", () => {
  assert.deepEqual(diffRoles(["r1", "r2"], ["r2", "r3"]), {
    added: ["r3"],
    removed: ["r1"],
  });
  assert.deepEqual(diffRoles(["r1"], ["r1"]), { added: [], removed: [] });
});
