import { ActivityType, type Client } from "discord.js";
import { nextPresenceSend, presenceCycleText } from "../domain/presence.js";
import type { Logger } from "../platform/logger.js";

// ------------------------------------------------------------
// Presence cycle driver. The uptime origin is fixed at the first
// start; re-applying (e.g. from /watching) refreshes the current
// value without resetting the origin or starting a second timer.
// ------------------------------------------------------------
export class PresenceCycle {
  private startedAtMs: number | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private stopped = false;

  constructor(
    private client: Client,
    private logger: Logger,
  ) {}

  currentText(): string {
    const name = this.client.user?.username ?? "";
    return presenceCycleText(name, this.startedAtMs ?? Date.now(), new Date());
  }

  start(): void {
    if (this.startedAtMs === null) this.startedAtMs = Date.now();
    this.apply(new Date());
    if (this.timer !== null) return;
    const tick = () => {
      if (this.stopped) return;
      const { sendAt, boundary } = nextPresenceSend(Date.now());
      this.timer = setTimeout(
        () => {
          this.timer = null;
          // --------------------------------------------
          // Value for the boundary, sent slightly early.
          // --------------------------------------------
          this.apply(new Date(boundary));
          tick();
        },
        Math.max(0, sendAt - Date.now()),
      );
      this.timer.unref?.();
    };
    tick();
  }

  stop(): void {
    this.stopped = true;
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  private apply(at: Date): void {
    if (!this.client.user || this.startedAtMs === null) return;
    const text = presenceCycleText(this.client.user.username, this.startedAtMs, at);
    try {
      this.client.user.setActivity(text, { type: ActivityType.Playing });
      this.logger.info(`[presence-cycle] ${text}`);
    } catch (error) {
      this.logger.error("[presence-cycle] presence update failed:", error);
    }
  }
}
