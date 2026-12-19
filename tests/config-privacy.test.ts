import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { Client } from "discord.js";
import { ConfigError, parseConfig } from "../src/config/env.js";
import {
  CONTENT_NOT_RECORDED,
  DEFAULT_PRIVACY_POLICY,
  isLogTypeEnabled,
  isMessageLogExcluded,
} from "../src/domain/privacy.js";
import { registerEvents } from "../src/discord/events/register.js";
import { sweepExpiredLogs } from "../src/discord/retention.js";
import { LogSender } from "../src/discord/sendLog.js";
import { createLogger } from "../src/platform/logger.js";
import { LogConfigStore } from "../src/platform/store.js";

test("config defaults are privacy-safe", () => {
  const config = parseConfig({}, { cwd: "/srv/bot" });
  assert.equal(config.token, null);
  assert.equal(config.dataDir, "/srv/bot/data");
  assert.equal(config.enableGuildMembersIntent, false);
  assert.equal(config.privacy.includeMessageContent, false);
  assert.equal(config.privacy.enabledLogTypes, null);
  assert.equal(config.privacy.retentionDays, 30);
  assert.equal(config.logLevel, "info");
  assert.deepEqual(config.warnings, []);
});

test("config: old env names keep working", () => {
  const config = parseConfig({
    DISCORD_TOKEN: " dummy ",
    DISCORD_APPLICATION_ID: "123",
    DATA_DIR: "/old/data",
    WATCHING_TEXT: "見守り中",
    DB_BACKUP_ON_START: "false",
    DB_BACKUP_RETENTION: "3",
    DISCORD_GUILD_IDS: "111,222",
  });
  assert.equal(config.token, "dummy");
  assert.equal(config.applicationId, "123");
  assert.equal(config.dataDir, "/old/data");
  assert.equal(config.watchingText, "見守り中");
  assert.equal(config.backupOnStart, false);
  assert.equal(config.backupRetention, 3);
  assert.deepEqual(config.guildIds, ["111", "222"]);
  // ----------------------------------------------------------
  // LOGBOT_DATA_DIR takes precedence over the legacy DATA_DIR.
  // ----------------------------------------------------------
  assert.equal(parseConfig({ DATA_DIR: "/old", LOGBOT_DATA_DIR: "/new" }).dataDir, "/new");
});

test("config: token/application id required only when asked", () => {
  assert.throws(() => parseConfig({}, { requireToken: true }), /DISCORD_TOKEN is required/);
  assert.throws(
    () => parseConfig({ DISCORD_TOKEN: "x" }, { requireToken: true, requireApplicationId: true }),
    /DISCORD_TOKEN and DISCORD_APPLICATION_ID are required/,
  );
});

test("config: privacy env parsing and validation", () => {
  const config = parseConfig({
    LOG_MESSAGE_CONTENT: "true",
    ENABLE_GUILD_MEMBERS_INTENT: "true",
    LOG_ENABLED_TYPES: "voice, member_join",
    LOG_EXCLUDED_CHANNEL_IDS: "111111111111111111, 222222222222222222",
    LOG_EXCLUDED_USER_IDS: "333333333333333333",
    LOG_RETENTION_DAYS: "0",
  });
  assert.equal(config.privacy.includeMessageContent, true);
  assert.equal(config.enableGuildMembersIntent, true);
  assert.deepEqual([...config.privacy.enabledLogTypes!].sort(), ["member_join", "voice"]);
  assert.ok(config.privacy.excludedChannelIds.has("111111111111111111"));
  assert.ok(config.privacy.excludedUserIds.has("333333333333333333"));
  assert.equal(config.privacy.retentionDays, 0);

  assert.throws(() => parseConfig({ LOG_ENABLED_TYPES: "voice,nope" }), /unknown log type/);
  assert.throws(() => parseConfig({ LOG_EXCLUDED_CHANNEL_IDS: "abc" }), /LOG_EXCLUDED_CHANNEL_IDS/);
  assert.throws(() => parseConfig({ LOG_RETENTION_DAYS: "-1" }), /LOG_RETENTION_DAYS/);
  assert.throws(
    () => parseConfig({ LOG_MESSAGE_CONTENT: "maybe" }),
    /LOG_MESSAGE_CONTENT must be a boolean/,
  );
  assert.throws(() => parseConfig({ LOG_LEVEL: "verbose" }), /LOG_LEVEL/);
});

test("config: unknown watched keys warn as possible typos", () => {
  const config = parseConfig({
    LOG_MESSAGE_CONTNET: "true",
    LOGBOT_DATA_DRI: "/typo",
    UNRELATED: "x",
  });
  assert.equal(config.warnings.length, 2);
  assert.ok(config.warnings.some((w) => w.includes("LOG_MESSAGE_CONTNET")));
  assert.ok(parseConfig({}) instanceof Object && !(parseConfig({}) instanceof ConfigError));
});

test("privacy policy helpers", () => {
  assert.equal(isLogTypeEnabled(DEFAULT_PRIVACY_POLICY, "voice"), true);
  const restricted = {
    ...DEFAULT_PRIVACY_POLICY,
    enabledLogTypes: new Set(["voice"] as const),
    excludedChannelIds: new Set(["c1"]),
    excludedUserIds: new Set(["u1"]),
  };
  assert.equal(isLogTypeEnabled(restricted, "voice"), true);
  assert.equal(isLogTypeEnabled(restricted, "message_edit"), false);
  assert.equal(isMessageLogExcluded(restricted, { channelId: "c1" }), true);
  assert.equal(isMessageLogExcluded(restricted, { channelId: "c2", userId: "u1" }), true);
  assert.equal(isMessageLogExcluded(restricted, { channelId: "c2", userId: "u2" }), false);
});

// ----------------------------
// Event-level privacy behavior
// ----------------------------

type Handler = (...args: never[]) => Promise<void>;

interface SentPayload {
  embeds: Array<{
    data: { fields?: Array<{ name: string; value: string }> };
  }>;
}

function setupEvents(
  t: { after: (fn: () => void) => void },
  policyOverrides: Partial<typeof DEFAULT_PRIVACY_POLICY> = {},
) {
  const dir = mkdtempSync(join(tmpdir(), "logbot-privacy-test-"));
  const store = new LogConfigStore(dir);
  t.after(() => {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  });
  store.set("g1", "message_edit", "logch");
  store.set("g1", "message_delete", "logch");
  store.set("g1", "voice", "logch");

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
  const policy = { ...DEFAULT_PRIVACY_POLICY, ...policyOverrides };
  const sender = new LogSender(
    fakeClient as unknown as Client,
    store,
    policy,
    createLogger("error"),
  );
  registerEvents(fakeClient as unknown as Client, sender, undefined, policy);
  return { handlers, sent, store };
}

function fieldValues(sent: SentPayload[]): string[] {
  return sent.flatMap((payload) => (payload.embeds[0]?.data.fields ?? []).map((f) => f.value));
}

const editArgs = [
  {
    partial: false,
    guildId: "g1",
    author: { id: "u1", username: "taro", bot: false },
    channelId: "c1",
    id: "m1",
    content: "秘密の編集前テキスト",
  },
  {
    partial: false,
    guildId: "g1",
    author: { id: "u1", username: "taro", bot: false },
    channelId: "c1",
    id: "m1",
    content: "秘密の編集後テキスト",
  },
] as never[];

test("by default, message edit logs do not contain the body", async (t) => {
  const { handlers, sent } = setupEvents(t);
  await handlers.get("messageUpdate")!(...editArgs);
  assert.equal(sent.length, 1);
  const values = fieldValues(sent);
  assert.ok(!values.some((v) => v.includes("秘密の")));
  assert.ok(values.includes(CONTENT_NOT_RECORDED));
});

test("by default, message delete logs do not contain the body", async (t) => {
  const { handlers, sent } = setupEvents(t);
  await handlers.get("messageDelete")!({
    guildId: "g1",
    author: { id: "u1", username: "taro", bot: false },
    channelId: "c1",
    id: "m1",
    content: "秘密の削除テキスト",
  } as never);
  assert.equal(sent.length, 1);
  const values = fieldValues(sent);
  assert.ok(!values.some((v) => v.includes("秘密の")));
  assert.ok(values.includes(CONTENT_NOT_RECORDED));
});

test("excluded channels and users produce no message logs", async (t) => {
  const byChannel = setupEvents(t, {
    includeMessageContent: true,
    excludedChannelIds: new Set(["c1"]),
  });
  await byChannel.handlers.get("messageUpdate")!(...editArgs);
  assert.equal(byChannel.sent.length, 0);

  const byUser = setupEvents(t, {
    includeMessageContent: true,
    excludedUserIds: new Set(["u1"]),
  });
  await byUser.handlers.get("messageUpdate")!(...editArgs);
  assert.equal(byUser.sent.length, 0);
});

test("LOG_ENABLED_TYPES suppresses types outside the allowlist", async (t) => {
  const { handlers, sent } = setupEvents(t, {
    includeMessageContent: true,
    enabledLogTypes: new Set(["voice"] as const),
  });
  await handlers.get("messageUpdate")!(...editArgs);
  assert.equal(sent.length, 0);
});

test("sent logs are recorded for retention and swept after expiry", async (t) => {
  const { handlers, store } = setupEvents(t, { retentionDays: 30 });
  await handlers.get("messageDelete")!({
    guildId: "g1",
    author: { id: "u1", username: "taro", bot: false },
    channelId: "c1",
    id: "m1",
    content: "x",
  } as never);
  assert.equal(store.countSentLogMessages(), 1);

  const deleted: string[] = [];
  const fakeClient = {
    channels: {
      cache: new Map([
        [
          "logch",
          {
            isTextBased: () => true,
            messages: {
              fetch: async (id: string) => ({
                delete: async () => {
                  deleted.push(id);
                },
              }),
            },
          },
        ],
      ]),
      fetch: async () => null,
    },
  } as unknown as Client;

  // ------------------
  // Not yet expired.
  // ------------------
  assert.equal(await sweepExpiredLogs(fakeClient, store, 30, createLogger("error")), 0);
  assert.equal(store.countSentLogMessages(), 1);

  // ------------------------------------------------
  // 31 days later: expired, deleted, record dropped.
  // ------------------------------------------------
  const later = Date.now() + 31 * 24 * 60 * 60 * 1000;
  assert.equal(await sweepExpiredLogs(fakeClient, store, 30, createLogger("error"), later), 1);
  assert.deepEqual(deleted, ["sent-1"]);
  assert.equal(store.countSentLogMessages(), 0);

  // ---------------------------
  // Retention 0 = keep forever.
  // ---------------------------
  store.recordSentLogMessage({
    guildId: "g1",
    channelId: "logch",
    messageId: "keep-1",
    logType: "voice",
    createdAtMs: 0,
  });
  assert.equal(await sweepExpiredLogs(fakeClient, store, 0, createLogger("error"), later), 0);
  assert.equal(store.countSentLogMessages(), 1);
});
