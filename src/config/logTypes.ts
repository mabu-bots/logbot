// ------------------------------------------------------------
// Foundational log-type catalog. It lives in the config layer so env
// parsing (LOG_ENABLED_TYPES) and the store can validate against it
// without inverting the layer dependency direction; labels, emojis
// and colors are presentation data in domain/logTypes.ts.
// ------------------------------------------------------------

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
] as const;

export type LogType = (typeof LOG_TYPES)[number];

export function isLogType(value: string): value is LogType {
  return (LOG_TYPES as readonly string[]).includes(value);
}
