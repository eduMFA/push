import { notificationPermissionOptions } from "@/constants/notification";
import { useSettingsStore } from "@/stores/settings";
import type {
  PushNotificationCapability,
  PushRegistrationStatus,
} from "@/types/notification";
import { setupNotificationCategories } from "@/utils/notification";
import { i18n } from "@lingui/core";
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
import { create } from "zustand";

type PermissionStatus = Notifications.NotificationPermissionsStatus;

type NotificationState = {
  fcmToken: string | null;
  isInitialized: boolean;
  isInitializing: boolean;
  permissionStatus: PermissionStatus | null;
  pushCapability: PushNotificationCapability | null;
  registrationStatus: PushRegistrationStatus;
};

type NotificationActions = {
  initialize: () => Promise<string | null>;
  checkPermissions: () => Promise<PermissionStatus | null>;
  getFcmToken: () => Promise<string | null>;
  requestPermissions: () => Promise<PermissionStatus | null>;
  reset: () => void;
};

const initialState: NotificationState = {
  fcmToken: null,
  isInitialized: false,
  isInitializing: false,
  permissionStatus: null,
  pushCapability: null,
  registrationStatus: "idle",
};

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

async function getPushCapability(): Promise<{
  capability: PushNotificationCapability | null;
  canRegister: boolean;
}> {
  if (Platform.OS === "ios" && !Device.isDevice) {
    return { capability: "ios-simulator", canRegister: false };
  }

  if (Platform.OS === "android") {
    try {
      const status = await getUtils().getPlayServicesStatus();
      if (
        status.status === GOOGLE_PLAY_SERVICES_MISSING ||
        status.status === GOOGLE_PLAY_SERVICES_DISABLED ||
        status.status === GOOGLE_PLAY_SERVICES_INVALID
      ) {
        return {
          capability: "google-play-services-unavailable",
          canRegister: false,
        };
      }
      return { capability: "supported", canRegister: status.isAvailable };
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

async function getNotificationPermissions() {
  try {
    return await Notifications.getPermissionsAsync();
  } catch (error) {
    console.warn("Could not read notification permissions.", error);
    return null;
  }
}

function hasExistingPermissionDecision(settings: PermissionStatus | null) {
  if (!settings) return false;
  if (Platform.OS === "ios") {
    return settings.status !== Notifications.PermissionStatus.UNDETERMINED;
  }
  // Android versions without a runtime prompt grant permission by default.
  return (
    Platform.OS === "android" &&
    Number(Platform.Version) >= 33 &&
    (settings.granted || !settings.canAskAgain)
  );
}

export const useNotificationStore = create<
  NotificationState & NotificationActions
>((set, get) => {
  let refreshPromise: Promise<PermissionStatus | null> | null = null;
  let deregistrationPromise: Promise<void> | null = null;
  let requestPromise: Promise<PermissionStatus | null> | null = null;
  let tokenRefreshUnsubscribe: (() => void) | null = null;
  let categories: { locale: string; promise: Promise<void> } | null = null;

  useSettingsStore.subscribe((settings, previous) => {
    if (settings.pushNotificationsEnabled === previous.pushNotificationsEnabled)
      return;
    if (settings.pushNotificationsEnabled) {
      void refreshNotifications();
    } else {
      const pendingRegistration = refreshPromise;
      refreshPromise = null;
      tokenRefreshUnsubscribe?.();
      tokenRefreshUnsubscribe = null;
      set({
        fcmToken: null,
        isInitializing: false,
        registrationStatus: "idle",
      });
      void deregisterPush(pendingRegistration);
    }
  });

  function deregisterPush(pendingRegistration = refreshPromise) {
    const { hasHydrated, hasDeregisteredPush } = useSettingsStore.getState();
    if (!hasHydrated || hasDeregisteredPush) return;

    deregistrationPromise ??= (async () => {
      // Wait until native registration settles before deleting the token and installation.
      await Promise.allSettled([pendingRegistration]);
      if (Platform.OS !== "ios" || Device.isDevice) {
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
      if (!useSettingsStore.getState().pushNotificationsEnabled) {
        useSettingsStore.setState({ hasDeregisteredPush: true });
      }
    })()
      .catch((error: unknown) => {
        console.warn(
          "Could not deregister push; will retry on refresh.",
          error,
        );
      })
      .finally(() => {
        deregistrationPromise = null;
      });
    return deregistrationPromise;
  }

  function prepareNotificationCategories() {
    const locale = i18n.locale;
    if (categories?.locale === locale) return categories.promise;

    const promise = setupNotificationCategories().catch((error) => {
      if (categories?.promise === promise) categories = null;
      console.warn("Could not configure notification actions.", error);
    });
    categories = { locale, promise };
    return promise;
  }

  function refreshNotifications(settings?: PermissionStatus) {
    const { hasHydrated, pushNotificationsEnabled } =
      useSettingsStore.getState();
    if (!hasHydrated || !pushNotificationsEnabled) {
      return Promise.resolve(null);
    }
    if (refreshPromise) return refreshPromise;

    const refresh: Promise<PermissionStatus | null> = Promise.all([
      settings ?? getNotificationPermissions(),
      getPushCapability(),
      deregistrationPromise,
    ])
      .then(
        async ([
          permissionStatus,
          { capability: pushCapability, canRegister },
        ]) => {
          if (refreshPromise !== refresh) return null;

          const { hasRequestedNotificationPermissions } =
            useSettingsStore.getState();
          const mayRegister =
            hasRequestedNotificationPermissions ||
            hasExistingPermissionDecision(permissionStatus);
          if (mayRegister && !hasRequestedNotificationPermissions) {
            useSettingsStore.setState({
              hasRequestedNotificationPermissions: true,
            });
          }
          if (
            pushCapability === "ios-simulator" ||
            pushCapability === "google-play-services-unavailable"
          ) {
            tokenRefreshUnsubscribe?.();
            tokenRefreshUnsubscribe = null;
            set({
              fcmToken: null,
              permissionStatus,
              pushCapability,
              registrationStatus: "unavailable",
            });
          } else if (!mayRegister) {
            set({
              permissionStatus,
              pushCapability,
              registrationStatus: "idle",
            });
          } else if (!canRegister) {
            set({
              fcmToken: null,
              permissionStatus,
              pushCapability,
              registrationStatus: "failed",
            });
          } else {
            set({
              permissionStatus,
              pushCapability,
              registrationStatus: "pending",
            });
            try {
              await prepareNotificationCategories();
              if (refreshPromise !== refresh) return null;
              const messaging = getMessaging();
              if (Platform.OS === "ios") {
                if (!isDeviceRegisteredForRemoteMessages(messaging)) {
                  await registerDeviceForRemoteMessages(messaging);
                }
                if (refreshPromise !== refresh) return null;
                // iOS can report registration before Firebase has the APNs token.
                const apnsToken = await getAPNSToken(messaging);
                if (refreshPromise !== refresh) return null;
                if (!apnsToken) {
                  const deviceToken = await getDeviceApnsToken();
                  if (refreshPromise !== refresh) return null;
                  await setAPNSToken(messaging, deviceToken);
                }
              }
              if (refreshPromise !== refresh) return null;
              const token = await getToken(messaging);
              if (refreshPromise !== refresh) return null;
              set({
                fcmToken: token || null,
                registrationStatus: token ? "registered" : "failed",
              });
            } catch (error) {
              if (refreshPromise !== refresh) return null;
              console.warn(
                "Push registration unavailable; using polling.",
                error,
              );
              set({ registrationStatus: "failed" });
            }

            try {
              tokenRefreshUnsubscribe ??= onTokenRefresh(
                getMessaging(),
                (token) => {
                  if (!useSettingsStore.getState().pushNotificationsEnabled)
                    return;
                  set({
                    fcmToken: token,
                    pushCapability: "supported",
                    registrationStatus: "registered",
                  });
                },
              );
            } catch (error) {
              console.warn("Could not subscribe to FCM token changes.", error);
            }
          }

          return permissionStatus;
        },
      )
      .finally(() => {
        if (refreshPromise === refresh) {
          refreshPromise = null;
          set({ isInitialized: true, isInitializing: false });
        }
      });
    refreshPromise = refresh;
    set({ isInitializing: true });
    return refresh;
  }

  return {
    ...initialState,
    initialize: async () => {
      if (!useSettingsStore.getState().pushNotificationsEnabled) {
        void deregisterPush();
        return null;
      }
      if (!get().isInitialized) await refreshNotifications();
      return get().fcmToken;
    },
    checkPermissions: async () => {
      if (!useSettingsStore.getState().pushNotificationsEnabled) {
        await deregisterPush();
        return null;
      }
      return refreshNotifications();
    },
    getFcmToken: async () => {
      if (!get().fcmToken) await refreshNotifications();
      return get().fcmToken;
    },
    requestPermissions: () => {
      if (!useSettingsStore.getState().pushNotificationsEnabled) {
        return Promise.resolve(null);
      }
      requestPromise ??= (async () => {
        // Android needs a notification channel before requesting permission.
        await prepareNotificationCategories();
        if (!useSettingsStore.getState().pushNotificationsEnabled) return null;
        const settings = await Notifications.requestPermissionsAsync(
          notificationPermissionOptions,
        );
        useSettingsStore.setState({
          hasRequestedNotificationPermissions: true,
        });
        await refreshPromise;
        if (get().fcmToken) {
          set({ permissionStatus: settings });
          return settings;
        }
        return refreshNotifications(settings);
      })().finally(() => {
        requestPromise = null;
      });
      return requestPromise;
    },
    reset: () => {
      refreshPromise = null;
      categories = null;
      tokenRefreshUnsubscribe?.();
      tokenRefreshUnsubscribe = null;
      set(initialState);
    },
  };
});

export function getFcmRegistrationTarget() {
  const { hasHydrated, pushNotificationsEnabled } = useSettingsStore.getState();
  if (!hasHydrated) return undefined;
  return pushNotificationsEnabled
    ? (useNotificationStore.getState().fcmToken ?? undefined)
    : null;
}
