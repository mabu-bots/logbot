import { ChannelType } from "discord.js";

// ==================
// 1. 表示ヘルパー
// ==================

// -----------------------------------------
// 👤 ユーザー表示名（メンション付き）を作る
// -----------------------------------------
export function userLabel(user?: { id: string; username?: string; bot?: boolean } | null): string {
  if (!user) return "不明";
  return `${user.username ?? user.id} (<@${user.id}>)`;
}

// -----------------------------
// 🎭 ロールの増減を差分で求める
// -----------------------------
export function diffRoles(
  before: string[],
  after: string[],
): { added: string[]; removed: string[] } {
  const beforeSet = new Set(before);
  const afterSet = new Set(after);
  return {
    added: after.filter((r) => !beforeSet.has(r)),
    removed: before.filter((r) => !afterSet.has(r)),
  };
}

// ---------------------------------------------------------
// 🎭 ロール ID をメンション形式に変換する（空なら「なし」）
// ---------------------------------------------------------
export function mentionRoles(ids: string[]): string {
  return ids.length ? ids.map((id) => `<@&${id}>`).join(", ") : "なし";
}

// ---------------------------------------------------------
// 📁 チャンネル種別を日本語名に変換する（数値表示を避ける）
// ---------------------------------------------------------
export function channelTypeLabel(type: ChannelType): string {
  switch (type) {
    case ChannelType.GuildText:
      return "テキストチャンネル";
    case ChannelType.GuildVoice:
      return "ボイスチャンネル";
    case ChannelType.GuildCategory:
      return "カテゴリー";
    case ChannelType.GuildAnnouncement:
      return "アナウンスチャンネル";
    case ChannelType.AnnouncementThread:
      return "アナウンススレッド";
    case ChannelType.PublicThread:
      return "公開スレッド";
    case ChannelType.PrivateThread:
      return "プライベートスレッド";
    case ChannelType.GuildDirectory:
      return "ディレクトリ";
    case ChannelType.GuildForum:
      return "フォーラム";
    case ChannelType.GuildMedia:
      return "メディアチャンネル";
    case ChannelType.GuildStageVoice:
      return "ステージチャンネル";
    default:
      return "チャンネル";
  }
}
