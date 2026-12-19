import { AuditLogEvent, type Client } from "discord.js";
import type { LogSender } from "../sendLog.js";
import { userLabel } from "./helpers.js";

export function registerBanEvents(client: Client, sender: LogSender): void {
  // ------------------
  // 2.5 BAN
  // ------------------

  // --------------------
  // 🔨 メンバー BAN ログ
  // --------------------
  client.on("guildBanAdd", async (ban) => {
    // ------------------------------------------------------------
    // ⚠️ 最新の BAN 監査ログが必ずしも今回の BAN とは限らない。
    // 直前に別の BAN があった場合や、今回の監査ログがまだ書き込まれていない場合、
    // entries.first() を取ると前の BAN の理由を今回のユーザーに付けてしまう。
    // 対象が BAN されたユーザーと一致するエントリだけ採用し、それ以外は
    // 誤った理由より「理由なし」で報告する。
    // ------------------------------------------------------------
    const reason = await ban.guild
      // ---------------------
      // 最新 5 件まで確認する
      // ---------------------
      .fetchAuditLogs({ type: AuditLogEvent.MemberBanAdd, limit: 5 })
      .then((logs) => logs.entries.find((entry) => entry.target?.id === ban.user.id)?.reason ?? "")
      .catch(() => "");
    await sender.send(
      ban.guild.id,
      "member_ban",
      [
        { name: "ユーザー", value: userLabel(ban.user), inline: true },
        { name: "理由", value: reason || "—" },
      ],
      `BAN: ${ban.user.username}`,
    );
  });

  // ------------------------
  // 🔓 メンバー BAN 解除ログ
  // ------------------------
  client.on("guildBanRemove", async (ban) => {
    await sender.send(
      ban.guild.id,
      "member_unban",
      [{ name: "ユーザー", value: userLabel(ban.user), inline: true }],
      `BAN解除: ${ban.user.username}`,
    );
  });
}
