# Contributing

[English](CONTRIBUTING.md) | [日本語](CONTRIBUTING.ja.md)

## Development workflow

1. Open an issue first: purpose, planned work, definition of done.
2. Create a branch from `main` named `<type>/<issue-number>-<slug>`.
3. Implement and test locally:

   ```bash
   npm ci
   npm run check        # typecheck, boundaries, public scan, tests
   npm run format:check
   ```

4. Open a pull request linking the issue with `Closes #<number>`.
5. Merge with "Rebase and merge" to keep `main` linear.

## Commit messages

English Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`,
`chore:`, `refactor:`), GPG-signed.

## Notes

- Never commit secrets. Configuration goes in `.env` (see
  `.env.example`); `.env` is git-ignored.
- Keep the layer boundaries: only `src/discord/` imports discord.js,
  `src/domain/` stays pure. `npm run check:boundaries` enforces this.
- User-facing Japanese strings, command definitions, and the privacy
  defaults are parity
  surface; update `docs/parity.md` when they intentionally change.

## Versioning

- Semantic Versioning. Tags are GPG-signed and named `vX.Y.Z` only.
- Record changes under `## [Unreleased]` in `CHANGELOG.md`; on release,
  rename that section to `## [X.Y.Z] - YYYY-MM-DD`.
- Keep every version mention (package definition, README, in-app display,
  tests) in sync with the tag. Never tag a version whose mentions are stale.
- Releases are created from the tag by `.github/workflows/release.yml`,
  which verifies that the tag matches the version definition and that the
  CHANGELOG section exists. Release notes come from that section and state
  whether the version is deployed / verified on real devices.
