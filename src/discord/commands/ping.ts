import { SlashCommandBuilder, type ChatInputCommandInteraction, type Client } from "discord.js";
import { EMBED_COLOR_SUCCESS, replyEmbed } from "./reply.js";

// ==================
// 7. /ping
// ==================

// ---------------------
// 🏓 /ping コマンド定義
// ---------------------
export const pingCommand = new SlashCommandBuilder()
  .setName("ping")
  .setDescription("ログボットの応答状態を確認します");

// -----------------------
// 🏓 /ping コマンドの処理
// -----------------------
export async function handlePing(
  interaction: ChatInputCommandInteraction,
  client: Client,
): Promise<void> {
  await replyEmbed(
    interaction,
    "🏓 Pong!",
    `ログボットは正常に稼働しています。（ping: ${client.ws.ping}ms）`,
    EMBED_COLOR_SUCCESS,
  );
}
