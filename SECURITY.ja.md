# セキュリティポリシー

[English](SECURITY.md) | [日本語](SECURITY.ja.md)

## サポート対象バージョン

セキュリティ更新の対象は最新リリースのみです。

## 脆弱性の報告

セキュリティ脆弱性については、**公開 Issue を立てないでください。**
GitHub の非公開脆弱性報告（リポジトリの Security タブにある
"Report a vulnerability" ボタン）を使い、公開される前にメンテナーが
確認できるようにしてください。脆弱性の説明と影響、可能であれば再現手順、
影響を受けるバージョンを含めてください。

## 秘密情報の取り扱い

- Bot トークンは `.env`（gitignore 済み）かプロセスマネージャの環境変数
  だけに置き、コミットしたりチャットや Issue に貼ったりしないでください。
- トークンが漏れた場合は、Discord Developer Portal ですぐにリセットして
  ください。
- メッセージ本文の記録と特権インテントは opt-in です
  （`LOG_MESSAGE_CONTENT=true`、`ENABLE_GUILD_MEMBERS_INTENT=true`）。
  必要でなければ無効のままにし、ログチャンネルは見てよい人だけに
  限定してください。
