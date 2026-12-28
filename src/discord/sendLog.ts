import { AttachmentBuilder, EmbedBuilder, type Client, type TextChannel } from "discord.js";
import {
  LOG_TYPE_COLORS,
  LOG_TYPE_EMOJIS,
  LOG_TYPE_LABELS,
  type LogType,
} from "../domain/logTypes.js";
import { isLogTypeEnabled, type PrivacyPolicy } from "../domain/privacy.js";
import { truncate } from "../domain/text.js";
import type { Logger } from "../platform/logger.js";
import type { LogConfigStore } from "../platform/store.js";

export interface LogField {
  name: string;
  value: string;
  inline?: boolean;
}

const FIELD_EMOJIS: Record<string, string> = {
  ユーザー: "👤",
  ユーザーID: "🆔",
  チャンネル: "💬",
  チャンネルID: "🆔",
  メッセージID: "🆔",
  内容: "📝",
  編集前: "📝",
  編集後: "✏️",
  件数: "🔢",
  添付ファイル: "📎",
  アカウント作成日: "📅",
  追加ロール: "➕",
  削除ロール: "➖",
  ニックネーム: "🏷️",
  種類: "📁",
  名前: "🏷️",
  変更: "🔄",
  理由: "💭",
  通話時間: "⏱️",
  経過時間: "⏱️",
  参加時刻: "🕐",
  チャンネル通話時間: "📞",
  ロール: "🎭",
  ロールID: "🆔",
  スレッド: "🧵",
  スレッドID: "🆔",
  親チャンネル: "📁",
  作成者: "👤",
  招待先: "💬",
  コード: "🔗",
  有効期限: "⏳",
  使用上限: "🔢",
  絵文字: "😀",
  絵文字ID: "🆔",
  スタンプ: "🏷️",
  スタンプID: "🆔",
  メッセージ: "🔗",
  投稿者: "👤",
  タイムアウト: "⏳",
  注意: "⚠️",
  動作: "🎙️",
  移動先: "➡️",
  移動元: "⬅️",
};

function fieldName(name: string): string {
  const emoji = FIELD_EMOJIS[name];
  return emoji ? `${emoji} ${name}` : name;
}

// 🎨 Sends log embeds to the per-guild, per-type destination channel.
// A type with no destination (or disabled by the privacy policy) is
// dropped silently; a configured but unusable channel warns, so a
// misconfiguration cannot silently swallow a whole log type. Sent
// messages are recorded when retention enforcement is on
// (retentionDays > 0) so they can be deleted when they expire.
export class LogSender {
  constructor(
    private client: Client,
    private store: LogConfigStore,
    private policy: PrivacyPolicy,
    private logger: Logger,
  ) {}

  async send(
    guildId: string,
    logType: LogType,
    fields: LogField[],
    description?: string,
    // 📎 再添付するファイル（削除された添付の保全用。本文記録が有効な
    // ときだけ呼び出し側が渡す）
    files?: AttachmentBuilder[],
  ): Promise<void> {
    if (!isLogTypeEnabled(this.policy, logType)) return;
    const channelId = this.store.get(guildId, logType);
    if (!channelId) return;
    // 🎨 Cache first: channels.fetch/guilds.fetch are REST calls and log
    // events are frequent (voice state changes especially).
    const channel =
      this.client.channels.cache.get(channelId) ??
      (await this.client.channels.fetch(channelId).catch(() => null));
    if (!channel || !channel.isTextBased()) {
      this.logger.warn(
        `[logbot] log channel unusable for ${logType} in guild ${guildId}: channel ${channelId} not found or not text-based. The log was dropped.`,
      );
      return;
    }
    const guildName =
      this.client.guilds.cache.get(guildId)?.name ??
      (await this.client.guilds
        .fetch(guildId)
        .then((g) => g.name)
        .catch(() => null));
    const embed = new EmbedBuilder()
      .setTitle(`${LOG_TYPE_EMOJIS[logType]} ${LOG_TYPE_LABELS[logType]}`)
      .setColor(LOG_TYPE_COLORS[logType])
      .setTimestamp(new Date())
      .setFooter({ text: "🔍 ログボット" });
    if (guildName) embed.setAuthor({ name: `📋 ${guildName}` });
    if (description) embed.setDescription(truncate(description, 4000));
    for (const field of fields) {
      embed.addFields({
        name: fieldName(field.name),
        value: truncate(field.value || "—", 1024),
        inline: field.inline ?? false,
      });
    }
    const sent = await (channel as TextChannel)
      .send({
        embeds: [embed],
        ...(files?.length ? { files } : {}),
        // 🔕 ログ本文・名前の中のメンションで通知を鳴らさない
        allowedMentions: { parse: [] },
      })
      .catch((error: unknown) => {
        this.logger.warn(
          `[logbot] failed to send ${logType} log to channel ${channelId} in guild ${guildId}:`,
          error,
        );
        return null;
      });
    if (sent && this.policy.retentionDays > 0) {
      try {
        this.store.recordSentLogMessage({
          guildId,
          channelId,
          messageId: sent.id,
          logType,
          createdAtMs: Date.now(),
        });
      } catch (error) {
        this.logger.warn("[logbot] failed to record sent log message for retention:", error);
      }
    }
  }
}
