import { useNotificationStore } from "@/stores/notification";
import { useSettingsStore } from "@/stores/settings";
import type { PushToken } from "@/types/token";
import { isTokenPollOnly } from "@/utils/token-delivery";

/** Effective delivery on this device; the server's delivery mode is not exposed. */
export function useTokenPollOnly(token: PushToken): boolean {
  const capability = useNotificationStore((state) => state.pushCapability);
  const pushNotificationsEnabled = useSettingsStore(
    (state) => state.pushNotificationsEnabled,
  );
  return isTokenPollOnly(token, capability, pushNotificationsEnabled);
}
