# DESIGN — logbot redesign

[English](DESIGN.en.md) | [日本語](DESIGN.md)

## Summary

Layered restructure of the TypeScript production bot, preserving
commands, log types, event guards, voice-session timing, Japanese
strings, environment variable names, and the SQLite data format.
Message-content recording and the privileged intents became explicit
opt-ins with safe defaults, and sent-log retention became enforceable.

## Layers

- `src/config/` — env parsing/validation (legacy names preserved),
  the foundational log-type catalog, and the privacy policy type.
  The catalog lives here so env validation (`LOG_ENABLED_TYPES`) and
  the store can use it without inverting dependencies.
- `src/platform/` — logger (`LOG_LEVEL`), exec log, DB backup and
  integrity checks, `LogConfigStore` (SQLite via `node:sqlite`).
  No discord.js.
- `src/domain/` — pure logic: log-type presentation, privacy
  decisions, grapheme-safe truncation, presence text, READY watchdog
  state machine, voice-session tracker (structural snapshots instead
  of discord.js types).
- `src/discord/` — the only layer importing discord.js: client
  wiring, command handlers, event handlers, log sender, retention
  sweeper, presence driver, watchdog attachment, sync/clear tools.
- `src/index.ts` — composition root only.

`scripts/check-boundaries.mjs` enforces the dependency direction and
discord.js confinement; `scripts/check-public.mjs` scans for secrets,
snowflake-like IDs, private IPs, infrastructure names, and the legacy
bot-suite name outside the parity fixture (including `--history`).

## Privacy design

Recording is opt-in at three levels: per-guild destination channels
(existing), the `LOG_ENABLED_TYPES` allowlist, and
`LOG_MESSAGE_CONTENT` for bodies. Excluded channels/users suppress
message logs entirely. Retention (`LOG_RETENTION_DAYS`, default 30)
is enforced by recording sent message IDs in `sent_log_messages` and
sweeping hourly; 0 disables it explicitly. Privileged intents are
requested only when the corresponding feature is enabled.

## Decisions

1. **Existing DB opens unconverted.** Schemas and file name are
   identical; `sent_log_messages` is additive.
2. **Safe defaults over silent parity.** Production behavior is
   reproduced by setting `LOG_MESSAGE_CONTENT=true`,
   `ENABLE_GUILD_MEMBERS_INTENT=true`, and optionally
   `LOG_RETENTION_DAYS=0`; the README migration section lists these.
3. **Node >= 24 stays.** `node:sqlite` needs it without experimental
   flags; this is stricter than the generic convention.
4. **No dotenv.** `--env-file-if-exists=.env` in scripts/templates;
   systemd uses `EnvironmentFile=`.
5. **Fail-fast config** with typo warnings for watched prefixes;
   `LOG_LEVEL` now actually filters logging.
