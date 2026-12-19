import type { Client } from "discord.js";
import {
  discordTimestamp,
  formatDuration,
  type VoiceSessionTracker,
} from "../../domain/voiceSessions.js";
import type { LogSender } from "../sendLog.js";
import { userLabel } from "./helpers.js";

export function registerVoiceEvents(
  client: Client,
  sender: LogSender,
  tracker?: VoiceSessionTracker,
): void {
  // ------------------
  // 2.4 ボイス
  // ------------------

  // ------------------
  // 🎙️ VC 状態変化ログ
  // ------------------
  client.on("voiceStateUpdate", async (oldState, newState) => {
    const guildId = newState.guild.id;
    const member = newState.member ?? oldState.member;
    if (!member || member.user.bot) return;
    const oldChannelId = oldState.channelId;
    const newChannelId = newState.channelId;

    // ------------------------------------------------------------
    // 🎙️ VC 参加・退出・移動
    // 📝 通話時間は記録した参加時刻から測る（保存済みのため再起動でもリセットされない）。
    // 移動では元の参加時刻を維持する。
    // ------------------------------------------------------------
    if (oldChannelId !== newChannelId) {
      const now = Date.now();
      if (!oldChannelId && newChannelId) {
        const session = tracker?.start(guildId, member.id, newChannelId, now);
        const channelCall = tracker?.channelJoin(guildId, newChannelId, member.id, now);
        await sender.send(
          guildId,
          "voice",
          [
            { name: "ユーザー", value: userLabel(member.user), inline: true },
            { name: "チャンネル", value: `<#${newChannelId}>`, inline: true },
            ...(session
              ? [
                  {
                    name: "参加時刻",
                    value: discordTimestamp(session.joinedAtMs),
                    inline: true,
                  },
                ]
              : []),
            ...(channelCall && tracker
              ? [
                  {
                    name: "チャンネル通話時間",
                    value: channelCall.isNew
                      ? "通話開始（0秒）"
                      : `${formatDuration(tracker.channelElapsed(channelCall.session, now))}（継続中）`,
                    inline: true,
                  },
                ]
              : []),
          ],
          `VC参加: ${member.user.username} → <#${newChannelId}>`,
        );
        return;
      }
      if (oldChannelId && !newChannelId) {
        const ended = tracker?.end(guildId, member.id, now);
        const channelLeft = tracker?.channelLeave(guildId, oldChannelId, member.id, now);
        const fields = [
          { name: "ユーザー", value: userLabel(member.user), inline: true },
          { name: "チャンネル", value: `<#${oldChannelId}>`, inline: true },
        ];
        let description = `VC退出: ${member.user.username} ← <#${oldChannelId}>`;
        if (ended) {
          fields.push(
            {
              name: "参加時刻",
              value: discordTimestamp(ended.session.joinedAtMs),
              inline: true,
            },
            {
              name: "通話時間",
              value: formatDuration(ended.durationMs),
              inline: true,
            },
          );
          description += `（通話時間 ${formatDuration(ended.durationMs)}）`;
          if (ended.session.estimated) {
            fields.push({
              name: "注意",
              value: "Bot起動後に計測を開始したため、実際の通話時間より短い可能性があります。",
              inline: false,
            });
          }
        } else {
          fields.push({
            name: "通話時間",
            value: "不明（参加時の記録がありません）",
            inline: true,
          });
        }
        if (channelLeft?.ended) {
          fields.push({
            name: "チャンネル通話時間",
            value: `${formatDuration(channelLeft.ended.durationMs)}（通話終了）`,
            inline: true,
          });
          description += `（チャンネル通話 ${formatDuration(channelLeft.ended.durationMs)}で終了）`;
        } else if (
          channelLeft?.elapsedMs !== null &&
          channelLeft?.elapsedMs !== undefined &&
          tracker
        ) {
          fields.push({
            name: "チャンネル通話時間",
            value: `${formatDuration(channelLeft.elapsedMs)}（継続中）`,
            inline: true,
          });
        }
        await sender.send(guildId, "voice", fields, description);
        return;
      }
      // ------------------------------------------------------------
      // 🎙️ 移動：元の参加時刻を維持し、これまでの経過時間を表示する
      // 📝 ここでは両チャンネルとも非 null（参加・退出は上で処理済み）。
      // ------------------------------------------------------------
      const moved = tracker?.move(guildId, member.id, newChannelId!, now);
      const oldChannelLeft = tracker?.channelLeave(guildId, oldChannelId!, member.id, now);
      const newChannelCall = tracker?.channelJoin(guildId, newChannelId!, member.id, now);
      await sender.send(
        guildId,
        "voice",
        [
          { name: "ユーザー", value: userLabel(member.user), inline: true },
          { name: "チャンネル", value: `<#${newChannelId!}>`, inline: true },
          ...(moved && tracker
            ? [
                {
                  name: "経過時間",
                  value: formatDuration(tracker.elapsed(moved, now)),
                  inline: true,
                },
              ]
            : []),
          // ------------------------------------------------------------
          // 📞 この移動で旧チャンネルが空になった場合、その通話はここで終了する。
          // 旧コードではこの結果を捨てていたため、旧チャンネルの合計通話時間が
          // どのログにも出なかった。
          // ------------------------------------------------------------
          ...(oldChannelLeft?.ended
            ? [
                {
                  name: "チャンネル通話時間",
                  value: `<#${oldChannelId}> ${formatDuration(oldChannelLeft.ended.durationMs)}（通話終了）`,
                  inline: true,
                },
              ]
            : []),
          ...(newChannelCall && tracker
            ? [
                {
                  name: "チャンネル通話時間",
                  value: newChannelCall.isNew
                    ? "通話開始（0秒）"
                    : `${formatDuration(tracker.channelElapsed(newChannelCall.session, now))}（継続中）`,
                  inline: true,
                },
              ]
            : []),
        ],
        `VC移動: ${member.user.username} <#${oldChannelId}> → <#${newChannelId}>`,
      );
      return;
    }

    // ------------------------------------------------
    // 🔇 ミュート・デフ・配信の状態変化
    // 📝 参加・退出とは別の `voice_state` 種別で送る。
    // ------------------------------------------------
    const changes: string[] = [];
    if (oldState.mute !== newState.mute)
      changes.push(`サーバーミュート: ${newState.mute ? "ON" : "OFF"}`);
    if (oldState.deaf !== newState.deaf)
      changes.push(`サーバーデフ: ${newState.deaf ? "ON" : "OFF"}`);
    if (oldState.selfMute !== newState.selfMute)
      changes.push(`ミュート: ${newState.selfMute ? "ON" : "OFF"}`);
    if (oldState.selfDeaf !== newState.selfDeaf)
      changes.push(`デフ: ${newState.selfDeaf ? "ON" : "OFF"}`);
    if (oldState.streaming !== newState.streaming)
      changes.push(`配信: ${newState.streaming ? "開始" : "終了"}`);
    if (oldState.selfVideo !== newState.selfVideo)
      changes.push(`ビデオ: ${newState.selfVideo ? "ON" : "OFF"}`);
    if (!changes.length) return;
    const session = tracker?.get(guildId, member.id);
    await sender.send(guildId, "voice_state", [
      { name: "ユーザー", value: userLabel(member.user), inline: true },
      {
        name: "チャンネル",
        value: newChannelId ? `<#${newChannelId}>` : "—",
        inline: true,
      },
      { name: "変更", value: changes.join("\n") },
      ...(session && tracker
        ? [
            {
              name: "経過時間",
              value: formatDuration(tracker.elapsed(session)),
              inline: true,
            },
          ]
        : []),
    ]);
  });
}
