import { AttachmentBuilder, type Client } from "discord.js";
import {
  CONTENT_NOT_RECORDED,
  isMessageLogExcluded,
  type PrivacyPolicy,
} from "../../domain/privacy.js";
import type { LogSender } from "../sendLog.js";
import {
  attachmentList,
  attachmentsChanged,
  channelLabel,
  userLabel,
  type AttachmentInfo,
} from "./helpers.js";

// 📌 Message edit/delete logs. Privacy: bodies are recorded only when
// the policy explicitly enables message content; otherwise these
// logs carry metadata only, and excluded channels/users are skipped
// entirely.

// 📎 削除・編集で消える添付を再添付用に取得する（合計8MBまで。
// 取得できない分は一覧のリンク表示に任せる）
const REATTACH_TOTAL_LIMIT = 8 * 1024 * 1024;
async function fetchAttachments(attachments: AttachmentInfo[]): Promise<AttachmentBuilder[]> {
  const files: AttachmentBuilder[] = [];
  let total = 0;
  for (const item of attachments.slice(0, 10)) {
    if (!item.url || (item.size ?? 0) > REATTACH_TOTAL_LIMIT - total) continue;
    try {
      const response = await fetch(item.url, {
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) continue;
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.length > REATTACH_TOTAL_LIMIT - total) continue;
      total += buffer.length;
      files.push(new AttachmentBuilder(buffer, { name: item.name ?? "attachment" }));
    } catch {
      // 📝 取得失敗はログ自体を止めない
    }
  }
  return files;
}

// 💬 メッセージのチャンネル名（取れる場合だけ）
function channelNameOf(message: { channel?: unknown }): string | null {
  const channel = message.channel as { name?: unknown } | undefined;
  return typeof channel?.name === "string" ? channel.name : null;
}

export function registerMessageEvents(
  client: Client,
  sender: LogSender,
  policy: PrivacyPolicy,
): void {
  // 📨 2.1 メッセージ

  // ✏️ メッセージ編集ログ
  client.on("messageUpdate", async (oldMessage, newMessage) => {
    if (!newMessage.guildId) return;
    // ⚠️ 旧メッセージがキャッシュに無いと discord.js は content が null の
    // partial を渡す。「編集前」は空ではなく不明。新しい内容と比べると、
    // 本文が変わっていないイベントでも誤った編集ログ（編集前：(内容なし)）が
    // 出てしまう。例：古いメッセージの埋め込み展開が解決しただけの場合。
    // 編集前の本文が分からない編集は意味のあるログにならないため除外する。
    if (oldMessage.partial || oldMessage.content == null) return;
    // 📝 新しい側も partial の場合がある（キャッシュに無いチャンネル）。
    // 旧側と違い、今の内容は取得できる。
    let afterMessage = newMessage;
    if (newMessage.partial) {
      afterMessage = (await newMessage.fetch().catch(() => null)) ?? newMessage;
      if (afterMessage.partial) return;
    }
    if (afterMessage.author?.bot) return;
    if (
      isMessageLogExcluded(policy, {
        channelId: afterMessage.channelId,
        userId: afterMessage.author?.id,
      })
    ) {
      return;
    }
    const before = oldMessage.content;
    const after = afterMessage.content ?? "";
    const beforeAttachments = [...(oldMessage.attachments?.values() ?? [])];
    const afterAttachments = [...(afterMessage.attachments?.values() ?? [])];
    const attachmentDiff = attachmentsChanged(beforeAttachments, afterAttachments);
    // 📎 本文が同じでも添付の削除などは編集として記録する
    if (before === after && !attachmentDiff) return;
    const fields = [
      {
        name: "ユーザー",
        value: userLabel(afterMessage.author),
        inline: true,
      },
      {
        name: "チャンネル",
        value: channelLabel(
          afterMessage.guildId ?? "",
          afterMessage.channelId,
          channelNameOf(afterMessage),
        ),
        inline: true,
      },
      {
        name: "メッセージ",
        value: `[開く](https://discord.com/channels/${afterMessage.guildId}/${afterMessage.channelId}/${afterMessage.id})`,
        inline: true,
      },
      {
        name: "編集前",
        value: policy.includeMessageContent ? before || "(内容なし)" : CONTENT_NOT_RECORDED,
      },
      {
        name: "編集後",
        value: policy.includeMessageContent ? after || "(内容なし)" : CONTENT_NOT_RECORDED,
      },
    ];
    if (beforeAttachments.length || afterAttachments.length) {
      fields.push({
        name: "添付ファイル",
        value: attachmentDiff
          ? `変更前:\n${attachmentList(beforeAttachments, policy.includeMessageContent)}\n変更後:\n${attachmentList(afterAttachments, policy.includeMessageContent)}`
          : attachmentList(afterAttachments, policy.includeMessageContent),
        inline: false,
      });
    }
    // 📎 編集で取り除かれた添付だけ再添付する（残っている分は元が生きている）
    const afterIds = new Set(afterAttachments.map((a) => a.id));
    const removedAttachments = beforeAttachments.filter((a) => !afterIds.has(a.id));
    const files = policy.includeMessageContent ? await fetchAttachments(removedAttachments) : [];
    await sender.send(
      afterMessage.guildId ?? newMessage.guildId,
      "message_edit",
      fields,
      undefined,
      files,
    );
  });

  // 🗑️ メッセージ削除ログ
  client.on("messageDelete", async (message) => {
    if (!message.guildId || message.author?.bot) return;
    if (
      isMessageLogExcluded(policy, {
        channelId: message.channelId,
        userId: message.author?.id,
      })
    ) {
      return;
    }
    const attachments = [...(message.attachments?.values() ?? [])];
    const fields = [
      { name: "ユーザー", value: userLabel(message.author), inline: true },
      {
        name: "チャンネル",
        value: channelLabel(message.guildId, message.channelId, channelNameOf(message)),
        inline: true,
      },
      { name: "メッセージID", value: `\`${message.id}\``, inline: true },
      {
        name: "内容",
        value: policy.includeMessageContent
          ? message.content || "(内容なし・取得できませんでした)"
          : CONTENT_NOT_RECORDED,
      },
    ];
    if (attachments.length) {
      fields.push({
        name: "添付ファイル",
        value: attachmentList(attachments, policy.includeMessageContent),
        inline: false,
      });
    }
    // 📎 削除された添付は元のURLが失効するため再添付して保全する
    const files = policy.includeMessageContent ? await fetchAttachments(attachments) : [];
    await sender.send(message.guildId, "message_delete", fields, undefined, files);
  });

  // 🗑️ メッセージ一括削除ログ
  client.on("messageDeleteBulk", async (messages) => {
    const first = messages.first();
    if (!first?.guildId) return;
    if (isMessageLogExcluded(policy, { channelId: first.channelId })) return;
    // 📎 一括削除は添付の合計件数だけ示す（一覧は長くなりすぎるため）
    const attachmentCount = messages.reduce((total, m) => total + (m.attachments?.size ?? 0), 0);
    // 👤 投稿者の顔ぶれ（除外ユーザーは伏せる。本文は出さない）
    const authors = [
      ...new Set(
        messages
          .filter(
            (m) =>
              m.author &&
              !isMessageLogExcluded(policy, {
                channelId: first.channelId,
                userId: m.author.id,
              }),
          )
          .map((m) => userLabel(m.author)),
      ),
    ];
    await sender.send(first.guildId, "message_delete", [
      {
        name: "チャンネル",
        value: channelLabel(first.guildId, first.channelId, channelNameOf(first)),
        inline: true,
      },
      { name: "件数", value: `${messages.size}件`, inline: true },
      ...(attachmentCount
        ? [{ name: "添付ファイル", value: `${attachmentCount}件`, inline: true }]
        : []),
      ...(authors.length
        ? [
            {
              name: "投稿者",
              value:
                authors.slice(0, 10).join(", ") +
                (authors.length > 10 ? ` …ほか${authors.length - 10}人` : ""),
            },
          ]
        : []),
      {
        name: "メッセージID",
        value: messages
          .map((m) => `\`${m.id}\``)
          // 📨 メッセージ ID は先頭 10 件まで
          .slice(0, 10)
          .join(", "),
      },
    ]);
  });
}
