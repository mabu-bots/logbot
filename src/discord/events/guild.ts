import type { Client } from "discord.js";
import type { LogSender } from "../sendLog.js";
import { maskInviteCode, roleDiffLines, userLabel } from "./helpers.js";

// 📌 サーバー構成の変更ログ（ロール・スレッド・招待リンク・絵文字）
// 📝 #5 の優先順位判断で、通知量が少なく追加権限も要らないものから
// 追加した。招待リンクのコードはそのまま使うと参加できてしまうため
// マスクして出し、作成者・招待先・有効期限で運営が確認できる形にする。

export function registerGuildEvents(client: Client, sender: LogSender): void {
  // 🎭 ロール作成ログ
  client.on("roleCreate", async (role) => {
    await sender.send(role.guild.id, "guild_role_create", [
      { name: "ロール", value: `<@&${role.id}>`, inline: true },
      { name: "名前", value: role.name, inline: true },
      { name: "ロールID", value: `\`${role.id}\``, inline: true },
    ]);
  });

  // 🎭 ロール削除ログ（削除後はメンションが解決しないため名前とID）
  client.on("roleDelete", async (role) => {
    await sender.send(role.guild.id, "guild_role_delete", [
      { name: "名前", value: role.name, inline: true },
      { name: "ロールID", value: `\`${role.id}\``, inline: true },
    ]);
  });

  // 🎭 ロール更新ログ（名前・色などの差分のみ。並び順だけの変更は
  // ロール一覧の並べ替えで大量に発火するため対象外）
  client.on("roleUpdate", async (oldRole, newRole) => {
    const lines = roleDiffLines(
      {
        name: oldRole.name,
        color: oldRole.color,
        hoist: oldRole.hoist,
        mentionable: oldRole.mentionable,
        permissions: oldRole.permissions.bitfield,
      },
      {
        name: newRole.name,
        color: newRole.color,
        hoist: newRole.hoist,
        mentionable: newRole.mentionable,
        permissions: newRole.permissions.bitfield,
      },
    );
    if (!lines.length) return;
    await sender.send(newRole.guild.id, "guild_role_update", [
      { name: "ロール", value: `<@&${newRole.id}>`, inline: true },
      { name: "変更", value: lines.join("\n") },
    ]);
  });

  // 🧵 スレッド作成ログ（新規作成のみ。既存スレッドへの参加・同期で
  // 発火する分は newlyCreated=false のため除外し、通知の洪水を防ぐ）
  client.on("threadCreate", async (thread, newlyCreated) => {
    if (!newlyCreated) return;
    await sender.send(thread.guildId, "thread_create", [
      { name: "スレッド", value: `<#${thread.id}>`, inline: true },
      { name: "名前", value: thread.name, inline: true },
      ...(thread.parentId
        ? [{ name: "親チャンネル", value: `<#${thread.parentId}>`, inline: true }]
        : []),
    ]);
  });

  // 🧵 スレッド削除ログ
  client.on("threadDelete", async (thread) => {
    await sender.send(thread.guildId, "thread_delete", [
      { name: "名前", value: thread.name, inline: true },
      { name: "スレッドID", value: `\`${thread.id}\``, inline: true },
      ...(thread.parentId
        ? [{ name: "親チャンネル", value: `<#${thread.parentId}>`, inline: true }]
        : []),
    ]);
  });

  // 🔗 招待リンク作成ログ（コードはマスク表示）
  client.on("inviteCreate", async (invite) => {
    if (!invite.guild) return;
    const fields = [
      {
        name: "作成者",
        value: invite.inviter ? userLabel(invite.inviter) : "不明",
        inline: true,
      },
      {
        name: "招待先",
        value: invite.channelId ? `<#${invite.channelId}>` : "不明",
        inline: true,
      },
      { name: "コード", value: `\`${maskInviteCode(invite.code)}\``, inline: true },
      {
        name: "有効期限",
        value: invite.expiresTimestamp
          ? `<t:${Math.floor(invite.expiresTimestamp / 1000)}:R>`
          : "無期限",
        inline: true,
      },
      {
        name: "使用上限",
        value: invite.maxUses ? `${invite.maxUses}回` : "無制限",
        inline: true,
      },
    ];
    await sender.send(invite.guild.id, "invite_create", fields);
  });

  // 🔗 招待リンク削除ログ（削除イベントでは作成者等が取れない場合がある）
  client.on("inviteDelete", async (invite) => {
    if (!invite.guild) return;
    await sender.send(invite.guild.id, "invite_delete", [
      { name: "コード", value: `\`${maskInviteCode(invite.code)}\``, inline: true },
      {
        name: "招待先",
        value: invite.channelId ? `<#${invite.channelId}>` : "不明",
        inline: true,
      },
    ]);
  });

  // 😀 絵文字作成ログ
  client.on("emojiCreate", async (emoji) => {
    await sender.send(emoji.guild.id, "emoji_create", [
      { name: "絵文字", value: emoji.toString(), inline: true },
      { name: "名前", value: emoji.name ?? "不明", inline: true },
      { name: "種類", value: emoji.animated ? "アニメーション" : "静止画", inline: true },
    ]);
  });

  // 😀 絵文字削除ログ（削除後は絵文字自体が表示できないため名前とID）
  client.on("emojiDelete", async (emoji) => {
    await sender.send(emoji.guild.id, "emoji_delete", [
      { name: "名前", value: emoji.name ?? "不明", inline: true },
      { name: "絵文字ID", value: `\`${emoji.id}\``, inline: true },
    ]);
  });
}
