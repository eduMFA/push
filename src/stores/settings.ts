import type { OnboardingStep } from "@/types/onboarding";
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
  onboardingStep: OnboardingStep["id"];
  pushNotificationsEnabled: boolean;
  showRefreshButton: boolean;
  themePreference: ThemePreference;
};

type SettingsActions = {
  completeOnboarding: () => void;
  resetOnboarding: () => void;
  setCrashReportsEnabled: (enabled: boolean) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setHasHydrated: (hasHydrated: boolean) => void;
  setOnboardingStep: (step: OnboardingStep["id"]) => void;
  setPushNotificationsEnabled: (enabled: boolean) => void;
  setShowRefreshButton: (enabled: boolean) => void;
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
  | "onboardingStep"
  | "pushNotificationsEnabled"
  | "showRefreshButton"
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
      onboardingStep: "welcome",
      pushNotificationsEnabled: true,
      showRefreshButton: false,
      themePreference: "automatic",
      completeOnboarding: () =>
        set({ hasCompletedOnboarding: true, onboardingStep: "welcome" }),
      resetOnboarding: () =>
        set({ hasCompletedOnboarding: false, onboardingStep: "welcome" }),
      setOnboardingStep: (onboardingStep) => set({ onboardingStep }),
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
      setShowRefreshButton: (showRefreshButton) => set({ showRefreshButton }),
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
        onboardingStep: state.onboardingStep,
        pushNotificationsEnabled: state.pushNotificationsEnabled,
        showRefreshButton: state.showRefreshButton,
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
