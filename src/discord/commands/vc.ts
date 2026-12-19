import { ChannelType, SlashCommandBuilder, type ChatInputCommandInteraction } from "discord.js";
import {
  discordTimestamp,
  formatDuration,
  parseManualTime,
  shortTimestamp,
  type VoiceSessionTracker,
} from "../../domain/voiceSessions.js";
import {
  EMBED_COLOR_ERROR,
  EMBED_COLOR_INFO,
  EMBED_COLOR_SUCCESS,
  hasManageGuild,
  replyEmbed,
} from "./reply.js";

// ==================
// 6. /vc
// ==================

// -------------------
// 🎙️ /vc コマンド定義
// -------------------
export const vcCommand = new SlashCommandBuilder()
  .setName("vc")
  .setDescription("通話中のVCと経過時間を確認します")
  .addSubcommand((sub) => sub.setName("list").setDescription("通話中の全員と経過時間を表示します"))
  .addSubcommand((sub) =>
    sub
      .setName("time")
      .setDescription("指定したユーザーの通話経過時間を表示します")
      .addUserOption((opt) => opt.setName("user").setDescription("対象ユーザー").setRequired(true)),
  )
  .addSubcommand((sub) =>
    sub
      .setName("set")
      .setDescription("参加時刻を手動で設定します（Bot起動前からの通話時間の補正用・管理者限定）")
      // ------------------------------------------------------------
      // 📌 Discord の仕様：必須オプションは任意オプションより先に置くため、
      // `time`（必須）は `user` / `channel`（任意）より前に置く。
      // ------------------------------------------------------------
      .addStringOption((opt) =>
        opt
          .setName("time")
          .setDescription("時刻（例：2時間前 / 17:00 / 2026-11-14 17:00）")
          .setRequired(true),
      )
      .addUserOption((opt) =>
        opt.setName("user").setDescription("参加時刻を設定するユーザー（通話中の人のみ）"),
      )
      .addChannelOption((opt) =>
        opt
          .setName("channel")
          .setDescription("開始時刻を設定するVCチャンネル（通話中のチャンネルのみ）")
          .addChannelTypes(ChannelType.GuildVoice),
      ),
  );

// ---------------------
// 🎙️ /vc コマンドの処理
// ---------------------
export async function handleVcCommand(
  interaction: ChatInputCommandInteraction,
  tracker: VoiceSessionTracker,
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
  const now = Date.now();
  const sub = interaction.options.getSubcommand();
  if (sub === "set") {
    // -------------------------------------------------------
    // 🛡️ 手動補正は通話時間を偽装できるためサーバー管理者限定
    // -------------------------------------------------------
    if (!hasManageGuild(interaction)) {
      await replyEmbed(
        interaction,
        "🛡️ 権限がありません",
        "`/vc set` はサーバー管理者（サーバー管理権限）のみ使用できます。",
        EMBED_COLOR_ERROR,
      );
      return;
    }
    const user = interaction.options.getUser("user");
    const channel = interaction.options.getChannel("channel");
    if (!user && !channel) {
      await replyEmbed(
        interaction,
        "⚠️ 対象を指定してください",
        "ユーザーかチャンネルのどちらかを指定してください。",
        EMBED_COLOR_ERROR,
      );
      return;
    }
    const timeInput = interaction.options.getString("time", true);
    const atMs = parseManualTime(timeInput, now);
    if (atMs === null) {
      await replyEmbed(
        interaction,
        "⚠️ 時刻を読み取れませんでした",
        "例：`2時間前` / `90分前` / `17:00` / `2026-11-14 17:00`（日本時間・未来や30日より前は不可）",
        EMBED_COLOR_ERROR,
      );
      return;
    }
    // ------------------------------------------------------------
    // ⚠️ 両方の対象を先に検証する。不正なチャンネルがあると、
    // ユーザーへの補正だけが適用された半端な状態になってしまうため。
    // ------------------------------------------------------------
    if (user && !tracker.get(guildId, user.id)) {
      await replyEmbed(
        interaction,
        "🎙️ VCに参加していません",
        `<@${user.id}> は現在VCに参加していません。参加中の人のみ設定できます。`,
        EMBED_COLOR_ERROR,
      );
      return;
    }
    if (channel && !tracker.channelGet(guildId, channel.id)) {
      await replyEmbed(
        interaction,
        "📞 通話中ではありません",
        `<#${channel.id}> は現在通話中ではありません。通話中のチャンネルのみ設定できます。`,
        EMBED_COLOR_ERROR,
      );
      return;
    }
    const lines: string[] = [];
    if (user) {
      const corrected = tracker.setJoinTime(guildId, user.id, atMs)!;
      lines.push(
        `🎙️ <@${user.id}> の参加時刻を ${discordTimestamp(atMs)} に設定しました。\n⏱️ 経過時間：${formatDuration(tracker.elapsed(corrected, now))}`,
      );
    }
    if (channel) {
      const correctedChannel = tracker.setChannelStart(guildId, channel.id, atMs)!;
      lines.push(
        `📞 <#${channel.id}> の通話開始時刻を ${discordTimestamp(atMs)} に設定しました。\n⏱️ チャンネル通話時間：${formatDuration(tracker.channelElapsed(correctedChannel, now))}`,
      );
    }
    await replyEmbed(
      interaction,
      "⏱️ 参加時刻を設定しました",
      lines.join("\n"),
      EMBED_COLOR_SUCCESS,
    );
    return;
  }
  if (sub === "time") {
    const user = interaction.options.getUser("user", true);
    const session = tracker.get(guildId, user.id);
    if (!session) {
      await replyEmbed(
        interaction,
        "🎙️ VCに参加していません",
        `<@${user.id}> は現在VCに参加していません。`,
        EMBED_COLOR_ERROR,
      );
      return;
    }
    const channelSession = tracker.channelGet(guildId, session.channelId);
    const lines = [
      `**ユーザー**　<@${user.id}>`,
      `**チャンネル**　<#${session.channelId}>`,
      `**経過時間**　⏱️ ${formatDuration(tracker.elapsed(session, now))}`,
      `**参加時刻**　${shortTimestamp(session.joinedAtMs)}（${discordTimestamp(session.joinedAtMs)}）`,
    ];
    if (channelSession) {
      lines.push(
        `**チャンネル通話時間**　📞 ${formatDuration(tracker.channelElapsed(channelSession, now))}${channelSession.estimated ? "（推定）" : ""}`,
      );
    }
    if (session.estimated) {
      lines.push(
        "\n※（推定）はBot起動後に計測を開始したため、実際の通話時間より短い可能性があります。`/vc set` で参加時刻を補正できます。",
      );
    }
    await replyEmbed(interaction, "🎙️ 通話中のVC", lines.join("\n"));
    return;
  }
  // ------------------------------------------------------------
  // 📋 list：VC チャンネルごとにまとめ、チャンネル自体の通話時間を先に表示する
  // 📝 他の返信と違い公開（ephemeral でない）で誰でも使えるため、
  // チャンネル全体で見て話せる。
  // ------------------------------------------------------------
  const sessions = tracker.list(guildId);
  if (!sessions.length) {
    await replyEmbed(
      interaction,
      "🎙️ 通話中のVC",
      "現在VCに参加している人はいません。",
      EMBED_COLOR_INFO,
      false,
    );
    return;
  }
  const byChannel = new Map<string, typeof sessions>();
  for (const session of sessions) {
    const group = byChannel.get(session.channelId) ?? [];
    group.push(session);
    byChannel.set(session.channelId, group);
  }
  const lines: string[] = [];
  let anyEstimated = false;
  let longest: { userId: string; elapsedMs: number } | null = null;
  for (const session of sessions) {
    const elapsedMs = tracker.elapsed(session, now);
    if (!longest || elapsedMs > longest.elapsedMs) longest = { userId: session.userId, elapsedMs };
    if (session.estimated) anyEstimated = true;
  }
  for (const [channelId, group] of byChannel) {
    // ------------------------------------------------------------
    // 👑 セッションは参加順に並ぶため、グループの先頭が最も早く参加した人（このチャンネルで最長）
    // ------------------------------------------------------------
    const channelSession = tracker.channelGet(guildId, channelId);
    if (channelSession?.estimated) anyEstimated = true;
    const channelElapsed = channelSession
      ? `　📞 通話 ${formatDuration(tracker.channelElapsed(channelSession, now))}${channelSession.estimated ? "（推定）" : ""}`
      : "";
    // ------------------------------------------------------------
    // 🔗 チャンネルメンション（タップで VC へ移動できる）。単なる `#名前` ではない。
    // ------------------------------------------------------------
    lines.push(`📞 <#${channelId}>　${group.length}人${channelElapsed}`);
    for (const session of group) {
      const elapsedMs = tracker.elapsed(session, now);
      const crown = longest?.userId === session.userId ? " 👑最長" : "";
      lines.push(
        `　🎙️ <@${session.userId}>　⏱️ ${formatDuration(elapsedMs)}（${shortTimestamp(session.joinedAtMs)}〜）${session.estimated ? "（推定）" : ""}${crown}`,
      );
    }
  }
  lines.push(
    `\n合計 ${sessions.length}人・${byChannel.size}チャンネル${longest ? `　👑 最長は <@${longest.userId}>（${formatDuration(longest.elapsedMs)}）` : ""}`,
  );
  if (anyEstimated) {
    lines.push(
      "※（推定）はBot起動後に計測を開始したため、実際の通話時間より短い可能性があります。",
    );
  }
  await replyEmbed(interaction, "🎙️ 通話中のVC", lines.join("\n"), EMBED_COLOR_INFO, false);
}
