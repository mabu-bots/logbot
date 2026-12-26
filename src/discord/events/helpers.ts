import { ChannelType } from "discord.js";

// 🎨 1. 表示ヘルパー

// 👤 ユーザー表示名（メンション付き）を作る
export function userLabel(user?: { id: string; username?: string; bot?: boolean } | null): string {
  if (!user) return "不明";
  return `${user.username ?? user.id} (<@${user.id}>)`;
}

// 🎭 ロールの増減を差分で求める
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

// 📎 添付ファイルの表示に必要な最小限の情報
export interface AttachmentInfo {
  id?: string;
  name?: string | null;
  url?: string;
  size?: number;
  contentType?: string | null;
}

// 📎 ファイルサイズを読みやすい単位で表示する
export function formatBytes(size: number | undefined): string {
  if (size === undefined || !Number.isFinite(size) || size < 0) return "サイズ不明";
  if (size < 1024) return `${size} B`;
  const units = ["KB", "MB", "GB"];
  let value = size;
  let unit = "B";
  for (const next of units) {
    if (value < 1024) break;
    value /= 1024;
    unit = next;
  }
  return `${value >= 100 ? Math.round(value) : value.toFixed(1)} ${unit}`;
}

// 📎 添付一覧をログ表示用に整形する（最大10件、超過分は件数だけ示す）
// 📝 本文記録が無効なときはファイル名・URLも内容に当たるため件数だけにする
export function attachmentList(
  attachments: Iterable<AttachmentInfo>,
  includeDetails: boolean,
): string {
  const items = [...attachments];
  if (!items.length) return "なし";
  if (!includeDetails) return `${items.length}件（内容は記録されていません）`;
  const lines = items.slice(0, 10).map((item) => {
    const name = (item.name ?? "ファイル").replace(/[[\]()<>`]/g, "");
    const label = `${name}（${formatBytes(item.size)}）`;
    return item.url ? `- [${label}](${item.url})` : `- ${label}`;
  });
  if (items.length > 10) lines.push(`…ほか${items.length - 10}件`);
  return lines.join("\n");
}

// 📎 添付の顔ぶれが変わったかどうか（ID優先、無ければURLで比べる）
export function attachmentsChanged(
  before: Iterable<AttachmentInfo>,
  after: Iterable<AttachmentInfo>,
): boolean {
  const key = (item: AttachmentInfo) => item.id ?? item.url ?? item.name ?? "";
  const beforeKeys = [...before].map(key).sort();
  const afterKeys = [...after].map(key).sort();
  return (
    beforeKeys.length !== afterKeys.length ||
    beforeKeys.some((value, index) => value !== afterKeys[index])
  );
}

// 🎭 ロール ID をメンション形式に変換する（空なら「なし」）
export function mentionRoles(ids: string[]): string {
  return ids.length ? ids.map((id) => `<@&${id}>`).join(", ") : "なし";
}

// 📁 チャンネル種別を日本語名に変換する（数値表示を避ける）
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

// 🎭 ロール更新の差分表示に必要な最小限の情報
export interface RoleSnapshot {
  name: string;
  // 🎨 色（0 は色なし）
  color: number;
  hoist: boolean;
  mentionable: boolean;
  // 🔐 権限ビット列。変わったかどうかだけを示し、内訳は出さない
  permissions: bigint;
}

// 🎭 ロールの変更点を差分で列挙する（並び順は材料に含めないため、
// 並べ替えだけでは空になりログを出さない）
export function roleDiffLines(before: RoleSnapshot, after: RoleSnapshot): string[] {
  const lines: string[] = [];
  if (before.name !== after.name) lines.push(`名前: ${before.name} → ${after.name}`);
  if (before.color !== after.color) {
    const hex = (color: number) =>
      color === 0 ? "色なし" : `#${color.toString(16).padStart(6, "0")}`;
    lines.push(`色: ${hex(before.color)} → ${hex(after.color)}`);
  }
  if (before.hoist !== after.hoist) {
    lines.push(
      `メンバー一覧で分けて表示: ${before.hoist ? "する" : "しない"} → ${after.hoist ? "する" : "しない"}`,
    );
  }
  if (before.mentionable !== after.mentionable) {
    lines.push(
      `全員がメンション可能: ${before.mentionable ? "はい" : "いいえ"} → ${after.mentionable ? "はい" : "いいえ"}`,
    );
  }
  if (before.permissions !== after.permissions) lines.push("権限が変更されました");
  return lines;
}

// 🔗 招待コードのマスク表示（そのままでは参加に使えない形にする。
// 先頭2文字だけ残して、運営が対象を照合できるようにする）
export function maskInviteCode(code: string): string {
  if (code.length <= 2) return "***";
  return `${code.slice(0, 2)}***`;
}
