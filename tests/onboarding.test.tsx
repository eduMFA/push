import { OnboardingSequence } from "@/components/onboarding-sequence";
import { useNotificationStatus } from "@/hooks/use-notifications";
import { messages } from "@/locales/en/messages";
import { useSettingsStore } from "@/stores/settings";
import { openAppSettings } from "@/utils/open-links";
import { setSentryTrackingEnabled } from "@/utils/sentry";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { PermissionStatus } from "expo-notifications";
import { act } from "react";
import { Alert, Dimensions, Platform } from "react-native";
import { createRoot, type Root, type TestInstance } from "test-renderer";

let mockScreenReader = false;
jest.mock("@/hooks/use-accessibility", () => ({
  useAccessibility: () => ({ screenReader: mockScreenReader }),
}));
jest.mock("@/hooks/use-notifications", () => ({
  useNotificationStatus: jest.fn(),
}));
jest.mock("@/utils/sentry", () => ({ setSentryTrackingEnabled: jest.fn() }));
jest.mock("@/utils/open-links", () => ({ openAppSettings: jest.fn() }));
jest.mock("@/utils/haptics", () => ({
  configureHaptics: jest.fn(),
  playHaptic: jest.fn(),
}));
jest.mock("@react-native-firebase/messaging", () => ({}));
jest.mock("react-native-pulsar", () => ({
  Settings: { enableHaptics: jest.fn() },
}));
jest.mock("expo-router", () => ({ Color: { android: {} } }));
jest.mock("expo-symbols", () => ({ SymbolView: "Symbol" }));
jest.mock("react-native/Libraries/Components/Pressable/Pressable", () => ({
  default: "Pressable",
}));
jest.mock("react-native-reanimated", () => {
  const transition = { duration: () => ({ easing: jest.fn() }) };
  return {
    __esModule: true,
    default: { View: "View", createAnimatedComponent: (view: unknown) => view },
    useSharedValue: (value: number) => ({ value, set: jest.fn() }),
    useAnimatedStyle: () => ({}),
    withTiming: (value: number) => value,
    Easing: {
      cubic: jest.fn(),
      inOut: jest.fn(),
      out: jest.fn(),
      in: jest.fn(),
    },
    FadeIn: transition,
    FadeOut: transition,
    LinearTransition: transition,
  };
});
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 20, bottom: 0, left: 0, right: 0 }),
}));

const originalWindow = Dimensions.get("window");
const checkPermissions = jest.fn().mockResolvedValue(null);
const requestPermissions = jest.fn().mockResolvedValue(null);
type Status = ReturnType<typeof useNotificationStatus>;
let root: Root;

beforeEach(() => {
  mockScreenReader = false;
  i18n.loadAndActivate({ locale: "en", messages });
  useSettingsStore.setState({
    hasCompletedOnboarding: false,
    onboardingStep: "welcome",
    crashReportsEnabled: false,
  });
  root = createRoot();
});

afterEach(async () => {
  await act(() => root.unmount());
  Dimensions.set({ window: originalWindow });
});

async function renderStep(status: Partial<Status> = {}) {
  jest.mocked(useNotificationStatus).mockReturnValue({
    checkPermissions,
    requestPermissions,
    isInitialized: true,
    isPushUnavailable: false,
    hasPermission: false,
    needsPermissionRequest: true,
    permissionStatus: null,
    pushCapability: "supported",
    pushNotificationsEnabled: true,
    registrationStatus: "idle",
    ...status,
  });
  await act(() => {
    root.render(
      <I18nProvider i18n={i18n}>
        <OnboardingSequence />
      </I18nProvider>,
    );
  });
}

function isVisible(node: TestInstance): boolean {
  if (node.props.accessibilityElementsHidden || node.props["aria-hidden"])
    return false;
  return !node.parent || isVisible(node.parent);
}

function buttons() {
  return root.container.queryAll(
    (node) => node.props.accessibilityRole === "button" && isVisible(node),
  );
}

async function press(label: string) {
  const button = buttons().find(
    (node) => node.props.accessibilityLabel === label,
  );
  if (!button || button.props.disabled)
    throw Error(`Action unavailable: ${label}`);
  await act(async () => {
    await button.props.onPress();
  });
}

function expectStep(number: number, labels: string[]) {
  const headings = root.container.queryAll(
    (node) => node.props.accessibilityRole === "header" && isVisible(node),
  );
  expect(headings).toHaveLength(1);
  expect(JSON.stringify(headings[0].toJSON())).toContain(`Step ${number} of 3`);
  expect(buttons().map((node) => node.props.accessibilityLabel)).toEqual(
    labels,
  );
}

it.each(["ios", "android"] as const)(
  "provides screen reader navigation and preserves the reporting choice at large sizes on %s",
  async (os) => {
    mockScreenReader = true;
    jest.replaceProperty(Platform, "OS", os);
    Dimensions.set({
      window: {
        ...originalWindow,
        width: 360,
        height: 640,
        fontScale: os === "ios" ? 3.1 : 2,
      },
    });
    await renderStep();
    expectStep(1, ["Get started"]);
    await press("Get started");
    expectStep(2, ["Back", "Enable notifications", "Not now"]);
    await press("Enable notifications");
    expect(requestPermissions).toHaveBeenCalledTimes(1);
    await press("Not now");
    expectStep(3, [
      "Back",
      "Don't share anonymous reports",
      "Share anonymous reports",
    ]);
    await press("Back");
    expectStep(2, ["Back", "Enable notifications", "Not now"]);
    await press("Back");
    expectStep(1, ["Get started"]);
    expect(useSettingsStore.getState().hasCompletedOnboarding).toBe(false);
    await press("Get started");
    await press("Not now");
    const share = os === "android";
    await press(
      share ? "Share anonymous reports" : "Don't share anonymous reports",
    );
    expect(setSentryTrackingEnabled).toHaveBeenLastCalledWith(share);
    expect(useSettingsStore.getState()).toMatchObject({
      crashReportsEnabled: share,
      hasCompletedOnboarding: true,
    });
  },
);

it("resumes the active step after Android recreates the screen on a font size change", async () => {
  jest.replaceProperty(Platform, "OS", "android");
  await renderStep();
  await press("Get started");
  await act(() => root.unmount());
  Dimensions.set({ window: { ...originalWindow, fontScale: 2 } });
  root = createRoot();
  await renderStep();
  expectStep(2, ["Enable notifications", "Not now"]);
  await press("Not now");
  await act(() => root.unmount());
  Dimensions.set({ window: originalWindow });
  root = createRoot();
  await renderStep();
  expectStep(3, ["Don't share anonymous reports", "Share anonymous reports"]);
  expect(setSentryTrackingEnabled).not.toHaveBeenCalled();
  expect(useSettingsStore.getState().hasCompletedOnboarding).toBe(false);
  await press("Don't share anonymous reports");
  expect(useSettingsStore.getState().onboardingStep).toBe("welcome");
});

it.each(["ios-simulator", "google-play-services-unavailable"] as const)(
  "can finish when push is unavailable on %s",
  async (pushCapability) => {
    await renderStep({
      pushCapability,
      registrationStatus: "unavailable",
      isPushUnavailable: true,
      needsPermissionRequest: false,
    });
    await press("Get started");
    expectStep(2, ["Continue"]);
    await press("Continue");
    await press("Don't share anonymous reports");
    expect(requestPermissions).not.toHaveBeenCalled();
    expect(useSettingsStore.getState().hasCompletedOnboarding).toBe(true);
  },
);

it("explains a failed permission request and keeps both actions available", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  requestPermissions.mockRejectedValueOnce(
    new Error("Permission prompt unavailable"),
  );
  await renderStep();
  await press("Get started");
  await press("Enable notifications");
  expect(alert).toHaveBeenCalledWith(
    "Notifications aren't ready yet",
    expect.stringContaining("try again"),
  );
  await press("Enable notifications");
  await press("Not now");
  await press("Don't share anonymous reports");
  expect(useSettingsStore.getState().hasCompletedOnboarding).toBe(true);
});

it("offers recovery after denial, registration delays, and failure", async () => {
  const denied = {
    status: PermissionStatus.DENIED,
    granted: false,
    canAskAgain: false,
    expires: "never",
  } as const;
  await renderStep({ needsPermissionRequest: false, permissionStatus: denied });
  await press("Get started");
  expectStep(2, ["Open notification settings", "Not now"]);
  await press("Open notification settings");
  expect(openAppSettings).toHaveBeenCalledTimes(1);
  const granted = {
    needsPermissionRequest: false,
    hasPermission: true,
    permissionStatus: {
      ...denied,
      status: PermissionStatus.GRANTED,
      granted: true,
    },
  };
  await renderStep({ ...granted, registrationStatus: "pending" });
  expectStep(2, ["Setting up notifications…", "Not now"]);
  expect(buttons()[0].props.accessibilityState).toMatchObject({
    busy: true,
    disabled: true,
  });
  await renderStep({ ...granted, registrationStatus: "failed" });
  expectStep(2, ["Try again", "Not now"]);
  checkPermissions.mockClear();
  await press("Try again");
  expect(checkPermissions).toHaveBeenCalled();
  await renderStep({ ...granted, registrationStatus: "registered" });
  expectStep(2, ["Continue"]);
  await press("Continue");
  await press("Don't share anonymous reports");
  expect(useSettingsStore.getState().hasCompletedOnboarding).toBe(true);
});
