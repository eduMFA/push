import type { PushNotificationCapability } from "@/types/notification";
import { PushTokenRolloutState, type PushToken } from "@/types/token";

export function isTokenPollOnly(
  token: PushToken,
  capability: PushNotificationCapability | null,
  pushNotificationsEnabled = true,
): boolean {
  return (
    token.rolloutState === PushTokenRolloutState.Completed &&
    (!pushNotificationsEnabled ||
      capability === "google-play-services-unavailable")
  );
}
