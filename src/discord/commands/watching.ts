import {
  PermissionFlagsBits,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import type { LogConfigStore } from "../../platform/store.js";
import type { PresenceCycle } from "../presence.js";
import {
  EMBED_COLOR_ERROR,
  EMBED_COLOR_SUCCESS,
  denyManageGuild,
  hasManageGuild,
  replyEmbed,
} from "./reply.js";

// =======================
// 3. プレゼンス文言の解決
// =======================

export const DEFAULT_WATCHING_TEXT = "ログを見守り中";
export const WATCHING_SETTING_KEY = "watching_text";

// ---------------------------------------------------
// 👀 保存値→環境変数→既定の順で Watching 文言を決める
// ---------------------------------------------------
export function resolveWatchingText(store: LogConfigStore, envText?: string | null): string {
  const stored = store.getSetting(WATCHING_SETTING_KEY)?.trim();
  if (stored) return stored;
  const env = envText?.trim();
  if (env) return env;
  return DEFAULT_WATCHING_TEXT;
}

// ------------------------------------------------------------
// 👀 現在表示されるプレゼンス文字列（全 Bot 共通のプレゼンス・サイクル形式）
// 📝 /watching set/reset で保存される文言は互換のため残すが、実際に適用される
// プレゼンスは常にサイクル形式であり、保存テキストは適用されない。
// ------------------------------------------------------------
export function watchingPresenceText(presence: PresenceCycle): string {
  return presence.currentText();
}

// ---------------------------------------------------
// 👀 統一プレゼンス（プレゼンス・サイクル）を適用する
// ---------------------------------------------------
export function applyWatching(presence: PresenceCycle): void {
  presence.start();
}

// ==================
// 5. /watching
// ==================

// -------------------------
// 👀 /watching コマンド定義
// -------------------------
export const watchingCommand = new SlashCommandBuilder()
  .setName("watching")
  .setDescription("視聴中ステータス（○○を視聴中）を設定します")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand((sub) =>
    sub
      .setName("set")
      .setDescription("視聴中ステータスの文言を設定します（Bot全体に適用）")
      .addStringOption((opt) =>
        opt
          .setName("text")
          .setDescription("表示する文言（例：サーバーを見守り中）")
          .setRequired(true)
          .setMaxLength(128),
      ),
  )
  .addSubcommand((sub) => sub.setName("show").setDescription("現在の視聴中ステータスを表示します"))
  .addSubcommand((sub) =>
    sub.setName("reset").setDescription("視聴中ステータスを既定（ログを見守り中）に戻します"),
  );

// ---------------------------
// 👀 /watching コマンドの処理
// ---------------------------
export async function handleWatchingCommand(
  interaction: ChatInputCommandInteraction,
  presence: PresenceCycle,
  store: LogConfigStore,
): Promise<void> {
  // ------------------------------------------------------------
  // 🛡️ Watching 文言は Bot 全体で共通で、サーバー単位ではない。
  // defaultMemberPermissions は DM では評価されないため、権限確認が無いと
  // DM で実行できる人なら誰でも全サーバー分の Bot ステータスを書き換えられる。
  // /log と同じくサーバー内＋ManageGuild を必須にする。
  // ------------------------------------------------------------
  if (!interaction.guildId) {
    await replyEmbed(
      interaction,
      "⚠️ サーバー内で使用してください",
      "このコマンドはサーバー内で使用してください。",
      EMBED_COLOR_ERROR,
    );
    return;
  }
  if (!hasManageGuild(interaction)) {
    await denyManageGuild(interaction);
    return;
  }
  const sub = interaction.options.getSubcommand();
  if (sub === "show") {
    // ------------------------------------------------------
    // 👀 現在のプレゼンスは全Bot統一のサイクル形式で表示する
    // ------------------------------------------------------
    await replyEmbed(
      interaction,
      "👀 視聴中ステータス",
      `現在の視聴中ステータス：${watchingPresenceText(presence)}`,
    );
    return;
  }
  if (sub === "reset") {
    // ------------------------------------------------------------
    // 📝 保存テキストは互換のため削除するが、適用されるプレゼンスはサイクル形式
    // ------------------------------------------------------------
    store.deleteSetting(WATCHING_SETTING_KEY);
    applyWatching(presence);
    await replyEmbed(
      interaction,
      "👀 視聴中ステータスを既定に戻しました",
      `現在の視聴中ステータス：${watchingPresenceText(presence)}`,
      EMBED_COLOR_SUCCESS,
    );
    return;
  }
  // ------------------------------------------------------------
  // 📌 set：プレゼンスは Bot 全体共通のため、Bot がいる全サーバーに適用される
  // ------------------------------------------------------------
  const text = interaction.options.getString("text", true).trim();
  if (!text) {
    // ------------------------------------------------------------
    // ⚠️ 空白だけの文言は以前空の設定として保存され成功と表示された一方、
    // resolveWatchingText は黙って既定にフォールバックした。
    // 管理者は（空白の）ステータスが設定されたと信じてしまう。
    // ------------------------------------------------------------
    await replyEmbed(
      interaction,
      "⚠️ 文言が空です",
      "空白だけの文言は設定できません。表示する文言を入力してください。",
      EMBED_COLOR_ERROR,
    );
    return;
  }
  // ------------------------------------------------------------
  // 📝 保存動作は互換のため残すが、適用されるプレゼンスは全Bot統一の
  // サイクル形式であり、保存した文言自体は表示されない。
  // ------------------------------------------------------------
  store.setSetting(WATCHING_SETTING_KEY, text);
  applyWatching(presence);
  await replyEmbed(
    interaction,
    "👀 視聴中ステータスを設定しました",
    `文言を保存しました。適用される視聴中ステータス：${watchingPresenceText(presence)}`,
    EMBED_COLOR_SUCCESS,
  );
}
