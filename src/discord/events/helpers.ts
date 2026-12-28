import { ChannelType, PermissionFlagsBits } from "discord.js";

// 🎨 1. 表示ヘルパー

// 👤 ユーザー表示名（メンション付き）を作る
export function userLabel(user?: { id: string; username?: string; bot?: boolean } | null): string {
  if (!user) return "不明";
  return `${user.username ?? user.id}${user.bot ? "（Bot）" : ""} (<@${user.id}>)`;
}

// 💬 チャンネル表示（平文名＋URLリンク）
// 📝 <#ID> メンションは、ログ閲覧者がそのチャンネルを見られないと
// 「#不明」等になって名前が分からない。平文名なら非公開チャンネルでも
// 運営が特定でき、リンクから直接開ける（権限が無ければ開けないだけ）
export function channelLabel(guildId: string, channelId: string, name?: string | null): string {
  const label = name ? `#${name.replace(/[\[\]()<>`]/g, "")}` : "チャンネル";
  return `[${label}](https://discord.com/channels/${guildId}/${channelId})`;
}

// 🎭 ロール表示（平文名。メンションは通知・色に依存するため使わない）
export function roleLabel(name?: string | null, id?: string): string {
  if (name) return `@${name}`;
  return id ? `ロール（ID: \`${id}\`）` : "ロール";
}

// 🔐 権限名の日本語表記
export const PERMISSION_LABELS: ReadonlyArray<readonly [bigint, string]> = [
  [PermissionFlagsBits.CreateInstantInvite, "招待リンクを作成"],
  [PermissionFlagsBits.KickMembers, "メンバーをキック"],
  [PermissionFlagsBits.BanMembers, "メンバーをBAN"],
  [PermissionFlagsBits.Administrator, "管理者"],
  [PermissionFlagsBits.ManageChannels, "チャンネルの管理"],
  [PermissionFlagsBits.ManageGuild, "サーバーの管理"],
  [PermissionFlagsBits.AddReactions, "リアクションの追加"],
  [PermissionFlagsBits.ViewAuditLog, "監査ログの表示"],
  [PermissionFlagsBits.PrioritySpeaker, "優先スピーカー"],
  [PermissionFlagsBits.Stream, "配信"],
  [PermissionFlagsBits.ViewChannel, "チャンネルを見る"],
  [PermissionFlagsBits.SendMessages, "メッセージを送信"],
  [PermissionFlagsBits.SendTTSMessages, "テキスト読み上げメッセージの送信"],
  [PermissionFlagsBits.ManageMessages, "メッセージの管理"],
  [PermissionFlagsBits.EmbedLinks, "埋め込みリンク"],
  [PermissionFlagsBits.AttachFiles, "ファイルを添付"],
  [PermissionFlagsBits.ReadMessageHistory, "メッセージ履歴を読む"],
  [PermissionFlagsBits.MentionEveryone, "@everyone・@here・全ロールへのメンション"],
  [PermissionFlagsBits.UseExternalEmojis, "外部の絵文字を使用"],
  [PermissionFlagsBits.ViewGuildInsights, "サーバーインサイトの表示"],
  [PermissionFlagsBits.Connect, "ボイスチャンネルへ接続"],
  [PermissionFlagsBits.Speak, "発言"],
  [PermissionFlagsBits.MuteMembers, "メンバーをミュート"],
  [PermissionFlagsBits.DeafenMembers, "メンバーのスピーカーをミュート"],
  [PermissionFlagsBits.MoveMembers, "メンバーを移動"],
  [PermissionFlagsBits.UseVAD, "音声検出を使用"],
  [PermissionFlagsBits.ChangeNickname, "ニックネームの変更"],
  [PermissionFlagsBits.ManageNicknames, "ニックネームの管理"],
  [PermissionFlagsBits.ManageRoles, "ロールの管理"],
  [PermissionFlagsBits.ManageWebhooks, "Webhookの管理"],
  [PermissionFlagsBits.ManageGuildExpressions, "絵文字・スタンプ・サウンドの管理"],
  [PermissionFlagsBits.UseApplicationCommands, "アプリコマンドを使用"],
  [PermissionFlagsBits.RequestToSpeak, "ステージでの発言リクエスト"],
  [PermissionFlagsBits.ManageEvents, "イベントの管理"],
  [PermissionFlagsBits.ManageThreads, "スレッドの管理"],
  [PermissionFlagsBits.CreatePublicThreads, "公開スレッドの作成"],
  [PermissionFlagsBits.CreatePrivateThreads, "プライベートスレッドの作成"],
  [PermissionFlagsBits.UseExternalStickers, "外部のスタンプを使用"],
  [PermissionFlagsBits.SendMessagesInThreads, "スレッドでメッセージを送信"],
  [PermissionFlagsBits.UseEmbeddedActivities, "アクティビティを使用"],
  [PermissionFlagsBits.ModerateMembers, "メンバーをタイムアウト"],
  [PermissionFlagsBits.ViewCreatorMonetizationAnalytics, "収益化アナリティクスの表示"],
  [PermissionFlagsBits.UseSoundboard, "サウンドボードを使用"],
  [PermissionFlagsBits.CreateGuildExpressions, "絵文字・スタンプ・サウンドの作成"],
  [PermissionFlagsBits.CreateEvents, "イベントの作成"],
  [PermissionFlagsBits.UseExternalSounds, "外部のサウンドを使用"],
  [PermissionFlagsBits.SendVoiceMessages, "ボイスメッセージの送信"],
  [PermissionFlagsBits.SendPolls, "投票の送信"],
  [PermissionFlagsBits.UseExternalApps, "外部アプリを使用"],
  [PermissionFlagsBits.PinMessages, "メッセージをピン留め"],
];

// 🔐 権限ビット列の差分を日本語で列挙する
export function permissionDiffLines(before: bigint, after: bigint): string[] {
  const added = PERMISSION_LABELS.filter(([bit]) => !(before & bit) && after & bit).map(
    ([, label]) => label,
  );
  const removed = PERMISSION_LABELS.filter(([bit]) => before & bit && !(after & bit)).map(
    ([, label]) => label,
  );
  const lines: string[] = [];
  if (added.length) lines.push(`権限を追加: ${added.join("、")}`);
  if (removed.length) lines.push(`権限を削除: ${removed.join("、")}`);
  // 📝 表に無い未知ビットだけが変わった場合も変更自体は伝える
  if (!lines.length && before !== after) lines.push("権限が変更されました");
  return lines;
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
    // 📎 リンクにするのはファイル名だけ。サイズ等の補足は
    // リンク外の平文にして、補足までリンクに見えないようにする
    const size = `（${formatBytes(item.size)}）`;
    return item.url ? `- [${name}](${item.url})${size}` : `- ${name}${size}`;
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

// 🎭 ロール ID 一覧を平文名で表示する（名前が取れなければID）
export function roleLabels(ids: string[], names?: ReadonlyMap<string, string>): string {
  return ids.length ? ids.map((id) => roleLabel(names?.get(id), id)).join(", ") : "なし";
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
  // 🔐 権限ビット列。差分を日本語の権限名で示す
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
  lines.push(...permissionDiffLines(before.permissions, after.permissions));
  return lines;
}

// 🔗 招待コードのマスク表示（そのままでは参加に使えない形にする。
// 先頭2文字だけ残して、運営が対象を照合できるようにする）
export function maskInviteCode(code: string): string {
  if (code.length <= 2) return "***";
  return `${code.slice(0, 2)}***`;
}
