# Changelog

## v2.0.0 - 2026-12-12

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
