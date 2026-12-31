# Changelog

## [Unreleased]

- ドキュメントを日本語正本へ統一した: `CONTRIBUTING.md`・`SECURITY.md`・`DESIGN.md`・`docs/parity.md` は日本語版を正本ファイル名、英語版を `.en.md` とし、言語切替・参照リンクを更新した（旧 `.ja.md` は廃止）。英語のみだった `DESIGN.md`・`docs/parity.md` は日本語訳を新規作成した

- READMEを日本語正本へ統一した: 日本語版を `README.md`、英語版を `README.en.md` とし、言語切替リンクを更新した（旧 `README.ja.md` は廃止）

- ログのユーザー表示を確認: 全報種でユーザー名を平文併記（`名前 (<@ID>)`）しており、メンションが解決されなくても誰か分かる形であることをテストで担保した。名前が取れない場合は「不明」と表示する

- ログ表示のリンク範囲を修正: 添付一覧でファイル名だけをリンクにし、サイズ等の補足はリンク外の平文にした（補足までリンクに見える表示の解消）。全25報種（編集・削除・一括削除・入退室・ロール変更・スレッド・VC・チャンネル／ロール・招待・絵文字・スタンプ・BAN等）を確認し、いずれもユーザー／チャンネル／本文・対象を別々の欄で表示していることを確認したうえで、リンク埋め込みの自動展開だけ（本文・添付とも不変）では編集ログを出さない既存判定を維持

- ログ見直し（2026-12-27）: チャンネル表示をメンションから平文名＋URLリンクへ（非公開チャンネルでも名前が分かる）、ロールは平文名、権限変更は日本語の権限名で追加・削除の差分表示、説明文と欄の重複除去、メンション通知の全面抑制。チャンネル更新は名前だけでなくトピック・年齢制限・低速モード・カテゴリー・権限上書き（非公開化／公開化を含む）の差分を記録。種別を4種追加（全25種別）: スレッド更新・絵文字更新・スタンプ作成・削除。メンバー更新にタイムアウト変更を追加し、Botの参加・退出も記録。削除メッセージの添付と編集で取り除かれた添付は本文記録が有効なとき再添付して保全（合計8MBまで）、編集ログにメッセージへのリンク、一括削除に投稿者の顔ぶれを追加。通知先に全員が見られるチャンネルを指定すると警告するようにした。バージョンを 2.3.0 へ

- ログ種別を9種追加（全21種別）: ロール作成・削除・更新（名前・色・表示・メンション可否・権限の差分のみ、並び順だけの変更は出さない）、スレッド作成（新規のみ）・削除、招待リンク作成・削除（コードはマスク表示）、絵文字作成・削除。通知先未設定の種別は従来どおり送信されず、絵文字・招待用に非特権インテント（Guild Expressions / Guild Invites）を追加した（Portal有効化・追加権限は不要）。プリセットに「サーバー」を追加し、チャンネル束へスレッドを含めた。類似プロジェクト LoggerBot のログ種別一覧との差分整理（#5）で優先順位を決めて実装し、スレッド更新・絵文字更新・ピン留め・サーバー設定変更は理由付きで見送り
- バージョンを 2.2.0 へ

- メッセージ編集・削除ログへ添付ファイル一覧（ファイル名・サイズ・リンク、最大10件）を追加し、一括削除では添付の合計件数を示すようにした。本文記録が無効（`LOG_MESSAGE_CONTENT=false`）なときはファイル名・URLを出さず件数だけにする。本文が変わらず添付だけが変わった編集も記録する。ロール変更ログは従来どおり追加・削除の差分だけを表示し、差分判定のテストを追加した

- 依存関係の安定化機構を整備: CIへ脆弱性監査ジョブ（`npm ci` 後の `npm run audit`、high以上で失敗）を追加し、Dependabotを週次（月曜09:00 JST）でnpm・GitHub Actionsともminor/patchグループ化・major個別PRにそろえ、CONTRIBUTING英日へ更新・戻し手順と修正版なし脆弱性の記録・週次再確認手順を追記した
- `/log preset` を追加: ログ種別の束（メッセージ・メンバー・モデレーション・チャンネル・VC・全部）をまとめて1チャンネルに設定できる（対象外の種別の設定はそのまま、Bot権限不足時の警告も維持）。類似プロジェクト Logger のプリセット一括設定の考え方を参考（出典: https://loggerbot.net/docs/all-logs ）
- バージョンを 2.1.0 へ
- CIの公開可否検査に合わせて、出典URLをアプリIDを含む形から公式サイトへ差し替えた

- イシューフォーム・PRテンプレートの表記を英日併記の統一形へそろえた。あわせて空イシューを無効化した（リポジトリ固有項目は保持）

- イシュー・プルリクエスト運用を全リポジトリ共通の形へ統一した（小さい話題ごとにイシューを一つ作成し、節目ごとにメモコメントを残す。イシューテンプレート3種、PRテンプレート、ラベル体系、CONTRIBUTINGの明記）。

- バージョン管理を全リポジトリ共通の形へ統一した（SemVer、GPG署名タグ `vX.Y.Z`、CHANGELOGの `[Unreleased]` 運用、タグ起点のReleaseワークフローでのタグ・版表記一致検証）。

- ドキュメントを英日二本立てにした: `README.md`（英語）/ `README.ja.md`（日本語）、`CONTRIBUTING.ja.md`、`SECURITY.ja.md` を追加し、各冒頭に言語切替リンクを付けた。あわせて CONTRIBUTING の署名表記（SSH→GPG）と README の `private: true` の説明を実態へ是正した

- CI を Node.js 24 / 26（Ubuntu）と Node.js 24（Windows）のマトリクスにし、対応範囲の下限・上限と Windows でも検証するようにした
- CI で境界チェックと公開前スキャン（秘密値漏れ検査）を実行するようにした。公開前スキャンは検出値をログへ再掲せず、拡張子のないテキストファイルも対象に含め、対象0件は失敗として扱う
- テスト実行を再帰収集のランナーに変え、サブディレクトリのテスト取りこぼし・シェルの glob 依存・古い `dist` の残留をなくし、テスト0件は失敗として扱うようにした
- `engines` を文書どおりの実態に合わせて `>=24 <27` に是正した（README / DESIGN は Node.js 24 以上必須と明記していたが、`package.json` は 22 以上と宣言していた）
- テストのパス期待値の Windows 非互換（POSIX パス直書き）を除いた

## v2.0.0 - 2026-12-12

- 本番反映: 済み（本番で稼働中。このRelease作成自体は本番変更ではない）
- 実機確認: 本番稼働で確認済み（このタグ付けに伴う新規の実機確認は未実施）

- 本番反映: 済み（本番で稼働中。このRelease作成自体は本番変更ではない）
- 実機確認: 本番稼働で確認済み（このタグ付けに伴う新規の実機確認は未実施）

First release of the redesigned implementation. Commands, user-facing
strings, and data formats preserve parity with the previous release,
while the internal structure and safe defaults were rebuilt.

### Changed

- Layered restructure (config/platform/domain/discord); commands,
  log types, event guards, voice timing, strings, env names, and the
  `logbot.db` format are preserved.
- **Privacy safe defaults:** message bodies are recorded only with
  `LOG_MESSAGE_CONTENT=true`; the Server Members intent requires
  `ENABLE_GUILD_MEMBERS_INTENT=true`; sent log messages are deleted
  after `LOG_RETENTION_DAYS` (default 30, 0 = keep forever).
- `LOG_LEVEL` is now actually honored. Invalid config values fail
  fast; unknown watched env keys warn.
- `.env` is loaded via `--env-file-if-exists=.env` in npm scripts and
  the pm2 template (moved to `deploy/`).

### Added

- `LOG_ENABLED_TYPES` allowlist and
  `LOG_EXCLUDED_CHANNEL_IDS` / `LOG_EXCLUDED_USER_IDS` suppression
  for message logs.
- Retention enforcement (`sent_log_messages` table + hourly sweep).
- Config/privacy/retention/parity tests on top of the ported suite;
  import-boundary and public-readiness checks; CI and Dependabot;
  pm2/systemd deploy templates; `docs/parity.md`.

## v1.0.0 (previous implementation)

- 12 log types with per-type destination channels, VC personal and
  channel call timing with manual correction, `/log` `/watching`
  `/vc` `/ping`, presence cycle, READY watchdog, overwrite command
  sync, SQLite store with startup backup and integrity checks.
