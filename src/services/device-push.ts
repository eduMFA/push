import type { PushNotificationCapability } from "@/types/notification";
import { getUtils } from "@react-native-firebase/app";
import {
  deleteInstallations,
  getInstallations,
} from "@react-native-firebase/installations";
import {
  deleteToken,
  getAPNSToken,
  getMessaging,
  getToken,
  isDeviceRegisteredForRemoteMessages,
  onTokenRefresh,
  registerDeviceForRemoteMessages,
  setAPNSToken,
  unregisterDeviceForRemoteMessages,
} from "@react-native-firebase/messaging";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

// Google Play Services ConnectionResult codes that require a change to the
// device setup before push can work.
const GOOGLE_PLAY_SERVICES_MISSING = 1;
const GOOGLE_PLAY_SERVICES_DISABLED = 3;
const GOOGLE_PLAY_SERVICES_INVALID = 9;
const APNS_TOKEN_TIMEOUT_MS = 10_000;

async function getDeviceApnsToken(): Promise<string> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const token = await Promise.race([
      Notifications.getDevicePushTokenAsync(),
      new Promise<never>((_, reject) => {
        timeout = setTimeout(
          () => reject(new Error("Timed out waiting for an APNs token.")),
          APNS_TOKEN_TIMEOUT_MS,
        );
      }),
    ]);
    if (token.type !== "ios" || typeof token.data !== "string" || !token.data) {
      throw new Error("iOS did not return an APNs token.");
    }
    return token.data;
  } finally {
    clearTimeout(timeout);
  }
}

export async function getPushCapability(): Promise<{
  capability: PushNotificationCapability | null;
  canRegister: boolean;
}> {
  if (Platform.OS === "ios" && !Device.isDevice) {
    return { capability: "ios-simulator", canRegister: false };
  }

  if (Platform.OS === "android") {
    try {
      const { status, isAvailable } = await getUtils().getPlayServicesStatus();
      if (
        status === GOOGLE_PLAY_SERVICES_MISSING ||
        status === GOOGLE_PLAY_SERVICES_DISABLED ||
        status === GOOGLE_PLAY_SERVICES_INVALID
      ) {
        return {
          capability: "google-play-services-unavailable",
          canRegister: false,
        };
      }
      return { capability: "supported", canRegister: isAvailable };
    } catch (error) {
      console.warn(
        "Could not determine Google Play services availability.",
        error,
      );
      return { capability: null, canRegister: false };
    }
  }

  return { capability: "supported", canRegister: true };
}

export async function registerDevicePush(isCurrent: () => boolean) {
  const messaging = getMessaging();
  if (Platform.OS === "ios") {
    if (!isDeviceRegisteredForRemoteMessages(messaging)) {
      await registerDeviceForRemoteMessages(messaging);
    }
    if (!isCurrent()) return null;

    // iOS can report registration before Firebase has the APNs token.
    const apnsToken = await getAPNSToken(messaging);
    if (!isCurrent()) return null;
    if (!apnsToken) {
      const deviceToken = await getDeviceApnsToken();
      if (!isCurrent()) return null;
      await setAPNSToken(messaging, deviceToken);
    }
  }
  if (!isCurrent()) return null;
  return getToken(messaging);
}

export function subscribeToDeviceToken(handler: (token: string) => void) {
  return onTokenRefresh(getMessaging(), handler);
}

export async function unregisterDevicePush() {
  if (Platform.OS === "ios" && !Device.isDevice) return;
  const messaging = getMessaging();
  try {
    if (Platform.OS === "ios") {
      await unregisterDeviceForRemoteMessages(messaging);
    }
  } finally {
    // Deleting the token revokes FCM registration in token mode.
    await deleteToken(messaging);
    await deleteInstallations(getInstallations());
  }
}
