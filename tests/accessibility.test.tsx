import { SettingsRow } from "@/components/settings-row";
import { SymbolView } from "@/components/symbol-view";
import { ThemedText } from "@/components/themed-text";
import { getOnboardingAccents } from "@/constants/onboarding";
import { canUseSplitView, getBrandColors, Typography } from "@/constants/theme";
import { AccessibilityProvider } from "@/hooks/use-accessibility";
import { act } from "react";
import {
  AccessibilityInfo,
  Dimensions,
  Platform,
  StyleSheet,
  View,
} from "react-native";
import { createRoot } from "test-renderer";
import { deferred } from "./fixtures";

jest.mock("expo-router", () => ({ Color: { android: {} } }));
jest.mock("expo-symbols", () => ({ SymbolView: "Symbol" }));
jest.mock("react-native-reanimated", () => ({
  ReduceMotion: { Always: "always", Never: "never" },
  ReducedMotionConfig: "ReducedMotionConfig",
  useReducedMotion: () => false,
}));

const originalWindow = Dimensions.get("window");
const originalScreen = Dimensions.get("screen");

async function setFontScale(fontScale: number) {
  await act(() => {
    Dimensions.set({ window: { ...originalWindow, fontScale } });
  });
}

afterEach(() => {
  Dimensions.set({ window: originalWindow, screen: originalScreen });
});

it("keeps the integrated search and add toolbar on compact iPhones", () => {
  jest.replaceProperty(Platform, "OS", "ios");
  jest.spyOn(Platform, "Version", "get").mockReturnValue("27.0");
  expect(canUseSplitView(390)).toBe(false);
  expect(canUseSplitView(820)).toBe(true);
});

it("reflows a settings switch as the OS font size changes without remounting", async () => {
  const root = createRoot();
  await setFontScale(1);
  await act(() => {
    root.render(
      <SettingsRow
        icon={{ ios: "bell", android: "notifications" }}
        label="Push-Benachrichtigungen"
        trailing={<View testID="switch" />}
      />,
    );
  });
  const rowStyle = () =>
    StyleSheet.flatten(
      root.container.queryAll((node) => node.props.testID === "switch")[0]
        .parent?.props.style,
    );
  expect(rowStyle().flexDirection).toBe("row");
  await setFontScale(2);
  expect(rowStyle().flexDirection).toBe("column");
  await setFontScale(1);
  expect(rowStyle().flexDirection).toBe("row");
  await act(() => root.unmount());
});

it("keeps Android symbols inside their boxes while nearby text scales", async () => {
  jest.replaceProperty(Platform, "OS", "android");
  const root = createRoot();
  await setFontScale(1);
  await act(() => {
    root.render(
      <View>
        <SymbolView size={22} name={{ android: "check" }} />
        <ThemedText testID="label">Automatic</ThemedText>
      </View>,
    );
  });
  for (const scale of [1, 2, 1.3, 1]) {
    await setFontScale(scale);
    const [icon] = root.container.queryAll((node) => node.type === "Symbol");
    const [label] = root.container.queryAll(
      (node) => node.props.testID === "label",
    );
    expect(icon.props.size * scale).toBeCloseTo(22);
    expect(label.props.allowFontScaling).not.toBe(false);
    expect(label.props.maxFontSizeMultiplier).toBeUndefined();
    expect(label.props.numberOfLines).toBeUndefined();
  }
  await act(() => root.unmount());
});

it("honors a Bold Text change even when the initial query finishes later", async () => {
  const initial = deferred<boolean>();
  const subscribe = jest.spyOn(AccessibilityInfo, "addEventListener");
  jest
    .spyOn(AccessibilityInfo, "isBoldTextEnabled")
    .mockReturnValue(initial.promise);
  for (const method of [
    "isDarkerSystemColorsEnabled",
    "isReduceTransparencyEnabled",
    "isReduceMotionEnabled",
    "isScreenReaderEnabled",
  ] as const) {
    jest.spyOn(AccessibilityInfo, method).mockResolvedValue(false);
  }
  const root = createRoot();
  await act(() => {
    root.render(
      <AccessibilityProvider>
        <ThemedText testID="label" fontWeight="light">
          Account
        </ThemedText>
      </AccessibilityProvider>,
    );
  });
  const family = () =>
    StyleSheet.flatten(
      root.container.queryAll((node) => node.props.testID === "label")[0].props
        .style,
    ).fontFamily;
  expect(family()).toBe(Typography.fontFamilyLight);
  const listener = subscribe.mock.calls.find(
    ([event]) => event === "boldTextChanged",
  )?.[1];
  await act(() => listener?.(true));
  await act(() => initial.resolve(false));
  expect(family()).toBe(Typography.fontFamilyBold);
  await act(() => listener?.(false));
  expect(family()).toBe(Typography.fontFamilyLight);
  await act(() => root.unmount());
});

it("updates reduced motion on Android and restores the startup setting", async () => {
  jest.replaceProperty(Platform, "OS", "android");
  jest
    .spyOn(AccessibilityInfo, "isHighTextContrastEnabled")
    .mockResolvedValue(false);
  jest
    .spyOn(AccessibilityInfo, "isReduceMotionEnabled")
    .mockResolvedValue(false);
  jest
    .spyOn(AccessibilityInfo, "isScreenReaderEnabled")
    .mockResolvedValue(false);
  const subscribe = jest.spyOn(AccessibilityInfo, "addEventListener");
  const root = createRoot();
  await act(() => {
    root.render(
      <AccessibilityProvider>
        <View />
      </AccessibilityProvider>,
    );
  });
  const listener = subscribe.mock.calls.find(
    ([event]) => event === "reduceMotionChanged",
  )?.[1];
  const config = () =>
    root.container.queryAll((node) => node.type === "ReducedMotionConfig");
  expect(config()).toHaveLength(0);
  await act(() => listener?.(true));
  expect(config()[0].props.mode).toBe("always");
  await act(() => listener?.(false));
  expect(config()).toHaveLength(0);
  await act(() => root.unmount());
});

function luminance(hex: string) {
  const [red, green, blue] = [1, 3, 5].map((offset) => {
    const component = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return component <= 0.04045
      ? component / 12.92
      : ((component + 0.055) / 1.055) ** 2.4;
  });
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

it.each(["light", "dark"] as const)(
  "keeps %s button labels readable with and without increased contrast",
  (scheme) => {
    expect(getBrandColors(scheme, false)).toEqual({
      branding: "#246FEE",
      textOnBranding: "#FFFFFF",
    });
    for (const increaseContrast of [false, true]) {
      const { textOnBranding, branding } = getBrandColors(
        scheme,
        increaseContrast,
      );
      const accents = getOnboardingAccents(scheme, increaseContrast);
      expect(accents[0]).toBe(branding);
      for (const accent of accents) {
        const a = luminance(accent);
        const b = luminance(textOnBranding);
        expect(
          (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  },
);
