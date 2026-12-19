import type { LogType } from "../config/logTypes.js";
import type { PrivacyPolicy } from "../config/privacy.js";

export type { PrivacyPolicy } from "../config/privacy.js";
export { DEFAULT_PRIVACY_POLICY } from "../config/privacy.js";

export function isLogTypeEnabled(policy: PrivacyPolicy, logType: LogType): boolean {
  return policy.enabledLogTypes === null || policy.enabledLogTypes.has(logType);
}

export function isMessageLogExcluded(
  policy: PrivacyPolicy,
  input: { channelId: string; userId?: string | null | undefined },
): boolean {
  if (policy.excludedChannelIds.has(input.channelId)) return true;
  if (input.userId && policy.excludedUserIds.has(input.userId)) return true;
  return false;
}

// ------------------------------------------------------------
// Placeholder shown instead of a message body that is not recorded.
// ------------------------------------------------------------
export const CONTENT_NOT_RECORDED = "(内容は記録されていません)";
