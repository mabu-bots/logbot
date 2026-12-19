import {
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  type ChatInputCommandInteraction,
} from "discord.js";
import { truncate } from "../../domain/text.js";

// ------------------------------------------------------------
// Shared command reply embed and the Manage Guild runtime check.
// The command definition's default member permissions are only a
// default: guild admins can re-allow everyone in integration
// settings, and DM commands are not evaluated against them at all,
// so handlers re-check Manage Guild themselves.
// ------------------------------------------------------------

// ==================
// 1. 共通部品
// ==================

// -------------------------------------
// 🎨 埋め込みの色（情報・成功・エラー）
// -------------------------------------
export const EMBED_COLOR_INFO = 0x5865f2;
export const EMBED_COLOR_SUCCESS = 0x57f287;
export const EMBED_COLOR_ERROR = 0xed4245;

// ------------------------------------------------------------
// 📝 Discord は 4096 文字を超える埋め込み説明文と空の説明文を拒否する。
// /vc list は VC 全員の説明文を組み立てるため、賑やかなサーバーでは
// 上限を超えて返信が丸ごと失敗する。ここで一元的に抑える：
// 書記素の境界で切り、残りを省略した旨を添える。
// ------------------------------------------------------------
// ----------------------------
// Discord の埋め込み説明文上限
// ----------------------------
const MAX_DESCRIPTION = 4096;
const OMITTED_NOTE = "\n…（長いため省略しました）";

// ------------------------------------------------------------
// 💬 コマンド返信を共通の埋め込み形式で送る
// 📝 ephemeral 返信も埋め込みに対応する。埋め込み＋Ephemeral フラグの返信は
// コマンド実行者にだけ見える埋め込みになる。全コマンド返信はここを通し、
// タイトル・フッター・タイムスタンプの見た目を統一する。
// （`ephemeral: true` は discord.js 14 で非推奨のため、
// MessageFlags.Ephemeral のフラグ形式を使う。）
// ------------------------------------------------------------
export async function replyEmbed(
  interaction: ChatInputCommandInteraction,
  title: string,
  description: string,
  color: number = EMBED_COLOR_INFO,
  ephemeral = true,
): Promise<void> {
  let body = description.trim() ? description : "—";
  if (body.length > MAX_DESCRIPTION) {
    body = truncate(body, MAX_DESCRIPTION - OMITTED_NOTE.length) + OMITTED_NOTE;
  }
  const embed = new EmbedBuilder()
    .setTitle(title)
    .setDescription(body)
    .setColor(color)
    .setFooter({ text: "🔍 ログボット" })
    .setTimestamp(new Date());
  await interaction.reply({
    embeds: [embed],
    ...(ephemeral ? { flags: MessageFlags.Ephemeral } : {}),
  });
}

// ==================
// 2. 権限チェック
// ==================

// ------------------------------------------------------------
// 🛡️ 管理コマンド用の実行時権限チェック
// 📝 コマンド定義の setDefaultMemberPermissions はあくまで「既定」。
// サーバー管理者はサーバーの連携設定で全員に再許可できるうえ、
// DM でのコマンドには一切評価されない。そのためハンドラ側で
// ManageGuild を自分で確認する（/vc set と同じ確認）。
// ログの通知先変更や Bot 全体の Watching 文言変更には常にこれが必要。
// ------------------------------------------------------------
export function hasManageGuild(interaction: ChatInputCommandInteraction): boolean {
  return interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ?? false;
}

// -------------------------
// 🛡️ 管理権限が無い旨を返す
// -------------------------
export async function denyManageGuild(interaction: ChatInputCommandInteraction): Promise<void> {
  await replyEmbed(
    interaction,
    "🛡️ 権限がありません",
    "このコマンドはサーバー管理権限（Manage Guild）が必要です。",
    EMBED_COLOR_ERROR,
  );
}
