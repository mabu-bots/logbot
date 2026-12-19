import type { Client } from "discord.js";
import type { PrivacyPolicy } from "../../domain/privacy.js";
import type { VoiceSessionTracker } from "../../domain/voiceSessions.js";
import type { LogSender } from "../sendLog.js";
import { registerBanEvents } from "./bans.js";
import { registerChannelEvents } from "./channels.js";
import { registerMemberEvents } from "./members.js";
import { registerMessageEvents } from "./messages.js";
import { registerVoiceEvents } from "./voice.js";

export function registerEvents(
  client: Client,
  sender: LogSender,
  tracker: VoiceSessionTracker | undefined,
  policy: PrivacyPolicy,
): void {
  // ---------------------------------------------------------
  // Reconcile in-progress voice sessions when a guild becomes
  // available (startup / rejoin).
  // ---------------------------------------------------------
  if (tracker) {
    client.on("guildCreate", (guild) => tracker.seedGuild(guild));
  }
  registerMessageEvents(client, sender, policy);
  registerMemberEvents(client, sender);
  registerChannelEvents(client, sender);
  registerVoiceEvents(client, sender, tracker);
  registerBanEvents(client, sender);
}
