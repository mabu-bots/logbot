# コントリビューション

[English](CONTRIBUTING.md) | [日本語](CONTRIBUTING.ja.md)

## 開発の流れ

1. まず Issue を立てる: 目的、作業内容、完了条件。
2. `main` から `<type>/<issue番号>-<slug>` という名前でブランチを切る。
3. ローカルで実装とテストを行う:

   ```bash
   npm ci
   npm run check        # 型チェック、境界、公開スキャン、テスト
   npm run format:check
   ```

4. `Closes #<番号>` で Issue を紐付けた Pull Request を出す。
5. `main` を直線に保つため "Rebase and merge" でマージする。

## コミットメッセージ

英語の Conventional Commits（`feat:`、`fix:`、`docs:`、`test:`、
`chore:`、`refactor:`）、GPG 署名付き。

## 注意

- 秘密情報をコミットしないこと。設定は `.env`（`.env.example` 参照）に
  置き、`.env` は gitignore 済み。
- レイヤー境界を守ること: discord.js を import するのは `src/discord/`
  だけで、`src/domain/` は純粋に保つ。`npm run check:boundaries` が
  これを強制する。
- 日本語のユーザー向け文言、コマンド定義、プライバシー既定値はパリティ
  対象であり、意図的に変えたら `docs/parity.md` を更新すること。

## バージョン管理

- Semantic Versioningに従う。タグはGPG署名付きで、`vX.Y.Z`形式のみを使う。
- 変更は `CHANGELOG.md` の `## [Unreleased]` へ記録し、リリース時に
  その節を `## [X.Y.Z] - YYYY-MM-DD` へ改める。
- バージョン表記（パッケージ定義、README、表示箇所、テスト）は
  タグと同時に揃える。表記が古いままタグを打たない。
- Releaseはタグpushを起点に `.github/workflows/release.yml` が作成し、
  タグと版表記の一致とCHANGELOG該当節の存在を検証する。Release本文は
  該当節の転記とし、本番反映・実機確認の状態を明記する。

## 依存関係の更新

- Dependabot は npm と GitHub Actions を対象に週次（月曜 09:00 JST）で
  実行されます。minor/patch 更新は生態系ごとに 1 つの Pull Request へ
  まとめられ、major 更新は個別の Pull Request として届くため、破壊的
  変更を個別に確認してください。
- CI は `npm ci` の後に `npm run audit`
  （`npm audit --audit-level=high`）を実行し、high 以上の脆弱性で
  失敗します。手元では `npm ci && npm run audit` で再現できます。
- 更新手順: CI が緑の Dependabot Pull Request をマージするか、
  `npm update <パッケージ>`（またはバージョン範囲の編集）を行い、
  `package.json` と `package-lock.json` を一緒にコミットしてください。
  ロックファイルは手で編集しないでください。
- 戻し手順: 更新コミット（`package.json` と `package-lock.json` の
  両方）を revert し、`npm ci && npm run check` を再実行してください。
  既にリリース済みの場合は、動作確認済みの旧バージョンを
  `package.json` に固定し、`npm install` でロックファイルを再生成して、
  理由をイシューへ記録してください。
- 修正版がまだ無い場合は、監査全体を黙らせないでください
  （`--audit-level` の引き下げ、`continue-on-error`、一括無視は禁止）。
  脆弱性 ID（GHSA/CVE）、本プロジェクトへ影響しない理由または緩和策、
  確認日をイシューへ記録し、修正版が出るまで週次で再確認してください。

## イシューとプルリクエスト

- イシューは小さい話題ごとに一つ作成してください。大きな作業は
  小さい話題へ分けてイシューを切り、親イシューには子イシューへの
  リンクと全体像だけを残してください。
- 作業の節目ごとに、進捗・判断と理由・検証結果・残件をメモとして
  イシューへコメントでまとめて追加してください。イシューを閉じる前に
  結果（コミット、テスト・CI、未確認事項）をコメントし、イシューだけ
  読めば経緯が追える形にしてください。
- イシューテンプレート（バグ報告 / 機能要望 / 作業）を使ってください。
  ラベルは種類 `bug` / `enhancement` / `task` / `documentation`、
  優先度 `priority: high` / `priority: low`、
  状態 `blocked` / `needs decision` です。
- Pull Request は小さく、1イシューの範囲に絞り、`Closes #<番号>` で
  イシューと連携してください。検証結果を書き、CI が緑のときだけ
  マージしてください。
- コミットメッセージは英語の
  [Conventional Commits](https://www.conventionalcommits.org/) 形式で、
  コミットには GPG 署名を付けてください。
- 秘密情報や個人情報をイシュー・Pull Request に書かないでください。
  伏せてから貼ってください。
