# logbot

[English](README.md) | [日本語](README.ja.md)

Discord ログ専用ボット。ログ種別ごとに通知先チャンネルを個別に設定でき、VC通話時間の計測も行います。単体構成で、他の Bot とは接続しません。

| 項目       | 内容                                                    |
| ---------- | ------------------------------------------------------- |
| バージョン | 2.1.0                                                   |
| 実装       | TypeScript（Node.js 24+, discord.js 14, `node:sqlite`） |
| データ     | SQLite `logbot.db`（WAL）                               |

## プライバシー既定値（重要）

メッセージ記録系は、既定では安全側に倒してあります。**本文を記録したい場合だけ明示的に opt-in してください。**

- **メッセージ本文は既定で記録しません**（`LOG_MESSAGE_CONTENT=false`）。編集・削除ログにはユーザー・チャンネル・メッセージID等のメタデータだけが載り、本文欄は「(内容は記録されていません)」になります。特権インテント Message Content も要求しません。本文が必要な場合のみ `LOG_MESSAGE_CONTENT=true` を設定し、Developer Portal でも Message Content Intent を有効化してください。
- **メンバー系ログの特権インテントも opt-in** です（`ENABLE_GUILD_MEMBERS_INTENT=false` 既定）。参加・退出・ロール変更ログを使う場合は `true` にし、Portal でも Server Members Intent を有効化してください。
- 絵文字・招待リンクのログには非特権インテント（Guild Expressions / Guild Invites）を使います。Developer Portal での有効化や追加の Bot 権限は不要で、通知先を設定した種別だけが送信されます。
- **記録対象を絞れます**: `LOG_ENABLED_TYPES`（送信を許可するログ種別の allowlist）、`LOG_EXCLUDED_CHANNEL_IDS` / `LOG_EXCLUDED_USER_IDS`（編集・削除ログを常に出さないチャンネル・ユーザー）。
- **保持期間**: 送信したログメッセージは既定 **30日** で Bot が自動削除します（`LOG_RETENTION_DAYS`）。`0` は「無期限保持」の明示 opt-out です。なお、保持期間の対象は新実装が送信して記録したログだけです。旧実装が送った過去ログは記録が無いため自動削除されません。
- 通知先が未設定のログ種別は送信されません（全体のデフォルトチャンネルはありません）。種別ごとに `/log set` で明示設定したものだけが送られます。
- コマンド実行ログ（`[exec]`）にはコマンド名・ID・成否だけを記録し、ユーザー入力は含みません。

サーバー参加者への告知や、ログチャンネルの閲覧権限の絞り込みも併せて検討してください。

## 機能

### ログ種別（25種）

Embed で通知します。タイトルに種別絵文字、フッターは `🔍 ログボット`、ヘッダーにサーバー名が入ります。

| 絵文字 | 種別             | 内容                                                    |
| ------ | ---------------- | ------------------------------------------------------- |
| ✏️     | `message_edit`   | メッセージ編集＋添付一覧（本文・ファイル名は opt-in 時のみ、添付だけの変更も記録）                  |
| 🗑️     | `message_delete` | メッセージ削除・一括削除＋添付一覧／件数（本文・ファイル名は opt-in 時のみ）        |
| 👋     | `member_join`    | メンバー参加                                            |
| 🚪     | `member_leave`   | メンバー退出                                            |
| 🎭     | `role_update`    | ロール変更（追加・削除の差分のみ）・ニックネーム・タイムアウト変更 |
| ➕     | `channel_create` | チャンネル作成                                          |
| 🔧     | `channel_update` | チャンネル更新（名前・トピック・設定・権限上書きの差分） |
| ➖     | `channel_delete` | チャンネル削除                                          |
| 🎙️     | `voice`          | VC参加・退出・移動（通話時間付き）                      |
| 🔇     | `voice_state`    | VCミュート・デフ・配信・ビデオ                          |
| 🔨     | `member_ban`     | メンバーBAN（理由は監査ログの対象一致エントリからのみ） |
| 🔓     | `member_unban`   | メンバーBAN解除                                         |
| 🎭     | `guild_role_create` | ロール作成                                           |
| 🎭     | `guild_role_delete` | ロール削除                                           |
| 🎭     | `guild_role_update` | ロール更新（名前・色・表示・メンション可否・権限の差分のみ。並び順だけの変更は出ません） |
| 🧵     | `thread_create`  | スレッド作成（新規作成のみ）                            |
| 🧵     | `thread_delete`  | スレッド削除                                            |
| 🔗     | `invite_create`  | 招待リンク作成（コードはマスク表示、作成者・招待先・期限・上限つき） |
| 🔗     | `invite_delete`  | 招待リンク削除（コードはマスク表示）                    |
| 😀     | `emoji_create`   | 絵文字作成                                              |
| 😀     | `emoji_delete`   | 絵文字削除                                              |
| 🧵     | `thread_update`  | スレッド更新（名前・アーカイブ・ロック） |
| 😀     | `emoji_update`   | 絵文字更新（名前変更） |
| 🏷️     | `sticker_create` | スタンプ作成 |
| 🏷️     | `sticker_delete` | スタンプ削除 |

チャンネルはメンションではなく平文名＋URLリンクで表示します（ログ閲覧者が見られない非公開チャンネルでも名前が分かります）。ロールも平文名、権限の変更は日本語の権限名で差分表示します。削除された添付は本文記録が有効なとき再添付して保全します（合計8MBまで）。通知先に全員が見られるチャンネルを指定すると警告します。

VCログ（`voice`）と状態変化（`voice_state`）は別種別なので、参加・退出だけ別チャンネル、ミュートは通知なし、といった分け方ができます。

### VC通話時間

- 個人・チャンネル両方の通話時間を計測します。参加時刻は SQLite に保存されるため Bot 再起動でもリセットされません。移動してもタイマーは継続します。
- Bot 起動前から通話していた人は推定（Bot 起動時から計測）になり、注記が付きます。`/vc set`（管理者のみ）で参加時刻を手動補正できます（`2時間前` / `17:00` / `2026-11-14 17:00` 等、日本時間、未来・30日より前は不可）。
- `/vc list` は公開メッセージでチャンネルごとに表示、`/vc time` は限定表示です。

### プレゼンス

Playing で1分周期に「起動して <経過時間>」と「現在時刻 HH:MM JST」を交互表示します（分境界の200ms前に先行送信）。`/watching` の保存文言（既定 `ログを見守り中`）は互換のため保存・表示対象ですが、実際に適用されるプレゼンスは常にサイクル形式です。

## コマンド

`/log` と `/watching` はサーバー管理（Manage Guild）権限が必要です（定義側の既定に加え実行時にも確認）。返信は基本的に実行者にだけ見える埋め込みです（`/vc list` のみ公開）。

| コマンド                                                | 権限 | 内容                                                                                                                  |
| ------------------------------------------------------- | ---- | --------------------------------------------------------------------------------------------------------------------- |
| `/log set event:<種別> channel:<#チャンネル>`           | 管理 | その種別の通知先を設定（Bot権限不足時は警告）                                                                         |
| `/log disable event:<種別>`                             | 管理 | その種別の通知を止める                                                                                                |
| `/log preset preset:<プリセット> channel:<#チャンネル>` | 管理 | 種別の束（メッセージ・メンバー・モデレーション・チャンネル・サーバー・VC・全部）をまとめて1チャンネルに設定（対象外はそのまま） |
| `/log list`                                             | 管理 | 全種別の通知先を一覧表示                                                                                              |
| `/watching set text:<文言>`                             | 管理 | 視聴中文言を保存（Bot全体、再起動後も維持）                                                                           |
| `/watching show`                                        | 管理 | 現在のプレゼンス表示                                                                                                  |
| `/watching reset`                                       | 管理 | 保存文言を既定に戻す                                                                                                  |
| `/vc list`                                              | 全員 | 通話中の全員と経過時間（公開）                                                                                        |
| `/vc time user:<ユーザー>`                              | 全員 | 指定した人の通話経過時間                                                                                              |
| `/vc set user:<ユーザー> time:<時刻>`                   | 管理 | 参加時刻を手動設定                                                                                                    |
| `/vc set channel:<VC> time:<時刻>`                      | 管理 | チャンネル通話開始時刻を手動設定                                                                                      |
| `/ping`                                                 | 全員 | 応答確認                                                                                                              |

コマンド登録は Bot 起動時には行いません。`npm run sync:commands` がグローバルコマンドを上書き同期（PUT全置換＋検証）します。古いコマンドの掃除には `npm run clear:commands`（`DISCORD_GUILD_ID(S)` 指定でギルドコマンドも対象）を使います。

## クイックスタート

```bash
npm ci
cp .env.example .env   # DISCORD_TOKEN / DISCORD_APPLICATION_ID を設定
npm run build
npm run sync:commands  # 初回・コマンド変更時
npm start
```

トークン未設定のまま起動すると、ネットワークへ一切接続せず設定エラーで終了します。開発時は `npm run dev`（tsx）。

```bash
npm run typecheck
npm test                # ビルド＋全テスト
npm run check           # 型・境界・公開スキャン・テスト
npm run format:check
```

## 必要なインテント・権限

- 既定のインテント: `Guilds`, `GuildMessages`, `GuildVoiceStates`, `GuildModeration`
- opt-in 特権インテント: Server Members（`ENABLE_GUILD_MEMBERS_INTENT=true`、参加・退出・ロールログ用）、Message Content（`LOG_MESSAGE_CONTENT=true`、編集・削除の本文用）。Portal 側の有効化も必要です。
- Bot 権限: チャンネルを見る、メッセージを送信する、埋め込みリンク。保持期間の自動削除は Bot 自身のメッセージ削除なので追加権限は不要です。BAN理由の取得には監査ログ閲覧権限があると表示されます（無ければ理由なし）。

## 環境変数

| 変数                                     | 必須    | 既定値           | 説明                                                      |
| ---------------------------------------- | ------- | ---------------- | --------------------------------------------------------- |
| `DISCORD_TOKEN`                          | ○       | -                | Bot のトークン                                            |
| `DISCORD_APPLICATION_ID`                 | 同期時○ | -                | アプリケーション ID（sync/clear 用）                      |
| `DATA_DIR`                               |         | `./data`         | SQLite 保存先（旧名、互換維持）                           |
| `LOGBOT_DATA_DIR`                        |         | -                | 保存先の新名（`DATA_DIR` より優先）                       |
| `LOG_LEVEL`                              |         | `info`           | `debug` / `info` / `warn` / `error`（実際に反映されます） |
| `WATCHING_TEXT`                          |         | `ログを見守り中` | 視聴中文言の既定（保存値が優先）                          |
| `LOG_MESSAGE_CONTENT`                    |         | `false`          | メッセージ本文の記録 opt-in                               |
| `ENABLE_GUILD_MEMBERS_INTENT`            |         | `false`          | メンバー系ログ用特権インテント opt-in                     |
| `LOG_ENABLED_TYPES`                      |         | （全種別可）     | 送信許可するログ種別の allowlist                          |
| `LOG_EXCLUDED_CHANNEL_IDS`               |         | -                | 編集・削除ログを出さないチャンネルID                      |
| `LOG_EXCLUDED_USER_IDS`                  |         | -                | 編集・削除ログを出さないユーザーID                        |
| `LOG_RETENTION_DAYS`                     |         | `30`             | 送信済みログの保持日数（0=無期限）                        |
| `DB_BACKUP_ON_START`                     |         | `true`           | 起動時バックアップ                                        |
| `DB_BACKUP_RETENTION`                    |         | `10`             | バックアップ保持世代数                                    |
| `DISCORD_GUILD_ID` / `DISCORD_GUILD_IDS` |         | -                | `clear:commands` の対象ギルド                             |

未知の `LOG_*` / `LOGBOT_*` 等はタイプミスの疑いとして警告ログを出します。不正な値は起動時にエラーになります。`.env` は Node 標準の `--env-file-if-exists=.env` で読み込みます（`npm start` / sync / clear / pm2 テンプレート）。systemd では `EnvironmentFile=` を使います。

## データ

- `<データ保存先>/logbot.db`（SQLite、WAL、`node:sqlite`）。テーブル: `log_channels` / `settings` / `voice_sessions` / `voice_channel_sessions`、加えて保持期間用の `sent_log_messages`（追加テーブル）。
- 起動時に前回 DB のバックアップ（`backups/<UTC時刻>/`、世代管理）と整合性チェックを行います。破損時は起動を拒否します。

## 旧実装からの移行

1. 旧プロセスを停止する。
2. データは無変換で開けます。`DATA_DIR`（既定 `./data`）を旧と同じ場所に向けるだけです。`sent_log_messages` テーブルが起動時に追加されます。
3. **プライバシー既定値の変更に注意**: 旧挙動（本文記録＋メンバー系ログ）を維持するには次を設定してください。
   - `LOG_MESSAGE_CONTENT=true`
   - `ENABLE_GUILD_MEMBERS_INTENT=true`
   - 保持期間を無効化したい場合は `LOG_RETENTION_DAYS=0`（既定30日で、新実装が送ったログから自動削除が始まります）
4. `npm ci && npm run build && npm run sync:commands && npm start`。コマンド定義は旧と同一です。
5. `LOG_LEVEL` は旧実装では未参照でしたが、新実装では実際に効きます。旧 `.env` に残っている値を確認してください。

## ディレクトリ構成

```
src/
  index.ts            composition root
  config/             環境変数解析・検証、ログ種別カタログ、プライバシーポリシー型
  platform/           logger、execLog、backup、store（SQLite）
  domain/             純ロジック: logTypes表示、privacy判定、text、presence、watchdog、voiceSessions
  discord/            discord.js を使う唯一の層: app、sendLog、retention、presence、watchdog、
                      commands/（log/watching/vc/ping/reply）、events/（messages/members/channels/voice/bans）、tools/
tests/                node:test（旧テスト移植＋設定/プライバシー/保持期間/パリティ）
scripts/              check-boundaries.mjs / check-public.mjs
deploy/               pm2 / systemd テンプレート
docs/parity.md        旧実装とのパリティ確認表
```

層の依存方向は `scripts/check-boundaries.mjs` で強制されます。

## デプロイ

- pm2: `deploy/ecosystem.config.cjs`
- systemd: `deploy/logbot.service`（パスは環境に合わせて編集）

Node.js 24 以上が必要です（`node:sqlite` を使うため）。

## 関連ドキュメント

- 設計: [DESIGN.md](DESIGN.md)
- 変更履歴: [CHANGELOG.md](CHANGELOG.md)
- パリティ確認: [docs/parity.md](docs/parity.md)
- 貢献: [CONTRIBUTING.ja.md](CONTRIBUTING.ja.md)
- セキュリティ: [SECURITY.ja.md](SECURITY.ja.md)

## ライセンス

MIT（[LICENSE](LICENSE)）。`package.json` の `"private": true` は npm への誤公開防止のための設定です。
