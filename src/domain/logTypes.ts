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
  role_update: "ロール・ニックネーム・タイムアウト変更",
  channel_create: "チャンネル作成",
  channel_update: "チャンネル更新",
  channel_delete: "チャンネル削除",
  voice: "VC参加・退出・移動",
  voice_state: "VCミュート・デフ・配信",
  member_ban: "メンバーBAN",
  member_unban: "メンバーBAN解除",
  guild_role_create: "ロール作成",
  guild_role_delete: "ロール削除",
  guild_role_update: "ロール更新",
  thread_create: "スレッド作成",
  thread_delete: "スレッド削除",
  invite_create: "招待リンク作成",
  invite_delete: "招待リンク削除",
  emoji_create: "絵文字作成",
  emoji_delete: "絵文字削除",
  thread_update: "スレッド更新",
  emoji_update: "絵文字更新",
  sticker_create: "スタンプ作成",
  sticker_delete: "スタンプ削除",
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
  guild_role_create: "🎭",
  guild_role_delete: "🎭",
  guild_role_update: "🎭",
  thread_create: "🧵",
  thread_delete: "🧵",
  invite_create: "🔗",
  invite_delete: "🔗",
  emoji_create: "😀",
  emoji_delete: "😀",
  thread_update: "🧵",
  emoji_update: "😀",
  sticker_create: "🏷️",
  sticker_delete: "🏷️",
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
  guild_role_create: 0x57f287,
  guild_role_delete: 0xed4245,
  guild_role_update: 0xfee75c,
  thread_create: 0x57f287,
  thread_delete: 0xed4245,
  invite_create: 0x5865f2,
  invite_delete: 0x95a5a6,
  emoji_create: 0x57f287,
  emoji_delete: 0xed4245,
  thread_update: 0xfee75c,
  emoji_update: 0xfee75c,
  sticker_create: 0x57f287,
  sticker_delete: 0xed4245,
};

// 📦 プリセット: 種別をまとめて1チャンネルへ設定するための束
// （類似のログBotのプリセット一括設定の考え方を参考。適用は対象種別の
// 通知先の上書きで、対象外の種別の設定には触れない）
export const LOG_PRESETS = {
  messages: ["message_edit", "message_delete"],
  members: ["member_join", "member_leave", "role_update"],
  moderation: ["member_ban", "member_unban", "role_update"],
  channels: [
    "channel_create",
    "channel_update",
    "channel_delete",
    "thread_create",
    "thread_update",
    "thread_delete",
  ],
  // 📌 サーバー構成（ロール・絵文字・招待リンク）の変更
  server: [
    "guild_role_create",
    "guild_role_delete",
    "guild_role_update",
    "emoji_create",
    "emoji_update",
    "emoji_delete",
    "sticker_create",
    "sticker_delete",
    "invite_create",
    "invite_delete",
  ],
  voice: ["voice", "voice_state"],
  all: [...LOG_TYPES],
} as const satisfies Record<string, readonly LogType[]>;

export type LogPreset = keyof typeof LOG_PRESETS;

export const LOG_PRESET_LABELS: Record<LogPreset, string> = {
  messages: "メッセージ（編集・削除）",
  members: "メンバー（参加・退出・ロール変更）",
  moderation: "モデレーション（BAN・BAN解除・ロール変更）",
  channels: "チャンネル（作成・更新・削除・スレッド）",
  server: "サーバー（ロール・絵文字・スタンプ・招待リンク）",
  voice: "VC（参加・退出・移動・状態）",
  all: "全部（全25種別）",
};

// 📌 文字列がプリセット名かどうか
export function isLogPreset(value: string): value is LogPreset {
  return value in LOG_PRESETS;
}
