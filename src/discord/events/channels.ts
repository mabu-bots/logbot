import type { Client } from "discord.js";
import type { LogSender } from "../sendLog.js";
import { channelTypeLabel } from "./helpers.js";

export function registerChannelEvents(client: Client, sender: LogSender): void {
  // ------------------
  // 2.3 チャンネル
  // ------------------

  // ---------------------
  // ➕ チャンネル作成ログ
  // ---------------------
  client.on("channelCreate", async (channel) => {
    if (channel.isDMBased()) return;
    if (!channel.guildId) return;
    await sender.send(
      channel.guildId,
      "channel_create",
      [
        { name: "チャンネル", value: `<#${channel.id}>`, inline: true },
        { name: "種類", value: channelTypeLabel(channel.type), inline: true },
        { name: "名前", value: channel.name, inline: true },
      ],
      `チャンネル作成: #${channel.name}`,
    );
  });

  // -------------------------------------
  // 🔧 チャンネル更新ログ（名前変更のみ）
  // -------------------------------------
  client.on("channelUpdate", async (oldChannel, newChannel) => {
    if (newChannel.isDMBased() || oldChannel.isDMBased()) return;
    if (!newChannel.guildId || oldChannel.name === newChannel.name) return;
    await sender.send(newChannel.guildId, "channel_update", [
      { name: "チャンネル", value: `<#${newChannel.id}>`, inline: true },
      { name: "名前", value: `${oldChannel.name} → ${newChannel.name}` },
    ]);
  });

  // ---------------------
  // ➖ チャンネル削除ログ
  // ---------------------
  client.on("channelDelete", async (channel) => {
    if (channel.isDMBased()) return;
    if (!channel.guildId) return;
    await sender.send(
      channel.guildId,
      "channel_delete",
      [
        { name: "名前", value: channel.name, inline: true },
        { name: "種類", value: channelTypeLabel(channel.type), inline: true },
        { name: "チャンネルID", value: `\`${channel.id}\``, inline: true },
      ],
      `チャンネル削除: #${channel.name}`,
    );
  });
}
