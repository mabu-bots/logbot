// ⚙️ Foundational log-type catalog. It lives in the config layer so env
// parsing (LOG_ENABLED_TYPES) and the store can validate against it
// without inverting the layer dependency direction; labels, emojis
// and colors are presentation data in domain/logTypes.ts.

export const LOG_TYPES = [
  "message_edit",
  "message_delete",
  "member_join",
  "member_leave",
  "role_update",
  "channel_create",
  "channel_update",
  "channel_delete",
  "voice",
  "voice_state",
  "member_ban",
  "member_unban",
  // 📌 サーバー構成の変更（#5 で優先順位を決めて追加。通知先未設定なら
  // 送信されない opt-in 方式は従来どおり）
  "guild_role_create",
  "guild_role_delete",
  "guild_role_update",
  "thread_create",
  "thread_delete",
  "invite_create",
  "invite_delete",
  "emoji_create",
  "emoji_delete",
  // 📌 2026-12-27 ログ見直しで追加（通知先未設定なら送信されない）
  "thread_update",
  "emoji_update",
  "sticker_create",
  "sticker_delete",
] as const;

export type LogType = (typeof LOG_TYPES)[number];

export function isLogType(value: string): value is LogType {
  return (LOG_TYPES as readonly string[]).includes(value);
}
