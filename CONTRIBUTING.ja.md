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
