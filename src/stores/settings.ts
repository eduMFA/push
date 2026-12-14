import { setSentryTrackingEnabled } from "@/utils/sentry";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Settings as PulsarSettings } from "react-native-pulsar";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type ThemePreference = "automatic" | "dark" | "light";

type SettingsState = {
  crashReportsEnabled: boolean;
  hapticsEnabled: boolean;
  hasCompletedOnboarding: boolean;
  hasDeregisteredPush: boolean;
  hasRequestedNotificationPermissions: boolean;
  hasHydrated: boolean;
  pushNotificationsEnabled: boolean;
  themePreference: ThemePreference;
};

type SettingsActions = {
  completeOnboarding: () => void;
  resetOnboarding: () => void;
  setCrashReportsEnabled: (enabled: boolean) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setHasHydrated: (hasHydrated: boolean) => void;
  setPushNotificationsEnabled: (enabled: boolean) => void;
  setThemePreference: (preference: ThemePreference) => void;
};

type SettingsStore = SettingsState & SettingsActions;

type PersistedSettings = Pick<
  SettingsState,
  | "crashReportsEnabled"
  | "hapticsEnabled"
  | "hasCompletedOnboarding"
  | "hasDeregisteredPush"
  | "hasRequestedNotificationPermissions"
  | "pushNotificationsEnabled"
  | "themePreference"
>;

export const useSettingsStore = create<SettingsStore>()(
  persist<SettingsStore, [], [], PersistedSettings>(
    (set) => ({
      crashReportsEnabled: false,
      hapticsEnabled: true,
      hasCompletedOnboarding: false,
      hasDeregisteredPush: false,
      hasRequestedNotificationPermissions: false,
      hasHydrated: false,
      pushNotificationsEnabled: true,
      themePreference: "automatic",
      completeOnboarding: () => set({ hasCompletedOnboarding: true }),
      resetOnboarding: () => set({ hasCompletedOnboarding: false }),
      setCrashReportsEnabled: (enabled) => {
        set({ crashReportsEnabled: enabled });
        setSentryTrackingEnabled(enabled);
      },
      setHapticsEnabled: (enabled: boolean) => {
        PulsarSettings.enableHaptics(enabled);
        set({ hapticsEnabled: enabled });
      },
      setHasHydrated: (hasHydrated) => set({ hasHydrated }),
      setPushNotificationsEnabled: (pushNotificationsEnabled) =>
        set((state) =>
          state.pushNotificationsEnabled === pushNotificationsEnabled
            ? state
            : { pushNotificationsEnabled, hasDeregisteredPush: false },
        ),
      setThemePreference: (themePreference) => set({ themePreference }),
    }),
    {
      name: "settings-storage",
      version: 1,
      migrate: (persistedState) => ({
        ...(persistedState as PersistedSettings),
        // Version 0 only deleted the FCM token.
        hasDeregisteredPush: false,
      }),
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        crashReportsEnabled: state.crashReportsEnabled,
        hapticsEnabled: state.hapticsEnabled,
        hasCompletedOnboarding: state.hasCompletedOnboarding,
        hasDeregisteredPush: state.hasDeregisteredPush,
        hasRequestedNotificationPermissions:
          state.hasRequestedNotificationPermissions,
        pushNotificationsEnabled: state.pushNotificationsEnabled,
        themePreference: state.themePreference,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
        // Initialize error reporting only after persisted consent is known.
        setSentryTrackingEnabled(state?.crashReportsEnabled ?? false);
        PulsarSettings.enableHaptics(state?.hapticsEnabled ?? true);
      },
    },
  ),
);
