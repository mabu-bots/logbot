# DESIGN — logbot再設計

[English](DESIGN.en.md) | [日本語](DESIGN.md)

## 概要

TypeScript製の本番Botをレイヤー構造へ再編し、コマンド、ログ種別、イベントガード、ボイスセッションのタイミング、日本語文字列、環境変数名、SQLiteのデータ形式を保持します。メッセージ本文の記録と特権intentは、安全な既定値を伴う明示的なオプトインになり、送信済みログの保持期間は強制できるようになりました。

## レイヤー

- `src/config/` — 環境変数の解析・検証（旧名を保持）、基盤となるログ種別カタログ、プライバシーポリシーの型。カタログをここに置くことで、依存関係を逆転させずに環境変数検証（`LOG_ENABLED_TYPES`）とストアが使えます。
- `src/platform/` — ロガー（`LOG_LEVEL`）、実行ログ、DBバックアップと整合性チェック、`LogConfigStore`（`node:sqlite` 経由のSQLite）。discord.jsは使いません。
- `src/domain/` — 純粋なロジック: ログ種別の表示、プライバシー判断、書記素を壊さない切り詰め、プレゼンス文、READYウォッチドッグの状態機械、ボイスセッション追跡（discord.jsの型ではなく構造的なスナップショット）。
- `src/discord/` — discord.jsをインポートする唯一のレイヤー: クライアント配線、コマンドハンドラー、イベントハンドラー、ログ送信、保持期間スイーパー、プレゼンスドライバー、ウォッチドッグ接続、同期・クリアツール。
- `src/index.ts` — コンポジションルートのみ。

`scripts/check-boundaries.mjs` が依存方向とdiscord.jsの封じ込めを強制し、`scripts/check-public.mjs` が、パリティフィクスチャの外にある秘密、snowflake風ID、プライベートIP、インフラ名、旧Botスイート名をスキャンします（`--history` を含む）。

## プライバシー設計

記録は3段階でオプトインです。ギルドごとの送信先チャンネル（既存）、`LOG_ENABLED_TYPES` の許可リスト、本文については `LOG_MESSAGE_CONTENT` です。除外チャンネル・ユーザーはメッセージログを完全に抑制します。保持期間（`LOG_RETENTION_DAYS`、既定30）は、送信したメッセージIDを `sent_log_messages` へ記録し、毎時スイープすることで強制されます。0は明示的に無効化します。特権intentは、対応する機能が有効な場合にだけ要求します。

## 判断

1. **既存DBは変換なしで開く。** スキーマとファイル名は同一で、`sent_log_messages` は追加のみです。
2. **暗黙のパリティより安全な既定値。** 本番の挙動は、`LOG_MESSAGE_CONTENT=true`、`ENABLE_GUILD_MEMBERS_INTENT=true`、任意で `LOG_RETENTION_DAYS=0` を設定することで再現します。READMEの移行節にこれらを列挙しています。
3. **Node >= 24を維持。** `node:sqlite` は実験的フラグなしではこれを必要とします。これは一般的な慣習より厳しい条件です。
4. **dotenvなし。** スクリプト・テンプレートでは `--env-file-if-exists=.env` を使い、systemdでは `EnvironmentFile=` を使います。
5. **フェイルファストな設定**と、監視対象プレフィックスへのタイプミス警告。`LOG_LEVEL` は実際にログをフィルタリングするようになりました。
