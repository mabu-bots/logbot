// ------------------------------------------------------------
// Environment parsing and validation. Old variable names keep working
// (DISCORD_TOKEN, DISCORD_APPLICATION_ID, DATA_DIR, LOG_LEVEL,
// WATCHING_TEXT, DB_BACKUP_ON_START, DB_BACKUP_RETENTION,
// DISCORD_GUILD_ID(S)); privacy controls are new with safe defaults.
// ------------------------------------------------------------

import { resolve } from "node:path";
import { isLogType, type LogType } from "./logTypes.js";
import type { PrivacyPolicy } from "./privacy.js";

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogbotConfig {
  token: string | null;
  applicationId: string | null;
  dataDir: string;
  watchingText: string | null;
  backupOnStart: boolean;
  backupRetention: number;
  logLevel: LogLevel;
  // --------------------------------------------------------
  // Privileged Server Members intent (join/leave/role logs).
  // --------------------------------------------------------
  enableGuildMembersIntent: boolean;
  privacy: PrivacyPolicy;
  // --------------------------------------
  // Guild IDs for the clear-commands tool.
  // --------------------------------------
  guildIds: string[];
  warnings: string[];
}

export class ConfigError extends Error {}

const KNOWN_KEYS = new Set([
  "DISCORD_TOKEN",
  "DISCORD_APPLICATION_ID",
  "DISCORD_GUILD_ID",
  "DISCORD_GUILD_IDS",
  "DATA_DIR",
  "LOGBOT_DATA_DIR",
  "LOG_LEVEL",
  "WATCHING_TEXT",
  "DB_BACKUP_ON_START",
  "DB_BACKUP_RETENTION",
  "ENABLE_GUILD_MEMBERS_INTENT",
  "LOG_MESSAGE_CONTENT",
  "LOG_ENABLED_TYPES",
  "LOG_EXCLUDED_CHANNEL_IDS",
  "LOG_EXCLUDED_USER_IDS",
  "LOG_RETENTION_DAYS",
  "NODE_ENV",
]);

const WATCHED_PREFIXES = [
  "LOGBOT_",
  "LOG_",
  "ENABLE_",
  "DISCORD_",
  "DB_BACKUP_",
  "DATA_",
  "WATCHING_",
];

function parseBool(
  env: Record<string, string | undefined>,
  key: string,
  fallback: boolean,
): boolean {
  const raw = env[key]?.trim().toLowerCase();
  if (raw === undefined || raw === "") return fallback;
  if (["true", "1", "yes", "on"].includes(raw)) return true;
  if (["false", "0", "no", "off"].includes(raw)) return false;
  throw new ConfigError(`${key} must be a boolean (true/false), got ${JSON.stringify(env[key])}.`);
}

function parseIntInRange(
  env: Record<string, string | undefined>,
  key: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const raw = env[key]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new ConfigError(
      `${key} must be an integer between ${min} and ${max}, got ${JSON.stringify(raw)}.`,
    );
  }
  return value;
}

function parseLogLevel(env: Record<string, string | undefined>): LogLevel {
  const raw = env.LOG_LEVEL?.trim().toLowerCase();
  if (!raw) return "info";
  if (raw === "debug" || raw === "info" || raw === "warn" || raw === "error") {
    return raw;
  }
  throw new ConfigError(`LOG_LEVEL must be debug/info/warn/error, got ${JSON.stringify(raw)}.`);
}

function parseIdList(raw: string | undefined, key: string): Set<string> {
  if (!raw?.trim()) return new Set();
  const ids = raw
    .split(/[\s,]+/)
    .map((id) => id.trim())
    .filter(Boolean);
  for (const id of ids) {
    if (!/^\d{17,20}$/.test(id)) {
      throw new ConfigError(
        `${key} must contain only Discord IDs (17-20 digits), got ${JSON.stringify(id)}.`,
      );
    }
  }
  return new Set(ids);
}

function parseEnabledTypes(raw: string | undefined): ReadonlySet<LogType> | null {
  if (!raw?.trim()) return null;
  const types = raw
    .split(/[\s,]+/)
    .map((type) => type.trim())
    .filter(Boolean);
  const enabled = new Set<LogType>();
  for (const type of types) {
    if (!isLogType(type)) {
      throw new ConfigError(
        `LOG_ENABLED_TYPES contains an unknown log type: ${JSON.stringify(type)}.`,
      );
    }
    enabled.add(type);
  }
  return enabled;
}

export function parseConfig(
  env: Record<string, string | undefined> = process.env,
  options: {
    requireToken?: boolean;
    requireApplicationId?: boolean;
    cwd?: string;
  } = {},
): LogbotConfig {
  const warnings: string[] = [];
  for (const key of Object.keys(env)) {
    if (KNOWN_KEYS.has(key)) continue;
    if (WATCHED_PREFIXES.some((prefix) => key.startsWith(prefix))) {
      warnings.push(`Unknown environment variable ${key} (possible typo; it is ignored).`);
    }
  }

  const token = env.DISCORD_TOKEN?.trim() || null;
  if (options.requireToken && !token) {
    throw new ConfigError("DISCORD_TOKEN is required. Copy .env.example to .env and set it.");
  }
  const applicationId = env.DISCORD_APPLICATION_ID?.trim() || null;
  if (options.requireApplicationId && !applicationId) {
    throw new ConfigError("DISCORD_TOKEN and DISCORD_APPLICATION_ID are required.");
  }

  const guildIds = [
    ...new Set(
      (env.DISCORD_GUILD_IDS ?? env.DISCORD_GUILD_ID ?? "")
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  ];

  return {
    token,
    applicationId,
    dataDir: resolve(
      options.cwd ?? process.cwd(),
      env.LOGBOT_DATA_DIR?.trim() || env.DATA_DIR?.trim() || "data",
    ),
    watchingText: env.WATCHING_TEXT?.trim() || null,
    backupOnStart: parseBool(env, "DB_BACKUP_ON_START", true),
    backupRetention: parseIntInRange(env, "DB_BACKUP_RETENTION", 10, 1, 1000),
    logLevel: parseLogLevel(env),
    enableGuildMembersIntent: parseBool(env, "ENABLE_GUILD_MEMBERS_INTENT", false),
    privacy: {
      includeMessageContent: parseBool(env, "LOG_MESSAGE_CONTENT", false),
      enabledLogTypes: parseEnabledTypes(env.LOG_ENABLED_TYPES),
      excludedChannelIds: parseIdList(env.LOG_EXCLUDED_CHANNEL_IDS, "LOG_EXCLUDED_CHANNEL_IDS"),
      excludedUserIds: parseIdList(env.LOG_EXCLUDED_USER_IDS, "LOG_EXCLUDED_USER_IDS"),
      retentionDays: parseIntInRange(env, "LOG_RETENTION_DAYS", 30, 0, 3650),
    },
    guildIds,
    warnings,
  };
}
