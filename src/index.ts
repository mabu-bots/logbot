// ------------------------------------------------------------
// Composition root: parse config, open the store, wire the Discord
// client, and own process-level error/shutdown handling. With no
// token the process exits before any network activity.
// ------------------------------------------------------------

import { ConfigError, parseConfig } from "./config/env.js";
import { createClient } from "./discord/app.js";
import { VoiceSessionTracker } from "./domain/voiceSessions.js";
import { createLogger } from "./platform/logger.js";
import { LogConfigStore } from "./platform/store.js";

let config;
try {
  config = parseConfig(process.env, { requireToken: true });
} catch (error) {
  console.error(error instanceof ConfigError ? error.message : error);
  process.exit(1);
}

const logger = createLogger(config.logLevel);
for (const warning of config.warnings) logger.warn(warning);

const store = new LogConfigStore(config.dataDir, {
  backupOnStart: config.backupOnStart,
  backupRetention: config.backupRetention,
  logger,
});
const tracker = new VoiceSessionTracker(store);
const { client, stop } = createClient({ config, store, tracker, logger });

process.on("unhandledRejection", (reason) => {
  logger.error("unhandled rejection", reason);
});

let shuttingDown = false;
function shutdown(signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`Received ${signal}, shutting down.`);
  stop();
  try {
    client.destroy();
  } finally {
    store.close();
  }
  process.exit(0);
}
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

client.login(config.token ?? "").catch((error: unknown) => {
  logger.error("❌ Discordへのログインに失敗しました:", error);
  stop();
  store.close();
  process.exit(1);
});
