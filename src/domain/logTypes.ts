import { LOG_TYPES, type LogType } from "../config/logTypes.js";

export { LOG_TYPES, isLogType, type LogType } from "../config/logTypes.js";

// 🎨 Each type has its own per-guild destination channel; there is no
// shared default channel. `voice` covers join/leave/move only;
// mute/deafen/stream changes are the separate `voice_state` type so
// noisy state changes can be routed or disabled independently.

export const LOG_TYPE_LABELS: Record<LogType, string> = {
  message_edit: "メッセージ編集",
  message_delete: "メッセージ削除",
  member_join: "メンバー参加",
  member_leave: "メンバー退出",
  role_update: "ロール変更",
  channel_create: "チャンネル作成",
  channel_update: "チャンネル更新",
  channel_delete: "チャンネル削除",
  voice: "VC参加・退出・移動",
  voice_state: "VCミュート・デフ・配信",
  member_ban: "メンバーBAN",
  member_unban: "メンバーBAN解除",
};

export const LOG_TYPE_EMOJIS: Record<LogType, string> = {
  message_edit: "✏️",
  message_delete: "🗑️",
  member_join: "👋",
  member_leave: "🚪",
  role_update: "🎭",
  channel_create: "➕",
  channel_update: "🔧",
  channel_delete: "➖",
  voice: "🎙️",
  voice_state: "🔇",
  member_ban: "🔨",
  member_unban: "🔓",
};

export const LOG_TYPE_COLORS: Record<LogType, number> = {
  message_edit: 0xfee75c,
  message_delete: 0xed4245,
  member_join: 0x57f287,
  member_leave: 0xeb459e,
  role_update: 0x5865f2,
  channel_create: 0x57f287,
  channel_update: 0xfee75c,
  channel_delete: 0xed4245,
  voice: 0x9b59b6,
  voice_state: 0x95a5a6,
  member_ban: 0xed4245,
  member_unban: 0x57f287,
};

// 📦 プリセット: 種別をまとめて1チャンネルへ設定するための束
// （類似のログBotのプリセット一括設定の考え方を参考。適用は対象種別の
// 通知先の上書きで、対象外の種別の設定には触れない）
export const LOG_PRESETS = {
  messages: ["message_edit", "message_delete"],
  members: ["member_join", "member_leave", "role_update"],
  moderation: ["member_ban", "member_unban", "role_update"],
  channels: ["channel_create", "channel_update", "channel_delete"],
  voice: ["voice", "voice_state"],
  all: [...LOG_TYPES],
} as const satisfies Record<string, readonly LogType[]>;

export type LogPreset = keyof typeof LOG_PRESETS;

export const LOG_PRESET_LABELS: Record<LogPreset, string> = {
  messages: "メッセージ（編集・削除）",
  members: "メンバー（参加・退出・ロール変更）",
  moderation: "モデレーション（BAN・BAN解除・ロール変更）",
  channels: "チャンネル（作成・更新・削除）",
  voice: "VC（参加・退出・移動・状態）",
  all: "全部（全12種別）",
};

// 📌 文字列がプリセット名かどうか
export function isLogPreset(value: string): value is LogPreset {
  return value in LOG_PRESETS;
}
