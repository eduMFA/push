import { notificationPermissionOptions } from "@/constants/notification";
import {
  getPushCapability,
  registerDevicePush,
  subscribeToDeviceToken,
  unregisterDevicePush,
} from "@/services/device-push";
import { useSettingsStore } from "@/stores/settings";
import type {
  PushNotificationCapability,
  PushRegistrationStatus,
} from "@/types/notification";
import { setupNotificationCategories } from "@/utils/notification";
import { i18n } from "@lingui/core";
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
      stopTokenRefresh();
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
      await unregisterDevicePush();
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

  function stopTokenRefresh() {
    tokenRefreshUnsubscribe?.();
    tokenRefreshUnsubscribe = null;
  }

  function subscribeToTokenRefresh() {
    try {
      tokenRefreshUnsubscribe ??= subscribeToDeviceToken((token) => {
        if (!useSettingsStore.getState().pushNotificationsEnabled) return;
        set({
          fcmToken: token,
          pushCapability: "supported",
          registrationStatus: "registered",
        });
      });
    } catch (error) {
      console.warn("Could not subscribe to FCM token changes.", error);
    }
  }

  async function refreshRegistration(
    settings: PermissionStatus | undefined,
    isCurrent: () => boolean,
  ) {
    const [permissionStatus, { capability: pushCapability, canRegister }] =
      await Promise.all([
        settings ?? getNotificationPermissions(),
        getPushCapability(),
        deregistrationPromise,
      ]);
    if (!isCurrent()) return null;

    const { hasRequestedNotificationPermissions } = useSettingsStore.getState();
    const mayRegister =
      hasRequestedNotificationPermissions ||
      hasExistingPermissionDecision(permissionStatus);
    if (mayRegister && !hasRequestedNotificationPermissions) {
      useSettingsStore.setState({ hasRequestedNotificationPermissions: true });
    }

    const status = { permissionStatus, pushCapability };
    if (
      pushCapability === "ios-simulator" ||
      pushCapability === "google-play-services-unavailable"
    ) {
      stopTokenRefresh();
      set({ ...status, fcmToken: null, registrationStatus: "unavailable" });
      return permissionStatus;
    }
    if (!mayRegister) {
      set({ ...status, registrationStatus: "idle" });
      return permissionStatus;
    }
    if (!canRegister) {
      set({ ...status, fcmToken: null, registrationStatus: "failed" });
      return permissionStatus;
    }

    set({ ...status, registrationStatus: "pending" });
    try {
      await prepareNotificationCategories();
      if (!isCurrent()) return null;
      const token = await registerDevicePush(isCurrent);
      if (!isCurrent()) return null;
      set({
        fcmToken: token || null,
        registrationStatus: token ? "registered" : "failed",
      });
    } catch (error) {
      if (!isCurrent()) return null;
      console.warn("Push registration unavailable; using polling.", error);
      set({ registrationStatus: "failed" });
    }

    // Token refresh can still recover from a temporary registration failure.
    if (isCurrent()) subscribeToTokenRefresh();
    return permissionStatus;
  }

  function refreshNotifications(settings?: PermissionStatus) {
    const { hasHydrated, pushNotificationsEnabled } =
      useSettingsStore.getState();
    if (!hasHydrated || !pushNotificationsEnabled) return Promise.resolve(null);
    if (refreshPromise) return refreshPromise;

    // Disabling push or resetting the store invalidates all pending native work.
    const isCurrent = (): boolean => refreshPromise === refresh;
    const refresh = refreshRegistration(settings, isCurrent).finally(() => {
      if (isCurrent()) {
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
      stopTokenRefresh();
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
