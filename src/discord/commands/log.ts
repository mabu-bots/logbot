import {
  ChannelType,
  PermissionFlagsBits,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import {
  LOG_PRESETS,
  LOG_PRESET_LABELS,
  LOG_TYPES,
  LOG_TYPE_EMOJIS,
  LOG_TYPE_LABELS,
  isLogPreset,
  isLogType,
  type LogPreset,
} from "../../domain/logTypes.js";
import type { LogConfigStore } from "../../platform/store.js";
import {
  EMBED_COLOR_ERROR,
  EMBED_COLOR_SUCCESS,
  denyManageGuild,
  hasManageGuild,
  replyEmbed,
} from "./reply.js";

// 📌 4. /log

// 📋 /log コマンド定義
export const logCommand = new SlashCommandBuilder()
  .setName("log")
  .setDescription("各種ログの通知先チャンネルを個別に設定します")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand((sub) =>
    sub
      .setName("set")
      .setDescription("ログ種別ごとの通知先チャンネルを設定します")
      .addStringOption((opt) =>
        opt
          .setName("event")
          .setDescription("ログ種別")
          .setRequired(true)
          .addChoices(...LOG_TYPES.map((t) => ({ name: LOG_TYPE_LABELS[t], value: t }))),
      )
      .addChannelOption((opt) =>
        opt
          .setName("channel")
          .setDescription("通知先チャンネル")
          .setRequired(true)
          .addChannelTypes(ChannelType.GuildText),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName("disable")
      .setDescription("ログ種別の通知を止めます")
      .addStringOption((opt) =>
        opt
          .setName("event")
          .setDescription("ログ種別")
          .setRequired(true)
          .addChoices(...LOG_TYPES.map((t) => ({ name: LOG_TYPE_LABELS[t], value: t }))),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName("preset")
      .setDescription("ログ種別の束（プリセット）をまとめて1チャンネルに設定します")
      .addStringOption((opt) =>
        opt
          .setName("preset")
          .setDescription("プリセット")
          .setRequired(true)
          .addChoices(
            ...(Object.keys(LOG_PRESETS) as LogPreset[]).map((p) => ({
              name: LOG_PRESET_LABELS[p],
              value: p,
            })),
          ),
      )
      .addChannelOption((opt) =>
        opt
          .setName("channel")
          .setDescription("通知先チャンネル")
          .setRequired(true)
          .addChannelTypes(ChannelType.GuildText),
      ),
  )
  .addSubcommand((sub) => sub.setName("list").setDescription("全ログ種別の通知先を表示します"));

// ⚠️ Bot が通知先チャンネルへ投稿できない場合の警告文（無ければ空文字）
function missingPermissionWarning(
  interaction: ChatInputCommandInteraction,
  channel: unknown,
): string {
  const me = interaction.guild?.members.me;
  const permissionsFor = (channel as { permissionsFor?: unknown } | null)?.permissionsFor;
  if (!me || typeof permissionsFor !== "function") return "";
  const perms = (permissionsFor as (m: typeof me) => { has: (f: bigint) => boolean } | null).call(
    channel,
    me,
  );
  if (!perms) return "";
  const missing: string[] = [];
  if (!perms.has(PermissionFlagsBits.ViewChannel)) missing.push("チャンネルを見る");
  if (!perms.has(PermissionFlagsBits.SendMessages)) missing.push("メッセージを送信する");
  if (!perms.has(PermissionFlagsBits.EmbedLinks)) missing.push("埋め込みリンク");
  return missing.length
    ? `\n⚠️ このチャンネルではBotに次の権限がありません：${missing.join("、")}。権限が付くまでログは送信されません。`
    : "";
}

// ⚠️ 通知先が全員に見えるチャンネルの場合の警告（非公開チャンネルの
// ログやメッセージ本文が広く流れるため）
function publicChannelWarning(interaction: ChatInputCommandInteraction, channel: unknown): string {
  const everyone = interaction.guild?.roles?.everyone;
  const permissionsFor = (channel as { permissionsFor?: unknown } | null)?.permissionsFor;
  if (!everyone || typeof permissionsFor !== "function") return "";
  const perms = (
    permissionsFor as (r: typeof everyone) => { has: (f: bigint) => boolean } | null
  ).call(channel, everyone);
  if (!perms?.has(PermissionFlagsBits.ViewChannel)) return "";
  return "\n⚠️ この通知先は全メンバーが見られます。非公開チャンネルの内容や削除メッセージが広く流れるため、運営だけが見られるチャンネルを推奨します。";
}

// 📋 /log コマンドの処理
export async function handleLogCommand(
  interaction: ChatInputCommandInteraction,
  store: LogConfigStore,
): Promise<void> {
  const guildId = interaction.guildId;
  if (!guildId) {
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
  if (sub === "list") {
    const all = store.getAll(guildId);
    // ✅ 通知オン／オフに分けて表示する（一目で分かるように）
    const on = LOG_TYPES.filter((t) => all.get(t));
    const off = LOG_TYPES.filter((t) => !all.get(t));
    const sections: string[] = [];
    sections.push(`✅ **通知する（${on.length}件）**`);
    sections.push(
      on.length
        ? on
            .map((t) => {
              const channelId = all.get(t) ?? "";
              const name = interaction.guild?.channels.cache.get(channelId)?.name;
              const label = name ? `#${name}` : "チャンネル";
              return `${LOG_TYPE_EMOJIS[t]} ${LOG_TYPE_LABELS[t]} → [${label}](https://discord.com/channels/${guildId}/${channelId})`;
            })
            .join("\n")
        : "なし",
    );
    sections.push(`\n⛔ **通知しない（${off.length}件）**`);
    sections.push(
      off.length
        ? off.map((t) => `${LOG_TYPE_EMOJIS[t]} ${LOG_TYPE_LABELS[t]}`).join("\n")
        : "なし",
    );
    await replyEmbed(interaction, "📋 ログ通知先一覧", sections.join("\n"));
    return;
  }
  if (sub === "preset") {
    const preset = interaction.options.getString("preset", true);
    if (!isLogPreset(preset)) {
      await replyEmbed(
        interaction,
        "⚠️ 不明なプリセットです",
        "不明なプリセットです。",
        EMBED_COLOR_ERROR,
      );
      return;
    }
    const channel = interaction.options.getChannel("channel", true);
    const types = LOG_PRESETS[preset];
    for (const type of types) store.set(guildId, type, channel.id);
    const warning =
      missingPermissionWarning(interaction, channel) + publicChannelWarning(interaction, channel);
    await replyEmbed(
      interaction,
      `📦 ${LOG_PRESET_LABELS[preset]}`,
      `${types.length}種別の通知先を <#${channel.id}> に設定しました（対象外の種別の設定はそのままです）。${warning}`,
      EMBED_COLOR_SUCCESS,
    );
    return;
  }
  const event = interaction.options.getString("event", true);
  if (!isLogType(event)) {
    await replyEmbed(
      interaction,
      "⚠️ 不明なログ種別です",
      "不明なログ種別です。",
      EMBED_COLOR_ERROR,
    );
    return;
  }
  if (sub === "disable") {
    store.delete(guildId, event);
    await replyEmbed(
      interaction,
      `${LOG_TYPE_EMOJIS[event]} ${LOG_TYPE_LABELS[event]}`,
      "通知を止めました。",
      EMBED_COLOR_SUCCESS,
    );
    return;
  }
  // 📌 set：通知先チャンネルを設定する
  const channel = interaction.options.getChannel("channel", true);
  store.set(guildId, event, channel.id);
  // ⚠️ Bot 自身が選んだチャンネルへ投稿できない場合は警告する。
  // これが無いと、設定は成功に見えてもその種別のログは全て
  // 送信時に捨てられてしまう。キャッシュからのベストエフォートで、
  // Bot のメンバー情報やチャンネルの権限上書きがキャッシュに無ければ
  // 設定を妨げずにチェックを省略する。
  const warning =
    missingPermissionWarning(interaction, channel) + publicChannelWarning(interaction, channel);
  await replyEmbed(
    interaction,
    `${LOG_TYPE_EMOJIS[event]} ${LOG_TYPE_LABELS[event]}`,
    `通知先を <#${channel.id}> に設定しました。${warning}`,
    EMBED_COLOR_SUCCESS,
  );
}
