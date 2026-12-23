import { SettingsRow } from "@/components/settings-row";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { SETTINGS_LINKS } from "@/constants/settings";
import {
  MAX_INLINE_FONT_SCALE,
  MAX_SEGMENTED_FONT_SCALE,
  Radii,
  readableContent,
  Spacing,
  Typography,
} from "@/constants/theme";
import { useAccessibility } from "@/hooks/use-accessibility";
import { useNotificationStatus } from "@/hooks/use-notifications";
import { useTheme } from "@/hooks/use-theme";
import { useSettingsStore, type ThemePreference } from "@/stores/settings";
import { useTokenStore } from "@/stores/token";
import { PushTokenRolloutState } from "@/types/token";
import { showNotificationSetupError } from "@/utils/notification";
import {
  openAppSettings,
  openExternalLink,
  openWebLink,
} from "@/utils/open-links";
import { Host, Switch } from "@expo/ui";
import { semantics } from "@expo/ui/jetpack-compose/modifiers";
import { accessibilityLabel } from "@expo/ui/swift-ui/modifiers";
import { useLingui } from "@lingui/react/macro";
import * as Application from "expo-application";
import { Color, Stack, useRouter } from "expo-router";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated from "react-native-reanimated";

function switchLabel(label: string) {
  return Platform.OS === "android"
    ? semantics({ contentDescription: label })
    : accessibilityLabel(label);
}

export default function SettingsScreen() {
  const router = useRouter();
  const { t } = useLingui();
  const { bottom, left, right } = useSafeAreaInsets();
  const theme = useTheme();
  const { fontScale, width } = useWindowDimensions();
  const { increaseContrast, reduceMotion, screenReader } = useAccessibility();
  const material = Platform.OS === "android" ? Color.android.dynamic : null;
  const selectionColor = increaseContrast
    ? theme.branding
    : (material?.primaryContainer ?? theme.backgroundSecondary);
  const selectedLabelColor = increaseContrast
    ? theme.textOnBranding
    : (material?.onPrimaryContainer ?? theme.text);
  const selectionTransition = {
    transitionProperty: "opacity",
    transitionDuration: reduceMotion || increaseContrast ? 0 : 160,
  } as const;
  const stackThemes =
    fontScale > MAX_SEGMENTED_FONT_SCALE || width - left - right < 350;
  const largeText = fontScale > MAX_INLINE_FONT_SCALE;
  const {
    hasPermission,
    isInitialized,
    isPushUnavailable,
    needsPermissionRequest,
    permissionStatus,
    pushNotificationsEnabled,
    requestPermissions,
  } = useNotificationStatus();
  const hasDeregisteredPush = useSettingsStore(
    (state) => state.hasDeregisteredPush,
  );
  const hasServerPushDestinations = useTokenStore((state) =>
    state.tokens.some(
      (token) =>
        token.rolloutState === PushTokenRolloutState.Completed &&
        token.registeredFcmToken !== null,
    ),
  );
  const isPushDisablePending =
    !hasDeregisteredPush || hasServerPushDestinations;
  const crashReportsEnabled = useSettingsStore(
    (state) => state.crashReportsEnabled,
  );
  const hapticsEnabled = useSettingsStore((state) => state.hapticsEnabled);
  const themePreference = useSettingsStore((state) => state.themePreference);
  const showRefreshButton = useSettingsStore(
    (state) => state.showRefreshButton,
  );
  const setShowRefreshButton = useSettingsStore(
    (state) => state.setShowRefreshButton,
  );
  const setCrashReportsEnabled = useSettingsStore(
    (state) => state.setCrashReportsEnabled,
  );
  const setHapticsEnabled = useSettingsStore(
    (state) => state.setHapticsEnabled,
  );
  const setPushNotificationsEnabled = useSettingsStore(
    (state) => state.setPushNotificationsEnabled,
  );
  const setThemePreference = useSettingsStore(
    (state) => state.setThemePreference,
  );
  const version = Application.nativeApplicationVersion ?? "1.0.0";
  const build = Application.nativeBuildVersion;
  const themeOptions: readonly {
    label: string;
    value: ThemePreference;
  }[] = [
    { label: t`Automatic`, value: "automatic" },
    { label: t`Light`, value: "light" },
    { label: t`Dark`, value: "dark" },
  ];
  const showPermissionAction =
    pushNotificationsEnabled &&
    isInitialized &&
    !isPushUnavailable &&
    (needsPermissionRequest || (permissionStatus !== null && !hasPermission));
  const canRequestPermission = permissionStatus?.canAskAgain !== false;

  return (
    <>
      <ScrollView
        style={{ marginLeft: left, marginRight: right }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          readableContent,
          styles.content,
          largeText && styles.smallGutters,
          { paddingBottom: Spacing.md * 2 + bottom },
        ]}
      >
        <Section title={t`Appearance`}>
          <SettingsRow
            icon={{ android: "contrast", ios: "circle.lefthalf.filled" }}
            label={t`Theme`}
          />
          <View
            style={[
              styles.themeOptions,
              { backgroundColor: theme.fill },
              stackThemes && styles.stackedThemes,
            ]}
            accessibilityRole="radiogroup"
            accessibilityLabel={t`Theme`}
          >
            {themeOptions.map((option) => {
              const selected = option.value === themePreference;
              return (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityLabel={option.label}
                  accessibilityState={{ checked: selected, selected }}
                  key={option.value}
                  onPress={() => setThemePreference(option.value)}
                  style={[
                    styles.themeOption,
                    !stackThemes && styles.inlineOption,
                  ]}
                >
                  <Animated.View
                    pointerEvents="none"
                    aria-hidden
                    style={[
                      styles.themeSelection,
                      selectionTransition,
                      !selected && styles.hiddenSelection,
                      { backgroundColor: selectionColor },
                    ]}
                  />
                  <ThemedText
                    fontSize={Typography.fontSize14}
                    fontWeight="semiBold"
                    style={[
                      styles.themeLabel,
                      selected && { color: selectedLabelColor },
                    ]}
                  >
                    {option.label}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        </Section>

        <Section title={t`Notifications`}>
          <SettingsRow
            detail={
              pushNotificationsEnabled
                ? t`Get notified when a sign-in needs your approval.`
                : isPushDisablePending
                  ? t`Turning off push notifications. The app will retry when you reopen or refresh it.`
                  : t`Poll only. Open the app or pull down to check for requests.`
            }
            icon={{ android: "notifications", ios: "bell" }}
            label={t`Push notifications`}
            trailing={
              <Host matchContents>
                <Switch
                  onValueChange={setPushNotificationsEnabled}
                  value={pushNotificationsEnabled}
                  modifiers={[switchLabel(t`Push notifications`)]}
                />
              </Host>
            }
          />
          {showPermissionAction ? (
            <>
              <Divider />
              <SettingsRow
                icon={{ android: "settings", ios: "gearshape" }}
                label={
                  canRequestPermission
                    ? t`Enable notifications`
                    : t`Open notification settings`
                }
                onPress={
                  canRequestPermission
                    ? () =>
                        void requestPermissions().catch(
                          showNotificationSetupError,
                        )
                    : openAppSettings
                }
              />
            </>
          ) : null}
        </Section>

        <Section title={t`General`}>
          <SettingsRow
            icon={{ android: "touch_app", ios: "hand.tap" }}
            label={t`Haptics`}
            trailing={
              <Host matchContents>
                <Switch
                  onValueChange={setHapticsEnabled}
                  value={hapticsEnabled}
                  modifiers={[switchLabel(t`Haptics`)]}
                />
              </Host>
            }
          />
          <Divider />
          <SettingsRow
            detail={t`Change the app language in system settings`}
            icon={{ android: "language", ios: "globe" }}
            label={t`Language`}
            onPress={openAppSettings}
          />
        </Section>

        {!screenReader && (
          <Section title={t`Accessibility`}>
            <SettingsRow
              icon={{ android: "refresh", ios: "arrow.clockwise" }}
              label={t`Show refresh button`}
              detail={t`Tap Refresh to check for sign-in requests without pulling down on the token list.`}
              trailing={
                <Host matchContents>
                  <Switch
                    onValueChange={setShowRefreshButton}
                    value={showRefreshButton}
                    modifiers={[switchLabel(t`Show refresh button`)]}
                  />
                </Host>
              }
            />
          </Section>
        )}

        <Section title={t`About`}>
          <SettingsRow
            icon={{ android: "feedback", ios: "bubble.left.and.bubble.right" }}
            label={t`Feedback`}
            onPress={() => router.navigate("/settings/feedback")}
          />
          <Divider />
          <SettingsRow
            icon={{ android: "star", ios: "star" }}
            label={t`Review eduMFA Push`}
            onPress={() =>
              openExternalLink(
                Platform.OS === "ios"
                  ? SETTINGS_LINKS.reviewIos
                  : SETTINGS_LINKS.reviewAndroid,
              )
            }
          />
          <Divider />
          <SettingsRow
            icon={{ android: "privacy_tip", ios: "hand.raised" }}
            label={t`Privacy policy`}
            onPress={() => openWebLink(SETTINGS_LINKS.privacy)}
          />
          <Divider />
          <SettingsRow
            icon={{
              android: "code",
              ios: "chevron.left.forwardslash.chevron.right",
            }}
            label={t`GitHub`}
            onPress={() => openWebLink(SETTINGS_LINKS.github)}
          />
          <Divider />
          <SettingsRow
            icon={{ android: "public", ios: "safari" }}
            label={t`Website`}
            onPress={() => openWebLink(SETTINGS_LINKS.website)}
          />
          <Divider />
          <SettingsRow
            icon={{ android: "description", ios: "doc.text" }}
            label={t`Open-source licenses`}
            onPress={() => router.navigate("/settings/licenses")}
          />
        </Section>

        <Section title={t`Privacy`}>
          <SettingsRow
            detail={t`Send anonymized crash and error diagnostics`}
            icon={{ android: "monitoring", ios: "waveform.path.ecg" }}
            label={t`Crash and error reports`}
            trailing={
              <Host matchContents>
                <Switch
                  onValueChange={setCrashReportsEnabled}
                  value={crashReportsEnabled}
                  modifiers={[switchLabel(t`Crash and error reports`)]}
                />
              </Host>
            }
          />
        </Section>

        <ThemedText
          fontSize={Typography.fontSize12}
          style={styles.version}
          themeColor="textSecondary"
        >
          eduMFA <Text style={{ color: theme.branding }}>Push</Text> {version}
          {build ? ` (${build})` : ""}
        </ThemedText>
      </ScrollView>
      <Stack.Screen.Title>{t`Settings`}</Stack.Screen.Title>
    </>
  );
}

function Section({
  children,
  title,
}: {
  children: React.ReactNode;
  title: string;
}) {
  return (
    <View style={styles.section}>
      <ThemedText
        accessibilityRole="header"
        fontSize={Typography.fontSize14}
        style={styles.sectionTitle}
        themeColor="textSecondary"
      >
        {title}
      </ThemedText>
      <ThemedView type="backgroundSecondary" style={styles.card}>
        {children}
      </ThemedView>
    </View>
  );
}

function Divider() {
  const theme = useTheme();
  return <View style={[styles.divider, { backgroundColor: theme.border }]} />;
}

const styles = StyleSheet.create({
  card: {
    borderCurve: "continuous",
    borderRadius: Radii.xl,
    overflow: "hidden",
  },
  content: {
    gap: Spacing.xl,
    padding: Spacing.lg,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: process.env.EXPO_OS === "ios" ? 60 : 52,
  },
  hiddenSelection: { opacity: 0 },
  inlineOption: { flex: 1 },
  section: {
    gap: Spacing.sm,
  },
  sectionTitle: {
    paddingHorizontal: Spacing.lg,
  },
  smallGutters: {
    paddingHorizontal: Spacing.sm,
  },
  stackedThemes: { flexDirection: "column" },
  themeLabel: {
    flexShrink: 1,
    textAlign: "center",
  },
  themeOption: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: Spacing.xs,
    paddingVertical: Spacing.sm,
  },
  themeOptions: {
    borderCurve: "continuous",
    borderRadius: Radii.lg,
    flexDirection: "row",
    marginBottom: Spacing.md,
    marginHorizontal: Spacing.lg,
    padding: Spacing.xs,
  },
  themeSelection: {
    ...StyleSheet.absoluteFill,
    borderCurve: "continuous",
    borderRadius: Radii.md,
    boxShadow: "0 1px 3px rgba(0, 0, 0, 0.14)",
    opacity: 1,
  },
  version: {
    textAlign: "center",
  },
});
