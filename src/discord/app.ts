import {
  Client,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  MessageFlags,
  Partials,
} from "discord.js";
import type { LogbotConfig } from "../config/env.js";
import type { VoiceSessionTracker } from "../domain/voiceSessions.js";
import { logExec } from "../platform/execLog.js";
import type { Logger } from "../platform/logger.js";
import type { LogConfigStore } from "../platform/store.js";
import { handleLogCommand, logCommand } from "./commands/log.js";
import { handlePing, pingCommand } from "./commands/ping.js";
import { handleVcCommand, vcCommand } from "./commands/vc.js";
import { handleWatchingCommand, watchingCommand } from "./commands/watching.js";
import { registerEvents } from "./events/register.js";
import { PresenceCycle } from "./presence.js";
import { startRetentionSweeper } from "./retention.js";
import { LogSender } from "./sendLog.js";
import { attachReadyWatchdog } from "./watchdog.js";

export const commandBuilders = [logCommand, watchingCommand, vcCommand, pingCommand];

export interface AppDeps {
  config: LogbotConfig;
  store: LogConfigStore;
  tracker: VoiceSessionTracker;
  logger: Logger;
}

export function createClient(deps: AppDeps): {
  client: Client;
  stop: () => void;
} {
  const { config, store, tracker, logger } = deps;
  const intents = [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildModeration,
  ];
  if (config.enableGuildMembersIntent) {
    // -------------------------------------------------------
    // Privileged intent, opt-in: member join/leave/role logs.
    // -------------------------------------------------------
    intents.push(GatewayIntentBits.GuildMembers);
  }
  if (config.privacy.includeMessageContent) {
    // ------------------------------------------------------
    // Privileged intent, opt-in: message edit/delete bodies.
    // ------------------------------------------------------
    intents.push(GatewayIntentBits.MessageContent);
  }
  const client = new Client({
    intents,
    partials: [Partials.Message, Partials.Channel, Partials.GuildMember, Partials.User],
  });

  const stopWatchdog = attachReadyWatchdog(client, logger);
  const presence = new PresenceCycle(client, logger);
  const sender = new LogSender(client, store, config.privacy, logger);
  let stopRetention: () => void = () => {};

  client.on("error", (error) => {
    logger.error("client error", error);
  });

  client.once(Events.ClientReady, () => {
    logger.info(`Logged in as ${client.user?.tag}`);
    presence.start();
    // ------------------------------------------------------------
    // Reconcile voice sessions: people already in VC get estimated
    // timers from now; stale sessions from while the bot was down
    // are dropped.
    // ------------------------------------------------------------
    tracker.seedAll(client);
    stopRetention = startRetentionSweeper(client, store, config.privacy.retentionDays, logger);
    // ------------------------------------------------------------
    // Commands are NOT synced here; `npm run sync:commands` owns
    // registration so deleted commands cannot resurrect on restart.
    // ------------------------------------------------------------
  });

  client.on("interactionCreate", async (interaction) => {
    if (!interaction.isChatInputCommand()) return;
    const execBase = {
      cmd: interaction.commandName,
      route: "slash" as const,
      guildId: interaction.guildId,
      channelId: interaction.channelId,
      userId: interaction.user.id,
    };
    try {
      if (interaction.commandName === "log") {
        await handleLogCommand(interaction, store);
      } else if (interaction.commandName === "watching") {
        await handleWatchingCommand(interaction, presence, store);
      } else if (interaction.commandName === "vc") {
        await handleVcCommand(interaction, tracker);
      } else if (interaction.commandName === "ping") {
        await handlePing(interaction, client);
      }
      logExec({ ...execBase, result: "ok" });
    } catch (error) {
      logger.error("interaction failed", error);
      logExec({ ...execBase, result: "error", error });
      const embed = new EmbedBuilder()
        .setTitle("⚠️ 処理に失敗しました")
        .setDescription("処理に失敗しました。")
        .setColor(0xed4245)
        .setFooter({ text: "🔍 ログボット" })
        .setTimestamp(new Date());
      try {
        if (interaction.replied) {
          await interaction.followUp({
            embeds: [embed],
            flags: MessageFlags.Ephemeral,
          });
        } else if (interaction.deferred) {
          await interaction.editReply({ embeds: [embed] });
        } else {
          await interaction.reply({
            embeds: [embed],
            flags: MessageFlags.Ephemeral,
          });
        }
      } catch {
        // ---------------------------------------------------------
        // Interaction token may have expired; nothing left to show.
        // ---------------------------------------------------------
      }
    }
  });

  registerEvents(client, sender, tracker, config.privacy);

  return {
    client,
    stop: () => {
      stopWatchdog();
      presence.stop();
      stopRetention();
    },
  };
}
