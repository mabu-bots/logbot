import type { Client } from "discord.js";
import type { Logger } from "../platform/logger.js";
import type { LogConfigStore } from "../platform/store.js";

const DAY_MS = 24 * 60 * 60 * 1000;
export const RETENTION_SWEEP_INTERVAL_MS = 60 * 60 * 1000;

// ------------------------------------------------------------
// Delete sent log messages older than the retention period and drop
// their records. Messages that are already gone (or whose channel no
// longer exists) just lose their record. Returns how many records
// were processed. A retention of 0 days means keep forever: no-op.
// ------------------------------------------------------------
export async function sweepExpiredLogs(
  client: Client,
  store: LogConfigStore,
  retentionDays: number,
  logger: Logger,
  now: number = Date.now(),
): Promise<number> {
  if (retentionDays <= 0) return 0;
  const expired = store.listExpiredSentLogMessages(now - retentionDays * DAY_MS);
  for (const row of expired) {
    try {
      const channel =
        client.channels.cache.get(row.channel_id) ??
        (await client.channels.fetch(row.channel_id).catch(() => null));
      if (channel?.isTextBased()) {
        const message = await channel.messages.fetch(row.message_id).catch(() => null);
        if (message) await message.delete().catch(() => null);
      }
    } catch (error) {
      logger.warn(`[logbot] retention sweep failed for message ${row.message_id}:`, error);
    } finally {
      store.deleteSentLogMessage(row.id);
    }
  }
  if (expired.length > 0) {
    logger.info(
      `[logbot] retention sweep removed ${expired.length} expired log message(s) (retention ${retentionDays} days).`,
    );
  }
  return expired.length;
}

// -----------------------------------------------------------
// Run the sweep now and then hourly. Returns a stop function.
// -----------------------------------------------------------
export function startRetentionSweeper(
  client: Client,
  store: LogConfigStore,
  retentionDays: number,
  logger: Logger,
): () => void {
  if (retentionDays <= 0) return () => {};
  const run = () => {
    void sweepExpiredLogs(client, store, retentionDays, logger).catch((error: unknown) => {
      logger.warn("[logbot] retention sweep failed:", error);
    });
  };
  run();
  const timer = setInterval(run, RETENTION_SWEEP_INTERVAL_MS);
  timer.unref?.();
  return () => clearInterval(timer);
}
