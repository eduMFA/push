import { useSettingsStore } from "@/stores/settings";
import { setSentryTrackingEnabled } from "@/utils/sentry";
import { Settings } from "react-native-pulsar";

jest.mock("@/utils/sentry", () => ({ setSentryTrackingEnabled: jest.fn() }));
jest.mock("react-native-pulsar", () => ({
  Settings: { enableHaptics: jest.fn() },
}));
beforeEach(async () => {
  await useSettingsStore.persist.rehydrate();
  useSettingsStore.setState({
    crashReportsEnabled: false,
    hapticsEnabled: true,
    hasCompletedOnboarding: false,
    onboardingStep: "welcome",
    hasDeregisteredPush: false,
    hasRequestedNotificationPermissions: false,
    hasHydrated: true,
    pushNotificationsEnabled: true,
    showRefreshButton: false,
    themePreference: "automatic",
  });
});
test("updates onboarding and theme preferences", () => {
  const store = useSettingsStore.getState();
  store.setOnboardingStep("privacy");
  store.completeOnboarding();
  expect(useSettingsStore.getState().hasCompletedOnboarding).toBe(true);
  expect(useSettingsStore.getState().onboardingStep).toBe("welcome");
  store.resetOnboarding();
  expect(useSettingsStore.getState().hasCompletedOnboarding).toBe(false);
  store.setThemePreference("dark");
  expect(useSettingsStore.getState().themePreference).toBe("dark");
  store.setHasHydrated(false);
  expect(useSettingsStore.getState().hasHydrated).toBe(false);
});
test("applies crash reporting consent and haptic preference", () => {
  const store = useSettingsStore.getState();
  store.setCrashReportsEnabled(true);
  expect(setSentryTrackingEnabled).toHaveBeenLastCalledWith(true);
  expect(useSettingsStore.getState().crashReportsEnabled).toBe(true);
  store.setCrashReportsEnabled(false);
  expect(setSentryTrackingEnabled).toHaveBeenLastCalledWith(false);
  store.setHapticsEnabled(false);
  expect(Settings.enableHaptics).toHaveBeenLastCalledWith(false);
  expect(useSettingsStore.getState().hapticsEnabled).toBe(false);
});
test("rehydration restores preferences and initializes integrations", async () => {
  useSettingsStore.getState().setOnboardingStep("notifications");
  useSettingsStore.getState().setCrashReportsEnabled(true);
  useSettingsStore.getState().setHapticsEnabled(false);
  useSettingsStore.getState().setPushNotificationsEnabled(false);
  expect(useSettingsStore.getState().showRefreshButton).toBe(false);
  useSettingsStore.getState().setShowRefreshButton(true);
  useSettingsStore.setState({
    hasDeregisteredPush: true,
    hasRequestedNotificationPermissions: true,
  });
  const storage = useSettingsStore.persist.getOptions().storage;
  const snapshot = await storage?.getItem("settings-storage");
  expect(snapshot?.state).toEqual({
    onboardingStep: "notifications",
    crashReportsEnabled: true,
    hapticsEnabled: false,
    hasCompletedOnboarding: false,
    hasDeregisteredPush: true,
    hasRequestedNotificationPermissions: true,
    pushNotificationsEnabled: false,
    showRefreshButton: true,
    themePreference: "automatic",
  });
  await useSettingsStore.persist.rehydrate();
  expect(useSettingsStore.getState().hasHydrated).toBe(true);
  expect(useSettingsStore.getState().pushNotificationsEnabled).toBe(false);
  expect(useSettingsStore.getState().hasDeregisteredPush).toBe(true);
  expect(setSentryTrackingEnabled).toHaveBeenLastCalledWith(true);
  expect(Settings.enableHaptics).toHaveBeenLastCalledWith(false);
});
