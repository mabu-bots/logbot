import type { LogType } from "./logTypes.js";

// ------------------------------------------------------------
// Privacy policy for log recording, configured through environment
// variables with safe defaults:
//
// - Message bodies are NOT recorded unless `includeMessageContent`
// is explicitly enabled (LOG_MESSAGE_CONTENT=true). Without it,
// message edit/delete logs carry metadata only (user, channel,
// message ID), and the privileged Message Content intent is not
// requested.
// - `enabledLogTypes` (LOG_ENABLED_TYPES) optionally restricts which
// log types may be sent at all, on top of the per-guild channel
// configuration. Null means every type is allowed.
// - `excludedChannelIds` / `excludedUserIds`
// (LOG_EXCLUDED_CHANNEL_IDS / LOG_EXCLUDED_USER_IDS) suppress
// message edit/delete logs for those channels/users entirely.
// - `retentionDays` (LOG_RETENTION_DAYS, default 30) bounds how long
// sent log messages are kept: the bot records the messages it sends
// and deletes them after the retention period. 0 means "keep
// forever" and must be set explicitly.
// ------------------------------------------------------------
export interface PrivacyPolicy {
  includeMessageContent: boolean;
  enabledLogTypes: ReadonlySet<LogType> | null;
  excludedChannelIds: ReadonlySet<string>;
  excludedUserIds: ReadonlySet<string>;
  retentionDays: number;
}

export const DEFAULT_PRIVACY_POLICY: PrivacyPolicy = {
  includeMessageContent: false,
  enabledLogTypes: null,
  excludedChannelIds: new Set(),
  excludedUserIds: new Set(),
  retentionDays: 30,
};
