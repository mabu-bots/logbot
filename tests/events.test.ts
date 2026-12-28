import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { Client } from "discord.js";
import { DEFAULT_PRIVACY_POLICY } from "../src/domain/privacy.js";
import { registerEvents } from "../src/discord/events/register.js";
import { LogSender } from "../src/discord/sendLog.js";
import { createLogger } from "../src/platform/logger.js";
import { LogConfigStore } from "../src/platform/store.js";

// 🧪 テスト: イベントハンドラのガード条件

type Handler = (...args: never[]) => Promise<void>;

interface SentPayload {
  embeds: Array<{
    data: {
      description?: string;
      fields?: Array<{ name: string; value: string }>;
    };
  }>;
}

function setup(t: { after: (fn: () => void) => void }) {
  const dir = mkdtempSync(join(tmpdir(), "logbot-events-test-"));
  const store = new LogConfigStore(dir);
  t.after(() => {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  });
  store.set("g1", "message_edit", "logch");
  store.set("g1", "message_delete", "logch");
  store.set("g1", "role_update", "logch");
  store.set("g1", "member_ban", "logch");
  store.set("g1", "guild_role_create", "logch");
  store.set("g1", "guild_role_update", "logch");
  store.set("g1", "thread_create", "logch");
  store.set("g1", "invite_create", "logch");
  store.set("g1", "emoji_delete", "logch");

  const sent: SentPayload[] = [];
  const logChannel = {
    isTextBased: () => true,
    send: async (payload: SentPayload) => {
      sent.push(payload);
      return { id: `sent-${sent.length}` };
    },
  };
  const handlers = new Map<string, Handler>();
  const fakeClient = {
    on: (event: string, handler: Handler) => {
      handlers.set(event, handler);
    },
    channels: {
      cache: new Map([["logch", logChannel]]),
      fetch: async () => logChannel,
    },
    guilds: {
      cache: new Map([["g1", { name: "テストサーバー" }]]),
      fetch: async () => ({ name: "テストサーバー" }),
    },
  };
  // 📌 Message bodies are opt-in under the privacy policy; these ported
  // tests exercise the content-recording behavior explicitly.
  const policy = { ...DEFAULT_PRIVACY_POLICY, includeMessageContent: true };
  const sender = new LogSender(
    fakeClient as unknown as Client,
    store,
    policy,
    createLogger("error"),
  );
  registerEvents(fakeClient as unknown as Client, sender, undefined, policy);
  return { handlers, sent };
}

function fieldValue(sent: SentPayload[], namePart: string): string | undefined {
  return sent[0]?.embeds[0]?.data.fields?.find((f) => f.name.includes(namePart))?.value;
}

test("messageUpdate with an uncached (partial) old message is skipped, not logged as an edit from empty", async (t) => {
  const { handlers, sent } = setup(t);
  const handler = handlers.get("messageUpdate")!;
  await handler(
    { partial: true, content: null } as never,
    {
      partial: false,
      guildId: "g1",
      author: { id: "u1", username: "taro", bot: false },
      channelId: "c1",
      id: "m1",
      content: "こんにちは",
    } as never,
  );
  assert.equal(sent.length, 0);
});

test("messageUpdate logs a real edit and ignores embed-only updates", async (t) => {
  const { handlers, sent } = setup(t);
  const handler = handlers.get("messageUpdate")!;
  const base = {
    partial: false,
    guildId: "g1",
    author: { id: "u1", username: "taro", bot: false },
    channelId: "c1",
    id: "m1",
  };
  await handler(
    { ...base, content: "同じ内容" } as never,
    { ...base, content: "同じ内容" } as never,
  );
  assert.equal(sent.length, 0, "same content (embed unfurl etc.) must not be logged");
  await handler(
    { ...base, content: "編集前テキスト" } as never,
    { ...base, content: "編集後テキスト" } as never,
  );
  assert.equal(sent.length, 1);
  assert.equal(fieldValue(sent, "編集前"), "編集前テキスト");
  assert.equal(fieldValue(sent, "編集後"), "編集後テキスト");
});

test("guildMemberUpdate with a partial old member does not invent added roles (regression)", async (t) => {
  const { handlers, sent } = setup(t);
  const handler = handlers.get("guildMemberUpdate")!;
  const newMember = {
    user: { id: "u2", username: "jiro", bot: false },
    roles: {
      cache: new Map([
        ["r1", {}],
        ["r2", {}],
      ]),
    },
    nickname: null,
    guild: { id: "g1" },
  };
  await handler(
    { partial: true, roles: { cache: new Map() }, nickname: null } as never,
    newMember as never,
  );
  assert.equal(sent.length, 0, "partial old member must be skipped");

  // 👤 キャッシュ済みの旧メンバーで実際にロールが追加された場合は記録する
  await handler(
    { partial: false, roles: { cache: new Map() }, nickname: null } as never,
    newMember as never,
  );
  assert.equal(sent.length, 1);
  assert.match(fieldValue(sent, "追加ロール") ?? "", /r1/);
  assert.doesNotMatch(fieldValue(sent, "追加ロール") ?? "", /<@&/);
});

test("guildBanAdd takes the reason only from the audit entry for THIS user (regression)", async (t) => {
  const { handlers, sent } = setup(t);
  const handler = handlers.get("guildBanAdd")!;
  const ban = {
    user: { id: "u9", username: "bad", bot: false },
    guild: {
      id: "g1",
      fetchAuditLogs: async () => ({
        entries: [
          { target: { id: "someone-else" }, reason: "別人のBAN理由" },
          { target: { id: "u9" }, reason: "スパム" },
        ],
      }),
    },
  };
  await handler(ban as never);
  assert.equal(sent.length, 1);
  assert.equal(fieldValue(sent, "理由"), "スパム");
});

test("guildBanAdd reports no reason when the newest audit entries are for other users", async (t) => {
  const { handlers, sent } = setup(t);
  const handler = handlers.get("guildBanAdd")!;
  const ban = {
    user: { id: "u9", username: "bad", bot: false },
    guild: {
      id: "g1",
      fetchAuditLogs: async () => ({
        entries: [{ target: { id: "someone-else" }, reason: "別人のBAN理由" }],
      }),
    },
  };
  await handler(ban as never);
  assert.equal(sent.length, 1);
  assert.equal(fieldValue(sent, "理由"), "—", "another user's reason must not be attributed");
});

test("messageDelete lists attachments with name, size and link", async (t) => {
  const { handlers, sent } = setup(t);
  const handler = handlers.get("messageDelete")!;
  await handler({
    guildId: "g1",
    author: { id: "u1", username: "taro", bot: false },
    channelId: "c1",
    id: "m1",
    content: "写真です",
    attachments: new Map([
      ["a1", { id: "a1", name: "photo.png", url: "https://example.invalid/photo.png", size: 2048 }],
    ]),
  } as never);
  assert.equal(sent.length, 1);
  assert.match(
    fieldValue(sent, "添付ファイル") ?? "",
    /\[photo\.png\]\(https:\/\/example\.invalid\/photo\.png\)（2\.0 KB）/,
  );
  assert.match(fieldValue(sent, "添付ファイル") ?? "", /example\.invalid\/photo\.png/);
});

test("messageUpdate logs an attachment-only change even when the body is unchanged", async (t) => {
  const { handlers, sent } = setup(t);
  const handler = handlers.get("messageUpdate")!;
  const base = {
    partial: false,
    guildId: "g1",
    author: { id: "u1", username: "taro", bot: false },
    channelId: "c1",
    id: "m1",
    content: "同じ内容",
  };
  await handler(
    {
      ...base,
      attachments: new Map([
        ["a1", { id: "a1", name: "a.png", url: "https://example.invalid/a.png", size: 100 }],
      ]),
    } as never,
    { ...base, attachments: new Map() } as never,
  );
  assert.equal(sent.length, 1);
  assert.match(fieldValue(sent, "添付ファイル") ?? "", /変更前/);
  assert.match(fieldValue(sent, "添付ファイル") ?? "", /変更後:\nなし/);
});

// 📌 サーバー構成ログ（#5 で追加した種別）

test("roleCreate logs the new role", async (t) => {
  const { handlers, sent } = setup(t);
  await handlers.get("roleCreate")!({
    id: "r1",
    name: "運営",
    guild: { id: "g1" },
  } as never);
  assert.equal(sent.length, 1);
  assert.match(fieldValue(sent, "ロール") ?? "", /@運営/);
});

test("roleUpdate logs only real diffs and ignores position-only changes", async (t) => {
  const { handlers, sent } = setup(t);
  const base = {
    id: "r1",
    name: "運営",
    color: 0,
    hoist: false,
    mentionable: false,
    permissions: { bitfield: 8n },
    guild: { id: "g1" },
  };
  // 📌 並び順だけの変更（差分なし）はログを出さない
  await handlers.get("roleUpdate")!(base as never, { ...base } as never);
  assert.equal(sent.length, 0);
  await handlers.get("roleUpdate")!(
    base as never,
    { ...base, name: "管理", color: 0xff0000 } as never,
  );
  assert.equal(sent.length, 1);
  assert.match(fieldValue(sent, "変更") ?? "", /名前: 運営 → 管理/);
  assert.match(fieldValue(sent, "変更") ?? "", /色: 色なし → #ff0000/);
});

test("threadCreate logs only newly created threads", async (t) => {
  const { handlers, sent } = setup(t);
  const thread = { id: "th1", name: "相談", guildId: "g1", parentId: "c1" };
  // 📌 既存スレッドへの参加・同期（newlyCreated=false）は出さない
  await handlers.get("threadCreate")!(thread as never, false as never);
  assert.equal(sent.length, 0);
  await handlers.get("threadCreate")!(thread as never, true as never);
  assert.equal(sent.length, 1);
  assert.match(fieldValue(sent, "スレッド") ?? "", /#相談/);
});

test("inviteCreate masks the invite code", async (t) => {
  const { handlers, sent } = setup(t);
  await handlers.get("inviteCreate")!({
    code: "abcdef",
    guild: { id: "g1" },
    channelId: "c1",
    inviter: { id: "u1", username: "alice" },
    expiresTimestamp: null,
    maxUses: 0,
  } as never);
  assert.equal(sent.length, 1);
  const code = fieldValue(sent, "コード") ?? "";
  assert.match(code, /ab\*\*\*/);
  assert.doesNotMatch(code, /abcdef/);
});

test("emojiDelete logs name and id", async (t) => {
  const { handlers, sent } = setup(t);
  await handlers.get("emojiDelete")!({
    id: "e1",
    name: "wave",
    guild: { id: "g1" },
  } as never);
  assert.equal(sent.length, 1);
  assert.match(fieldValue(sent, "名前") ?? "", /wave/);
});
