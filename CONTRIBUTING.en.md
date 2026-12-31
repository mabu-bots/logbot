# Contributing

[English](CONTRIBUTING.en.md) | [日本語](CONTRIBUTING.md)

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
  surface; update `docs/parity.en.md` when they intentionally change.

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

## Dependency updates

- Dependabot runs weekly (Monday 09:00 JST) for npm and GitHub Actions.
  Minor/patch updates are grouped into one pull request per ecosystem;
  major updates arrive as individual pull requests and need their own
  review of breaking changes.
- CI runs `npm run audit` (`npm audit --audit-level=high`) after
  `npm ci`; high or critical advisories fail the build. Reproduce
  locally with `npm ci && npm run audit`.
- To update: merge the Dependabot pull request only with CI green, or
  run `npm update <package>` (or edit the range) and commit the updated
  `package.json` together with `package-lock.json`. Never edit the
  lockfile by hand.
- To roll back: revert the update commit (both `package.json` and
  `package-lock.json`) and re-run `npm ci && npm run check`. If a
  release already shipped, pin the previous known-good version in
  `package.json`, regenerate the lockfile with `npm install`, and note
  the reason in the issue.
- If no fixed version exists yet, do not silence the audit as a whole
  (no lowering `--audit-level`, no `continue-on-error`, no blanket
  ignore). Record the advisory ID (GHSA/CVE), why it does not affect
  this project or how it is mitigated, and the date checked in the
  issue, then re-check weekly until a fix is available.

## Issues and pull requests

- Create one issue per small topic. Split large work into small topics,
  open an issue for each, and link the child issues from the parent issue,
  which keeps only the overall picture.
- As work progresses, add memo comments to the issue at each milestone:
  progress, decisions and their reasons, verification results, and
  remaining work. Before closing an issue, comment the outcome (commits,
  tests/CI, anything unverified) so the issue alone tells the story.
- Use the issue templates (bug report / feature request / task).
  Labels: type `bug` / `enhancement` / `task` / `documentation`,
  priority `priority: high` / `priority: low`,
  state `blocked` / `needs decision`.
- Keep pull requests small and scoped to one issue; link it with
  `Closes #<number>`. Write verification results in the pull request
  and merge only with CI green.
- Commit messages are in English
  [Conventional Commits](https://www.conventionalcommits.org/) format
  and commits are GPG-signed.
- Never write secrets or personal information in issues or pull
  requests; mask them first.
