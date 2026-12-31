# logbot

[日本語](README.md) | [English](README.en.md)

A Discord logging bot. Each log type can be routed to its own notification
channel, and voice-channel session time is measured as well. It is a
standalone bot and does not connect to other bots.

Note: the bot's user-facing messages are in Japanese.

| Item           | Detail                                                 |
| -------------- | ------------------------------------------------------ |
| Version        | 2.1.0                                                  |
| Implementation | TypeScript (Node.js 24+, discord.js 14, `node:sqlite`) |
| Data           | SQLite `logbot.db` (WAL)                               |

## Privacy defaults (important)

Message logging defaults to the safe side. **Only opt in explicitly if you
want message bodies recorded.**

- **Message bodies are not recorded by default**
  (`LOG_MESSAGE_CONTENT=false`). Edit/delete logs contain only metadata such
  as the user, channel, and message ID, and the body field reads
  "(content not recorded)". The privileged Message Content intent is not
  requested either. Only if you need bodies, set `LOG_MESSAGE_CONTENT=true`
  and also enable the Message Content Intent in the Developer Portal.
- **The privileged intent for member logs is also opt-in**
  (`ENABLE_GUILD_MEMBERS_INTENT=false` by default). To use join/leave/role
  change logs, set it to `true` and enable the Server Members Intent in the
  Portal as well.
- **You can narrow what is recorded**: `LOG_ENABLED_TYPES` (allowlist of log
  types that may be sent), `LOG_EXCLUDED_CHANNEL_IDS` /
  `LOG_EXCLUDED_USER_IDS` (channels/users whose edit/delete logs are always
  suppressed).
- **Retention**: log messages sent by the bot are automatically deleted
  after **30 days** by default (`LOG_RETENTION_DAYS`). `0` is an explicit
  opt-out meaning "keep forever". Note that retention only covers logs this
  implementation sent and recorded; past logs sent by the previous
  implementation have no record and are not auto-deleted.
- Log types without a configured destination are not sent (there is no
  global default channel). Only types explicitly set per guild with
  `/log set` are sent.
- Command execution logs (`[exec]`) record only the command name, ID, and
  success/failure; they never include user input.

Please also consider informing server members and restricting who can view
the log channels.

## Features

### Log types (25)

Notifications are embeds: the title carries a per-type emoji, the footer is
`🔍 ログボット`, and the header shows the server name.

| Emoji | Type             | Content                                                     |
| ----- | ---------------- | ----------------------------------------------------------- |
| ✏️    | `message_edit`   | Message edited, with attachment list (body/file names only when opted in; attachment-only changes are logged too)                    |
| 🗑️    | `message_delete` | Message deleted / bulk deleted, with attachment list or count (body/file names only when opted in)    |
| 👋    | `member_join`    | Member joined                                               |
| 🚪    | `member_leave`   | Member left                                                 |
| 🎭    | `role_update`    | Role change (added/removed diff only) / nickname / timeout change                               |
| ➕    | `channel_create` | Channel created                                             |
| 🔧    | `channel_update` | Channel updated (name/topic/settings/permission-overwrite diffs)                                    |
| ➖    | `channel_delete` | Channel deleted                                             |
| 🎙️    | `voice`          | Voice join/leave/move (with session duration)               |
| 🔇    | `voice_state`    | Voice mute/deafen/stream/video                              |
| 🔨    | `member_ban`     | Member banned (reason only from a matching audit log entry) |
| 🔓    | `member_unban`   | Member unbanned                                             |
| 🎭    | `guild_role_create` | Role created                                            |
| 🎭    | `guild_role_delete` | Role deleted                                            |
| 🎭    | `guild_role_update` | Role updated (name/color/hoist/mentionable/permission diffs only; reorder-only changes are skipped) |
| 🧵    | `thread_create`  | Thread created (new threads only)                       |
| 🧵    | `thread_delete`  | Thread deleted                                          |
| 🔗    | `invite_create`  | Invite created (code masked; creator, channel, expiry, max uses) |
| 🔗    | `invite_delete`  | Invite deleted (code masked)                            |
| 😀    | `emoji_create`   | Emoji created                                           |
| 😀    | `emoji_delete`   | Emoji deleted                                           |
| 🧵    | `thread_update`  | Thread renamed/archived/locked                          |
| 😀    | `emoji_update`   | Emoji renamed                                           |
| 🏷️    | `sticker_create` | Sticker created                                         |
| 🏷️    | `sticker_delete` | Sticker deleted                                         |

Channels are shown as plain names with URL links instead of mentions (so private channels stay identifiable to moderators), roles as plain names, and permission changes as Japanese permission-name diffs. Deleted attachments are re-attached for preservation when body recording is on (8 MB total). Setting a log destination that everyone can see shows a warning.

Voice logs (`voice`) and state changes (`voice_state`) are separate types,
so you can, for example, send joins/leaves to one channel and mute events
nowhere.

### Voice session time

- Measures both per-user and per-channel voice time. Join times are stored
  in SQLite, so they are not reset when the bot restarts. Moving channels
  keeps the timer running.
- People who were already in voice before the bot started are estimated
  (measured from bot startup) and marked as such. `/vc set` (admins only)
  manually corrects a join time (e.g. `2時間前`, `17:00`,
  `2026-11-14 17:00`; Japan time; future times and times more than 30 days
  ago are rejected).
- `/vc list` is a public message grouped by channel; `/vc time` is an
  ephemeral reply.

### Presence

Playing status alternating every minute between "uptime <elapsed>" and the
current time `HH:MM JST` (sent 200 ms before the minute boundary). The
stored `/watching` text (default `ログを見守り中`) is kept and shown for
compatibility, but the applied presence is always the cycle format.

## Commands

`/log` and `/watching` require the Manage Guild permission (checked both in
the command definition and at runtime). Replies are ephemeral embeds by
default (only `/vc list` is public).

| Command                                          | Permission | Description                                                                                                                        |
| ------------------------------------------------ | ---------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `/log set event:<type> channel:<#channel>`       | Admin      | Set the destination for that type (warns if the bot lacks permission)                                                              |
| `/log disable event:<type>`                      | Admin      | Stop notifications for that type                                                                                                   |
| `/log preset preset:<preset> channel:<#channel>` | Admin      | Set a bundle of types (messages / members / moderation / channels / server / voice / all) to one channel at once; other types are untouched |
| `/log list`                                      | Admin      | List destinations for all types                                                                                                    |
| `/watching set text:<text>`                      | Admin      | Save the watching text (bot-wide, persists across restarts)                                                                        |
| `/watching show`                                 | Admin      | Current presence display                                                                                                           |
| `/watching reset`                                | Admin      | Reset the stored text to the default                                                                                               |
| `/vc list`                                       | Everyone   | Everyone in voice and their elapsed time (public)                                                                                  |
| `/vc time user:<user>`                           | Everyone   | Elapsed voice time for the given user                                                                                              |
| `/vc set user:<user> time:<time>`                | Admin      | Manually set a join time                                                                                                           |
| `/vc set channel:<VC> time:<time>`               | Admin      | Manually set a channel session start time                                                                                          |
| `/ping`                                          | Everyone   | Liveness check                                                                                                                     |

Commands are not registered at bot startup. `npm run sync:commands`
overwrites and syncs the global commands (full PUT replacement plus
verification). Use `npm run clear:commands` to clean up old commands
(with `DISCORD_GUILD_ID(S)` set, guild commands are included too).

## Quick start

```bash
npm ci
cp .env.example .env   # set DISCORD_TOKEN / DISCORD_APPLICATION_ID
npm run build
npm run sync:commands  # first time and whenever commands change
npm start
```

Starting without a token exits with a configuration error without connecting
to the network at all. For development, use `npm run dev` (tsx).

```bash
npm run typecheck
npm test                # build + all tests
npm run check           # types, boundaries, public scan, tests
npm run format:check
```

## Required intents and permissions

- Default intents: `Guilds`, `GuildMessages`, `GuildVoiceStates`,
  `GuildModeration`
- Opt-in privileged intents: Server Members
  (`ENABLE_GUILD_MEMBERS_INTENT=true`, for join/leave/role logs) and
  Message Content (`LOG_MESSAGE_CONTENT=true`, for edit/delete bodies).
  Both also need to be enabled in the Portal.
- Bot permissions: View Channel, Send Messages, Embed Links. Retention
  auto-deletion deletes the bot's own messages, so no extra permission is
  needed. Ban reasons are shown when the bot has the View Audit Log
  permission (otherwise no reason is shown).

## Environment variables

| Variable                                 | Required | Default          | Description                                                        |
| ---------------------------------------- | -------- | ---------------- | ------------------------------------------------------------------ |
| `DISCORD_TOKEN`                          | Yes      | -                | Bot token                                                          |
| `DISCORD_APPLICATION_ID`                 | For sync | -                | Application ID (for sync/clear)                                    |
| `DATA_DIR`                               |          | `./data`         | SQLite directory (legacy name, kept for compatibility)             |
| `LOGBOT_DATA_DIR`                        |          | -                | New name for the data directory (takes precedence over `DATA_DIR`) |
| `LOG_LEVEL`                              |          | `info`           | `debug` / `info` / `warn` / `error` (actually applied)             |
| `WATCHING_TEXT`                          |          | `ログを見守り中` | Default watching text (stored value wins)                          |
| `LOG_MESSAGE_CONTENT`                    |          | `false`          | Opt-in to recording message bodies                                 |
| `ENABLE_GUILD_MEMBERS_INTENT`            |          | `false`          | Opt-in privileged intent for member logs                           |
| `LOG_ENABLED_TYPES`                      |          | (all types)      | Allowlist of log types that may be sent                            |
| `LOG_EXCLUDED_CHANNEL_IDS`               |          | -                | Channel IDs whose edit/delete logs are suppressed                  |
| `LOG_EXCLUDED_USER_IDS`                  |          | -                | User IDs whose edit/delete logs are suppressed                     |
| `LOG_RETENTION_DAYS`                     |          | `30`             | Days to keep sent logs (0 = forever)                               |
| `DB_BACKUP_ON_START`                     |          | `true`           | Back up on startup                                                 |
| `DB_BACKUP_RETENTION`                    |          | `10`             | Backup generations to keep                                         |
| `DISCORD_GUILD_ID` / `DISCORD_GUILD_IDS` |          | -                | Target guilds for `clear:commands`                                 |

Unknown `LOG_*` / `LOGBOT_*` etc. variables produce a warning log as
suspected typos. Invalid values cause a startup error. `.env` is loaded with
Node's built-in `--env-file-if-exists=.env` (`npm start` / sync / clear / the
pm2 template); under systemd, use `EnvironmentFile=`.

## Data

- `<data dir>/logbot.db` (SQLite, WAL, `node:sqlite`). Tables:
  `log_channels` / `settings` / `voice_sessions` /
  `voice_channel_sessions`, plus `sent_log_messages` for retention.
- On startup, the previous DB is backed up (`backups/<UTC time>/`, with
  generation management) and integrity-checked. Startup is refused if the
  DB is corrupt.

## Migrating from the previous implementation

1. Stop the old process.
2. The data opens without conversion. Just point `DATA_DIR` (default
   `./data`) at the same location as before. The `sent_log_messages` table
   is added at startup.
3. **Mind the privacy default changes**: to keep the old behavior (body
   recording plus member logs), set the following.
   - `LOG_MESSAGE_CONTENT=true`
   - `ENABLE_GUILD_MEMBERS_INTENT=true`
   - To disable retention, `LOG_RETENTION_DAYS=0` (default is 30 days, and
     auto-deletion starts with logs sent by this implementation)
4. `npm ci && npm run build && npm run sync:commands && npm start`.
   Command definitions are identical to the previous implementation.
5. `LOG_LEVEL` was unused by the previous implementation but actually takes
   effect now. Check the value left in your old `.env`.

## Directory layout

```
src/
  index.ts            composition root
  config/             environment parsing/validation, log type catalog, privacy policy types
  platform/           logger, execLog, backup, store (SQLite)
  domain/             pure logic: logTypes display, privacy decisions, text, presence, watchdog, voiceSessions
  discord/            the only layer using discord.js: app, sendLog, retention, presence, watchdog,
                      commands/ (log/watching/vc/ping/reply), events/ (messages/members/channels/voice/bans), tools/
tests/                node:test (ported tests + config/privacy/retention/parity)
scripts/              check-boundaries.mjs / check-public.mjs
deploy/               pm2 / systemd templates
docs/parity.md        parity checklist against the previous implementation
```

Layer dependency direction is enforced by `scripts/check-boundaries.mjs`.

## Deployment

- pm2: `deploy/ecosystem.config.cjs`
- systemd: `deploy/logbot.service` (edit paths for your environment)

Node.js 24 or later is required (for `node:sqlite`).

## Related documents

- Design: [DESIGN.en.md](DESIGN.en.md)
- Changelog: [CHANGELOG.md](CHANGELOG.md)
- Parity notes: [docs/parity.md](docs/parity.en.md)
- Contributing: [CONTRIBUTING.en.md](CONTRIBUTING.en.md)
- Security: [SECURITY.en.md](SECURITY.en.md)

## License

MIT ([LICENSE](LICENSE)). `"private": true` in `package.json` is there to
prevent accidental publishing to npm.
