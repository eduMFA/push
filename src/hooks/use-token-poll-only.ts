import { useNotificationStore } from "@/stores/notification";
import { useScreenshotMode } from "@/stores/screenshot-mode";
import { useSettingsStore } from "@/stores/settings";
import type { PushToken } from "@/types/token";
import { isTokenPollOnly } from "@/utils/token-delivery";

/** Effective delivery on this device; the server's delivery mode is not exposed. */
export function useTokenPollOnly(token: PushToken): boolean {
  const capability = useNotificationStore((state) => state.pushCapability);
  const isDemoToken = useScreenshotMode((state) =>
    state.tokens?.some((demoToken) => demoToken.id === token.id),
  );
  const pushNotificationsEnabled = useSettingsStore(
    (state) => state.pushNotificationsEnabled,
  );
  return (
    !(__DEV__ && isDemoToken) &&
    isTokenPollOnly(token, capability, pushNotificationsEnabled)
  );
}
