import type { Client } from "discord.js";
import type { LogSender } from "../sendLog.js";
import { diffRoles, roleLabels, userLabel } from "./helpers.js";

export function registerMemberEvents(client: Client, sender: LogSender): void {
  // 👤 2.2 メンバー

  // 👋 メンバー参加ログ
  client.on("guildMemberAdd", async (member) => {
    await sender.send(member.guild.id, "member_join", [
      { name: "ユーザー", value: userLabel(member.user), inline: true },
      { name: "ユーザーID", value: `\`${member.id}\``, inline: true },
      {
        name: "アカウント作成日",
        value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`,
        inline: true,
      },
    ]);
  });

  // 🚪 メンバー退出ログ
  client.on("guildMemberRemove", async (member) => {
    // ⚠️ キャッシュに無いまま退出したメンバーは partial になりうる。
    // ユーザー情報が部分的なため、ハンドラ内で例外を起こさないよう
    // 全てのアクセスをガードする。
    await sender.send(member.guild.id, "member_leave", [
      { name: "ユーザー", value: userLabel(member.user), inline: true },
      { name: "ユーザーID", value: `\`${member.id}\``, inline: true },
    ]);
  });

  // 🎭 ロール・ニックネーム変更ログ
  client.on("guildMemberUpdate", async (oldMember, newMember) => {
    if (newMember.user.bot) return;
    // ⚠️ キャッシュに無い旧メンバーは partial でロールキャッシュが空。
    // そのまま差分を取ると現在のロール全てが「追加」と誤判定される。
    // 本当の変更前は分からない（取得しても現在の状態が返るだけ）ため、
    // partial の更新は除外する。
    if (oldMember.partial) return;
    const { added, removed } = diffRoles(
      [...oldMember.roles.cache.keys()],
      [...newMember.roles.cache.keys()],
    );
    const nickChanged = oldMember.nickname !== newMember.nickname;
    const oldTimeout = oldMember.communicationDisabledUntilTimestamp ?? null;
    const newTimeout = newMember.communicationDisabledUntilTimestamp ?? null;
    const timeoutChanged = oldTimeout !== newTimeout;
    if (!added.length && !removed.length && !nickChanged && !timeoutChanged) return;
    const roleNames = new Map(
      [...(newMember.guild.roles?.cache.values() ?? [])].map((role) => [role.id, role.name]),
    );
    // 📝 実際に変わったロール項目だけ表示する。ニックネームのみの変更で
    // 「なし」が2つ並ぶノイズを出さないため。
    const fields = [{ name: "ユーザー", value: userLabel(newMember.user), inline: true }];
    if (added.length)
      fields.push({
        name: "追加ロール",
        value: roleLabels(added, roleNames),
        inline: false,
      });
    if (removed.length)
      fields.push({
        name: "削除ロール",
        value: roleLabels(removed, roleNames),
        inline: false,
      });
    if (nickChanged) {
      fields.push({
        name: "ニックネーム",
        value: `${oldMember.nickname ?? "なし"} → ${newMember.nickname ?? "なし"}`,
        inline: false,
      });
    }
    if (timeoutChanged) {
      fields.push({
        name: "タイムアウト",
        value: newTimeout
          ? `<t:${Math.floor(newTimeout / 1000)}:F>（<t:${Math.floor(newTimeout / 1000)}:R>）まで`
          : "解除されました",
        inline: false,
      });
    }
    await sender.send(newMember.guild.id, "role_update", fields);
  });
}
