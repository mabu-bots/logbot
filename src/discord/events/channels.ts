import type { Client, GuildChannel } from "discord.js";
import type { LogSender } from "../sendLog.js";
import { channelLabel, channelTypeLabel, permissionDiffLines } from "./helpers.js";

// 📌 チャンネル権限上書きの差分表示に必要な最小限の情報
interface OverwriteSnapshot {
  id: string;
  type: number;
  allow: bigint;
  deny: bigint;
}

// 🔐 権限上書きの変更点を列挙する（対象はロール名・@everyone・ユーザーID）
export function overwriteDiffLines(
  before: OverwriteSnapshot[],
  after: OverwriteSnapshot[],
  nameOf: (overwrite: OverwriteSnapshot) => string,
): string[] {
  const lines: string[] = [];
  const beforeById = new Map(before.map((o) => [o.id, o]));
  const afterById = new Map(after.map((o) => [o.id, o]));
  for (const overwrite of after) {
    const old = beforeById.get(overwrite.id);
    if (!old) {
      lines.push(`${nameOf(overwrite)}: 権限上書きを追加`);
      continue;
    }
    if (old.allow !== overwrite.allow) {
      for (const line of permissionDiffLines(old.allow, overwrite.allow)) {
        lines.push(`${nameOf(overwrite)} 許可: ${line.replace(/^権限を/, "")}`);
      }
    }
    if (old.deny !== overwrite.deny) {
      for (const line of permissionDiffLines(old.deny, overwrite.deny)) {
        lines.push(`${nameOf(overwrite)} 拒否: ${line.replace(/^権限を/, "")}`);
      }
    }
  }
  for (const overwrite of before) {
    if (!afterById.has(overwrite.id)) {
      lines.push(`${nameOf(overwrite)}: 権限上書きを削除`);
    }
  }
  return lines;
}

export function registerChannelEvents(client: Client, sender: LogSender): void {
  // 📌 2.3 チャンネル

  // ➕ チャンネル作成ログ
  client.on("channelCreate", async (channel) => {
    if (channel.isDMBased()) return;
    if (!channel.guildId) return;
    await sender.send(channel.guildId, "channel_create", [
      {
        name: "チャンネル",
        value: channelLabel(channel.guildId, channel.id, channel.name),
        inline: true,
      },
      { name: "種類", value: channelTypeLabel(channel.type), inline: true },
      ...(channel.parentId
        ? [
            {
              name: "親チャンネル",
              value: channelLabel(channel.guildId, channel.parentId, channel.parent?.name),
              inline: true,
            },
          ]
        : []),
    ]);
  });

  // 🔧 チャンネル更新ログ（名前・トピック・設定・権限上書きの差分）
  client.on("channelUpdate", async (oldChannel, newChannel) => {
    if (newChannel.isDMBased() || oldChannel.isDMBased()) return;
    if (!newChannel.guildId) return;
    const lines: string[] = [];
    if (oldChannel.name !== newChannel.name) {
      lines.push(`名前: #${oldChannel.name} → #${newChannel.name}`);
    }
    const oldTopic = "topic" in oldChannel ? oldChannel.topic : null;
    const newTopic = "topic" in newChannel ? newChannel.topic : null;
    if (oldTopic !== newTopic) {
      lines.push(`トピック: ${oldTopic || "（なし）"} → ${newTopic || "（なし）"}`);
    }
    const oldNsfw = "nsfw" in oldChannel ? oldChannel.nsfw : null;
    const newNsfw = "nsfw" in newChannel ? newChannel.nsfw : null;
    if (oldNsfw !== null && newNsfw !== null && oldNsfw !== newNsfw) {
      lines.push(`年齢制限: ${newNsfw ? "あり" : "なし"}`);
    }
    const oldSlow = "rateLimitPerUser" in oldChannel ? oldChannel.rateLimitPerUser : null;
    const newSlow = "rateLimitPerUser" in newChannel ? newChannel.rateLimitPerUser : null;
    if (oldSlow !== null && newSlow !== null && oldSlow !== newSlow) {
      lines.push(`低速モード: ${oldSlow}秒 → ${newSlow}秒`);
    }
    if (oldChannel.parentId !== newChannel.parentId) {
      const parentName = (channel: GuildChannel) => channel.parent?.name ?? "（なし）";
      lines.push(
        `カテゴリー: ${parentName(oldChannel as GuildChannel)} → ${parentName(newChannel as GuildChannel)}`,
      );
    }
    // 🔐 権限上書き（非公開化・公開化を含む重要変更）
    const snapshot = (channel: GuildChannel): OverwriteSnapshot[] =>
      [...channel.permissionOverwrites.cache.values()].map((overwrite) => ({
        id: overwrite.id,
        type: overwrite.type,
        allow: overwrite.allow.bitfield,
        deny: overwrite.deny.bitfield,
      }));
    const guild = (newChannel as GuildChannel).guild;
    lines.push(
      ...overwriteDiffLines(
        snapshot(oldChannel as GuildChannel),
        snapshot(newChannel as GuildChannel),
        (overwrite) => {
          if (overwrite.id === guild.id) return "@everyone";
          const role = guild.roles.cache.get(overwrite.id);
          if (role) return `@${role.name}`;
          return `ユーザー（ID: \`${overwrite.id}\`）`;
        },
      ),
    );
    if (!lines.length) return;
    await sender.send(newChannel.guildId, "channel_update", [
      {
        name: "チャンネル",
        value: channelLabel(newChannel.guildId, newChannel.id, newChannel.name),
        inline: true,
      },
      { name: "変更", value: lines.join("\n") },
    ]);
  });

  // ➖ チャンネル削除ログ（削除後はリンクが開けないため平文名とID）
  client.on("channelDelete", async (channel) => {
    if (channel.isDMBased()) return;
    if (!channel.guildId) return;
    await sender.send(channel.guildId, "channel_delete", [
      { name: "名前", value: `#${channel.name}`, inline: true },
      { name: "種類", value: channelTypeLabel(channel.type), inline: true },
      { name: "チャンネルID", value: `\`${channel.id}\``, inline: true },
    ]);
  });
}
