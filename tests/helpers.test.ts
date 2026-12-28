import assert from "node:assert/strict";
import { test } from "node:test";
import {
  attachmentList,
  attachmentsChanged,
  channelLabel,
  diffRoles,
  formatBytes,
  maskInviteCode,
  permissionDiffLines,
  roleDiffLines,
  roleLabels,
  userLabel,
} from "../src/discord/events/helpers.js";

// 🧪 テスト: 表示ヘルパー（添付一覧・ロール差分）

// 🧪 ユーザー表示はメンション未解決でも名前が分かる平文併記
test("userLabel shows the plain username beside the mention", () => {
  assert.equal(userLabel({ id: "123", username: "taro" }), "taro (<@123>)");
  assert.equal(userLabel({ id: "123", username: "botkun", bot: true }), "botkun（Bot） (<@123>)");
  assert.equal(userLabel(null), "不明");
});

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

// 🧪 リンク範囲はファイル名だけで、サイズ補足はリンク外の平文
test("attachmentList keeps the size note outside the link", () => {
  const value = attachmentList(
    [{ id: "a1", name: "photo.png", url: "https://example.invalid/photo.png", size: 2048 }],
    true,
  );
  assert.equal(value, "- [photo.png](https://example.invalid/photo.png)（2.0 KB）");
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

test("roleDiffLines lists name, color, flags and permission changes", () => {
  const before = { name: "運営", color: 0, hoist: false, mentionable: false, permissions: 8n };
  assert.deepEqual(roleDiffLines(before, { ...before }), []);
  const lines = roleDiffLines(before, {
    name: "管理",
    color: 0x00ff00,
    hoist: true,
    mentionable: true,
    permissions: 16n,
  });
  assert.equal(lines.length, 6);
  assert.match(lines.join("\n"), /権限を追加: チャンネルの管理/);
  assert.match(lines.join("\n"), /権限を削除: 管理者/);
});

test("maskInviteCode keeps only the first two characters", () => {
  assert.equal(maskInviteCode("abcdef"), "ab***");
  assert.equal(maskInviteCode("ab"), "***");
});

test("channelLabel uses plain name with URL link (hidden-channel safe)", () => {
  assert.equal(channelLabel("g1", "c1", "運営"), "[#運営](https://discord.com/channels/g1/c1)");
  assert.equal(channelLabel("g1", "c1", null), "[チャンネル](https://discord.com/channels/g1/c1)");
});

test("roleLabels shows plain role names, falling back to IDs", () => {
  assert.equal(roleLabels(["r1"], new Map([["r1", "運営"]])), "@運営");
  assert.match(roleLabels(["r9"]), /r9/);
  assert.equal(roleLabels([]), "なし");
});

test("permissionDiffLines names added and removed permissions in Japanese", () => {
  // 📌 ViewChannel (1024) を追加、SendMessages (2048) を削除
  assert.deepEqual(permissionDiffLines(2048n, 1024n), [
    "権限を追加: チャンネルを見る",
    "権限を削除: メッセージを送信",
  ]);
  assert.deepEqual(permissionDiffLines(8n, 8n), []);
});
