# Parity checklist — logbot

[English](parity.en.md) | [日本語](parity.md)

Baseline: the production copy (TypeScript implementation, v1.0.0,
57 tests). Command definitions and the log-type catalog were
extracted mechanically from that copy into
`tests/fixtures/commands.json` and are compared exactly by
`tests/parity.test.ts`. All 57 existing tests were ported (imports
updated for the new layout; the events tests now opt into message
content explicitly, and the watching tests drive a PresenceCycle
object instead of a raw client) and pass, plus 13 new tests for
config, privacy, retention, and parity.

## Slash commands (4)

| Command | Shape | Verified by |
| --- | --- | --- |
| `/log` | set/disable/list, Manage Guild default + runtime re-check, bot-permission warning on set | fixture exact match + ported handler tests |
| `/watching` | set/show/reset, Manage Guild + guild-only, blank-text rejection | fixture exact match + ported handler tests |
| `/vc` | list (public), time, set (Manage Guild, `time` option first) | fixture exact match |
| `/ping` | none | fixture exact match |

Registration remains overwrite-sync only (`sync:commands` GET -> PUT
-> GET verify; `clear:commands` per-scope delete + verify). The bot
never syncs on startup.

## Log types (12) and event guards

Catalog (names, labels, emojis, colors) compared exactly against the
fixture. Event handlers keep their guard conditions: partial old
message/member skipped, bot authors skipped, identical-content edits
skipped, bulk delete capped at 10 message IDs, channel rename only,
voice join/leave/move vs voice_state split, BAN reason only from the
audit entry matching the banned user (ported tests cover the
regressions). Embed titles, field names/emojis, footer, guild author
line, truncation limits (4000/1024, grapheme-safe) are unchanged.

Privacy changes (intentional, safe defaults):
- Message bodies are recorded only with `LOG_MESSAGE_CONTENT=true`;
  otherwise edit/delete logs are metadata-only and the Message
  Content intent is not requested. With the intent off, edits whose
  content is unavailable remain suppressed by the existing
  identical-content guard.
- Server Members intent is opt-in
  (`ENABLE_GUILD_MEMBERS_INTENT=true`); without it, member
  join/leave/role logs do not fire.
- `LOG_ENABLED_TYPES` allowlist and
  `LOG_EXCLUDED_CHANNEL_IDS`/`LOG_EXCLUDED_USER_IDS` suppression.
- Sent log messages are deleted after `LOG_RETENTION_DAYS`
  (default 30; 0 = keep forever). Only messages sent and recorded by
  this implementation are swept (hourly + at ready).

## Voice sessions

Personal and channel session timing, SQLite persistence across
restarts, estimated flags, startup reconciliation (`seedGuild`/
`seedAll`, stale-session dropping, re-seed forgetting departed
members), manual time correction (`parseManualTime` all formats,
30-day/future rejection) — ported tests unchanged in assertions. The
tracker now takes structural snapshots instead of discord.js types.

## Data format

`logbot.db` opens unconverted: `log_channels`, `settings`,
`voice_sessions`, `voice_channel_sessions` schemas, WAL mode,
prepared-statement cache, nested transactions, idempotent close,
startup backup + generations + integrity checks are preserved
(ported store/backup tests). One additive table,
`sent_log_messages`, supports retention enforcement. `DATA_DIR`
still works (`LOGBOT_DATA_DIR` takes precedence).

## Automatic behavior

- Presence cycle: same texts, parity phase, 200 ms lead (ported
  tests). `/watching` stored text remains compatibility-only.
- READY watchdog: 120 s / 30 s, exit for process-manager restart
  (ported tests).
- Exec log: same `[exec]` format (ported tests).
- Graceful SIGINT/SIGTERM shutdown preserved (now also stops the
  watchdog, presence timer, and retention sweeper).

## Intentional differences

1. Layered structure (config/platform/domain/discord); `commands.ts`
   and `events.ts` split by command/event group; only `src/discord/`
   imports discord.js (boundary-checked).
2. Privacy safe defaults above (content/members opt-in, allowlist,
   exclusions, retention).
3. `LOG_LEVEL` is now actually honored (previously documented but
   unreferenced). Unknown watched env keys warn; invalid values fail
   fast.
4. `.env` loading via `--env-file-if-exists=.env` in npm scripts and
   the pm2 template (previously only the pm2 ecosystem file parsed
   `.env`; the bot and tools read `process.env` only). The ecosystem
   template moved to `deploy/`.
5. Engines remain Node >= 24 (required by `node:sqlite` without
   flags), stricter than the generic >= 22 convention.
