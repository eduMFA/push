import { NotificationHandler } from "@/components/notification-handler";
import { OnboardingSequence } from "@/components/onboarding-sequence";
import { ThemedText } from "@/components/themed-text";
import {
  canUseSplitView,
  MAX_INLINE_FONT_SCALE,
  Typography,
  useInterFonts,
} from "@/constants/theme";
import {
  AccessibilityProvider,
  useAccessibility,
} from "@/hooks/use-accessibility";
import {
  syncCurrentFcmRegistration,
  useChallengePolling,
} from "@/hooks/use-challenge-polling";
import { useHandleTokenUri } from "@/hooks/use-handle-token-uri";
import { useTheme } from "@/hooks/use-theme";
import { useNotificationStore } from "@/stores/notification";
import { useSettingsStore } from "@/stores/settings";
import { useTokenStore } from "@/stores/token";
import { activateCurrentLocale } from "@/utils/locale";
import { withSentryRoot } from "@/utils/sentry";
import { isTokenEnrollmentUri } from "@/utils/token";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import * as Linking from "expo-linking";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { useEffect, useLayoutEffect, useRef } from "react";
import {
  Appearance,
  AppState,
  Platform,
  StatusBar,
  useColorScheme,
  useWindowDimensions,
} from "react-native";

activateCurrentLocale();

function RootLayout() {
  const [fontsLoaded] = useInterFonts();
  const colorScheme = useColorScheme();

  useEffect(() => {
    activateCurrentLocale();
  }, []);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <I18nProvider i18n={i18n}>
      <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
        <AccessibilityProvider>
          <RootLayoutContent />
        </AccessibilityProvider>
      </ThemeProvider>
    </I18nProvider>
  );
}

function useTokenSync(enabled: boolean) {
  const fcmToken = useNotificationStore((state) => state.fcmToken);
  const pushEnabled = useSettingsStore(
    (state) => state.pushNotificationsEnabled,
  );
  const tokens = useTokenStore((state) => state.tokens);
  const { pollChallenges } = useChallengePolling();

  useEffect(() => {
    if (enabled) void syncCurrentFcmRegistration();
  }, [enabled, fcmToken, pushEnabled, tokens]);

  useEffect(() => {
    if (!enabled) return;
    const { initialize, checkPermissions } = useNotificationStore.getState();
    void initialize();
    useTokenStore.getState().startPendingRollouts();
    void pollChallenges();

    let previous = AppState.currentState;
    const subscription = AppState.addEventListener("change", (next) => {
      const wasInactive = previous === "inactive" || previous === "background";
      if (wasInactive && next === "active") {
        activateCurrentLocale();
        void checkPermissions();
        void pollChallenges();
      }
      previous = next;
    });

    return () => subscription.remove();
  }, [enabled, pollChallenges]);
}

function useEnrollmentLinks(enabled: boolean) {
  const handleTokenUri = useHandleTokenUri();
  const handled = useRef(new Set<string>());

  useEffect(() => {
    if (!enabled) return;

    const handleUrl = (url: string | null) => {
      if (!url || handled.current.has(url) || !isTokenEnrollmentUri(url))
        return;
      handled.current.add(url);
      void handleTokenUri(url);
    };

    let active = true;
    void Linking.getInitialURL().then((url) => {
      if (active) handleUrl(url);
    });
    const subscription = Linking.addEventListener("url", ({ url }) =>
      handleUrl(url),
    );

    return () => {
      active = false;
      subscription.remove();
    };
  }, [enabled, handleTokenUri]);
}

function RootLayoutContent() {
  const colorScheme = useColorScheme();
  const hasHydrated = useSettingsStore((state) => state.hasHydrated);
  const hasCompletedOnboarding = useSettingsStore(
    (state) => state.hasCompletedOnboarding,
  );
  const themePreference = useSettingsStore((state) => state.themePreference);

  useLayoutEffect(() => {
    Appearance.setColorScheme(
      themePreference === "automatic" ? "auto" : themePreference,
    );
  }, [themePreference]);

  const ready = hasHydrated && hasCompletedOnboarding;
  useTokenSync(ready);
  useEnrollmentLinks(ready);

  if (!hasHydrated) return null;

  return (
    <>
      <StatusBar
        barStyle={colorScheme === "dark" ? "light-content" : "dark-content"}
      />
      {hasCompletedOnboarding ? <AppStack /> : <OnboardingSequence />}
    </>
  );
}

function AppStack() {
  const { width, fontScale } = useWindowDimensions();
  const supportsAdaptiveSplitView = canUseSplitView(width);
  const { reduceMotion, reduceTransparency } = useAccessibility();
  const theme = useTheme();
  const colorScheme = useColorScheme() === "dark" ? "dark" : "light";
  const glass = isLiquidGlassAvailable();
  const isIos = Platform.OS === "ios";
  const modalOptions = {
    title: "",
    headerTransparent: isIos,
    contentStyle: {
      backgroundColor:
        glass && !reduceTransparency ? "transparent" : theme.background,
    },
  };
  const sheetOptions = {
    ...modalOptions,
    headerShadowVisible: false,
    presentation:
      isIos && glass && !supportsAdaptiveSplitView ? "formSheet" : "modal",
    sheetInitialDetentIndex: 0,
    gestureEnabled: false,
    headerBlurEffect: glass ? undefined : colorScheme,
  } as const;

  return (
    <>
      <Stack
        screenOptions={{
          ...(Platform.OS === "ios" &&
            fontScale > MAX_INLINE_FONT_SCALE && {
              headerBackButtonDisplayMode: "minimal",
            }),
          ...(reduceMotion && { animation: "none" }),
          ...(process.env.EXPO_OS === "android" && {
            contentStyle: { backgroundColor: theme.background },
            headerStyle: { backgroundColor: theme.background },
          }),
        }}
      >
        <Stack.Screen
          name="index"
          options={{
            headerShown: Platform.OS !== "android",
            headerTitle: () =>
              Platform.OS === "android" ? (
                <ThemedText fontSize={Typography.fontSize20} fontWeight="bold">
                  Tokens
                </ThemedText>
              ) : undefined,
          }}
        />
        <Stack.Screen
          name="settings/index"
          options={{
            headerShadowVisible: false,
            headerTransparent: isIos,
            title: "Settings",
          }}
        />
        <Stack.Screen
          name="settings/licenses"
          options={{
            headerTransparent: isIos,
            title: "Open-source licenses",
          }}
        />
        <Stack.Screen
          name="settings/feedback"
          options={{ ...sheetOptions, sheetAllowedDetents: [1] }}
        />
        <Stack.Screen
          name="settings/license"
          options={{
            headerTransparent: isIos,
            title: "License",
          }}
        />
        <Stack.Screen
          name="token/add"
          options={{ ...sheetOptions, sheetAllowedDetents: [0.75] }}
        />
        <Stack.Screen
          name="token/[tokenId]"
          options={{
            ...modalOptions,
            presentation: supportsAdaptiveSplitView ? "modal" : "card",
          }}
        />
      </Stack>
      <NotificationHandler />
    </>
  );
}

export default withSentryRoot(RootLayout);
