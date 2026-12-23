import { ThemedText } from "@/components/themed-text";
import {
  ONBOARDING_PANEL_GAP,
  ONBOARDING_STEP_COUNT,
  onboardingProgressInputRange,
  getOnboardingAccents,
} from "@/constants/onboarding";
import {
  MAX_INLINE_FONT_SCALE,
  getResponsiveScale,
  Radii,
  Spacing,
  StaticColors,
  Typography,
} from "@/constants/theme";
import { useAccessibility } from "@/hooks/use-accessibility";
import { useNotificationStatus } from "@/hooks/use-notifications";
import { useTheme } from "@/hooks/use-theme";
import { useSettingsStore } from "@/stores/settings";
import type { EasingFunction, OnboardingStep } from "@/types/onboarding";
import { configureHaptics, playHaptic } from "@/utils/haptics";
import {
  isNotificationPermissionEnabled,
  isNotificationPermissionPending,
  showNotificationSetupError,
} from "@/utils/notification";
import { openAppSettings } from "@/utils/open-links";
import { Trans, useLingui } from "@lingui/react/macro";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AccessibilityInfo,
  AppState,
  BackHandler,
  PanResponder,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  useColorScheme,
  useWindowDimensions,
  View,
  type ViewInstance,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ProgressSegmentFill } from "./onboarding-sequence/progress-segment-fill";
import { TextButton } from "./onboarding-sequence/text-button";
import {
  CrashReportsStepActions,
  NotificationStepActions,
  WelcomeStepActions,
} from "./onboarding-sequence/step-actions";
import {
  VisualCardContent,
  WelcomeVisualContent,
} from "./onboarding-sequence/visual-content";

const BUTTON_SLIDE_EASING = Easing.inOut(Easing.cubic);
const SWIPE_SLIDE_EASING = Easing.out(Easing.cubic);
const VISUAL_CONTENT_WIDTH = 220;

function OnboardingAppName() {
  const theme = useTheme();

  return (
    <Text>
      eduMFA <Text style={{ color: theme.branding }}>Push</Text>
    </Text>
  );
}

export function OnboardingSequence() {
  const { increaseContrast, reduceMotion, screenReader } = useAccessibility();
  const activePanel = useRef<ScrollViewInstance>(null);
  const heading = useRef<ViewInstance>(null);
  // Android can recreate the activity when the system font size changes.
  const activeStep = useSettingsStore((state) => state.onboardingStep);
  const setOnboardingStep = useSettingsStore(
    (state) => state.setOnboardingStep,
  );
  const [isCheckingPermission, setIsCheckingPermission] = useState(false);
  const [isRequestingPermission, setIsRequestingPermission] = useState(false);
  const { t } = useLingui();
  const {
    checkPermissions: checkNotificationPermission,
    hasPermission: hasNotificationPermission,
    isPushUnavailable,
    needsPermissionRequest,
    permissionStatus: notificationPermissionStatus,
    pushCapability,
    registrationStatus,
    requestPermissions: requestNotificationPermission,
  } = useNotificationStatus();
  const completeOnboarding = useSettingsStore(
    (state) => state.completeOnboarding,
  );
  const setCrashReportsEnabled = useSettingsStore(
    (state) => state.setCrashReportsEnabled,
  );
  const theme = useTheme();
  const backgroundColor = theme.background;
  const cardColor = theme.backgroundSecondary;
  const textColor = theme.text;
  const borderColor = theme.border;
  const { bottom, top, left, right } = useSafeAreaInsets();
  const { fontScale, height, width: windowWidth } = useWindowDimensions();
  const width = windowWidth - left - right;
  const usableHeight = height - top - bottom;
  const largeText = fontScale > MAX_INLINE_FONT_SCALE;
  const sideBySide = usableHeight < 540 && width >= 560 && !largeText;
  const layoutScale = getResponsiveScale(width, usableHeight);
  const visualScale = Math.min(
    layoutScale,
    ((sideBySide ? width / 2 : width) - Spacing.xl * 4) / VISUAL_CONTENT_WIDTH,
  );
  const colorScheme = (useColorScheme() ?? "light") as "light" | "dark";
  const steps = useMemo<OnboardingStep[]>(
    () => [
      {
        id: "welcome",
        title: (
          <Trans>
            Welcome to <OnboardingAppName />
          </Trans>
        ),
        body: t`Keep your authentication tokens in one place and approve sign-ins securely from this device.`,
      },
      {
        id: "notifications",
        title: isPushUnavailable
          ? t`Approve sign-ins in the app`
          : t`Never miss a sign-in request`,
        body: isPushUnavailable
          ? t`You can still approve sign-ins on this device, even without push notifications.`
          : t`Get notified when a sign-in needs your approval.`,
      },
      {
        id: "privacy",
        title: t`Help improve the app`,
        body: t`Choose whether to share anonymous crash and error reports.`,
      },
    ],
    [t, isPushUnavailable],
  );
  const stepAccentColors = useMemo(
    () => getOnboardingAccents(colorScheme, increaseContrast),
    [colorScheme, increaseContrast],
  );
  const logoColor =
    colorScheme === "dark" ? StaticColors.white : StaticColors.black;
  const stepIndex = Math.max(
    0,
    steps.findIndex((step) => step.id === activeStep),
  );
  const screenProgress = useSharedValue(stepIndex);
  const shouldBlockNotificationAdvance =
    stepIndex === 1 &&
    !isPushUnavailable &&
    isNotificationPermissionPending(notificationPermissionStatus);
  const slideDistance = width + ONBOARDING_PANEL_GAP;

  const goToStep = useCallback(
    (nextStepIndex: number, easing: EasingFunction = BUTTON_SLIDE_EASING) => {
      const boundedStepIndex = Math.max(
        0,
        Math.min(nextStepIndex, ONBOARDING_STEP_COUNT - 1),
      );

      setOnboardingStep(steps[boundedStepIndex].id);
      screenProgress.set(
        reduceMotion || screenReader
          ? boundedStepIndex
          : withTiming(boundedStepIndex, {
              duration: 360,
              easing,
            }),
      );
    },
    [reduceMotion, screenReader, screenProgress, setOnboardingStep, steps],
  );

  // The panels stay mounted for swipe navigation. Re-enter at the heading
  // even when a previous visit ended several screens down.
  useLayoutEffect(() => {
    activePanel.current?.scrollTo({ y: 0, animated: false });
  }, [stepIndex]);

  useEffect(() => {
    if (!screenReader) return;
    const frame = requestAnimationFrame(() => {
      if (heading.current) {
        AccessibilityInfo.sendAccessibilityEvent(heading.current, "focus");
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [screenReader, stepIndex]);

  const refreshNotificationStatus = useCallback(async () => {
    if (stepIndex !== 1) {
      return;
    }

    setIsCheckingPermission(true);

    try {
      await checkNotificationPermission();
    } catch {
      showNotificationSetupError();
    } finally {
      setIsCheckingPermission(false);
    }
  }, [checkNotificationPermission, stepIndex]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gestureState) => {
          const isHorizontalSwipe =
            Math.abs(gestureState.dx) > Spacing.sm &&
            Math.abs(gestureState.dx) > Math.abs(gestureState.dy);
          const canSwipeBack = stepIndex > 0 && gestureState.dx > 0;
          const canSwipeForward =
            stepIndex < ONBOARDING_STEP_COUNT - 1 && gestureState.dx < 0;

          return isHorizontalSwipe && (canSwipeBack || canSwipeForward);
        },
        onPanResponderMove: (_, gestureState) => {
          if (reduceMotion) return;
          const dragProgress = stepIndex - gestureState.dx / slideDistance;
          const maxProgress = shouldBlockNotificationAdvance
            ? stepIndex + 0.08
            : ONBOARDING_STEP_COUNT - 1;
          const boundedDragProgress = Math.min(
            maxProgress,
            Math.max(0, dragProgress),
          );

          screenProgress.set(boundedDragProgress);
        },
        onPanResponderRelease: (_, gestureState) => {
          if (gestureState.dx > slideDistance * 0.25) {
            playHaptic((presets) => presets.System.impactLight());
            goToStep(stepIndex - 1, SWIPE_SLIDE_EASING);
            return;
          }

          if (gestureState.dx < -slideDistance * 0.25) {
            if (shouldBlockNotificationAdvance) {
              playHaptic((presets) => presets.System.notificationError());
              screenProgress.set(
                withTiming(stepIndex, {
                  duration: 260,
                  easing: Easing.out(Easing.back(1.4)),
                }),
              );
              return;
            }

            playHaptic((presets) => presets.System.impactMedium());
            goToStep(stepIndex + 1, SWIPE_SLIDE_EASING);
            return;
          }

          screenProgress.set(
            withTiming(stepIndex, {
              duration: 220,
              easing: SWIPE_SLIDE_EASING,
            }),
          );
        },
      }),
    [
      goToStep,
      reduceMotion,
      screenProgress,
      shouldBlockNotificationAdvance,
      slideDistance,
      stepIndex,
    ],
  );

  useEffect(() => {
    configureHaptics();
  }, []);

  useEffect(() => {
    if (process.env.EXPO_OS !== "android" || stepIndex === 0) {
      return;
    }

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        playHaptic((presets) => presets.System.impactLight());
        goToStep(stepIndex - 1, SWIPE_SLIDE_EASING);
        return true;
      },
    );

    return () => {
      subscription.remove();
    };
  }, [goToStep, stepIndex]);

  useEffect(() => {
    if (stepIndex !== 1) {
      return;
    }

    const refreshTimer = setTimeout(() => {
      void refreshNotificationStatus();
    }, 0);

    const subscription = AppState.addEventListener("change", (nextAppState) => {
      if (nextAppState !== "active") {
        return;
      }

      void refreshNotificationStatus();
    });

    return () => {
      clearTimeout(refreshTimer);
      subscription.remove();
    };
  }, [refreshNotificationStatus, stepIndex]);

  const trackStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -screenProgress.value * slideDistance }],
  }));

  const handleContinue = useCallback(() => {
    playHaptic((presets) => presets.System.impactMedium());
    goToStep(stepIndex + 1);
  }, [goToStep, stepIndex]);

  const handleOptInCrashReports = useCallback(() => {
    playHaptic((presets) => presets.System.notificationSuccess());
    setCrashReportsEnabled(true);
    completeOnboarding();
  }, [completeOnboarding, setCrashReportsEnabled]);

  const handleDeclineCrashReports = useCallback(() => {
    playHaptic((presets) => presets.System.impactLight());
    setCrashReportsEnabled(false);
    completeOnboarding();
  }, [completeOnboarding, setCrashReportsEnabled]);

  const handleEnableNotifications = useCallback(async () => {
    setIsRequestingPermission(true);
    playHaptic((presets) => presets.System.impactHeavy());

    try {
      const result = await requestNotificationPermission();

      if (isNotificationPermissionEnabled(result)) {
        playHaptic((presets) => presets.System.notificationSuccess());
      } else {
        playHaptic((presets) => presets.System.notificationError());
      }
    } catch {
      playHaptic((presets) => presets.System.notificationError());
      showNotificationSetupError();
    } finally {
      setIsRequestingPermission(false);
    }
  }, [requestNotificationPermission]);

  const handleOpenNotificationSettings = useCallback(() => {
    playHaptic((presets) => presets.System.impactMedium());
    void openAppSettings();
  }, []);

  const handleSkipNotifications = useCallback(() => {
    playHaptic((presets) => presets.System.impactLight());
    goToStep(2);
  }, [goToStep]);

  const renderStepActions = (contentStepIndex: number) => {
    const contentAccentColor = stepAccentColors[contentStepIndex];

    if (contentStepIndex === 1) {
      return (
        <NotificationStepActions
          accentColor={contentAccentColor}
          isCheckingPermission={isCheckingPermission}
          isRequestingPermission={isRequestingPermission}
          needsPermissionRequest={needsPermissionRequest}
          onContinue={handleContinue}
          onEnableNotifications={handleEnableNotifications}
          onOpenSettings={handleOpenNotificationSettings}
          onRetryRegistration={() => void refreshNotificationStatus()}
          onSkip={handleSkipNotifications}
          hasNotificationPermission={hasNotificationPermission}
          permissionStatus={notificationPermissionStatus}
          scale={layoutScale}
          pushCapability={pushCapability}
          registrationStatus={registrationStatus}
          textColor={textColor}
        />
      );
    }

    if (contentStepIndex === 2) {
      return (
        <CrashReportsStepActions
          accentColor={contentAccentColor}
          onDecline={handleDeclineCrashReports}
          onOptIn={handleOptInCrashReports}
          scale={layoutScale}
        />
      );
    }

    return (
      <WelcomeStepActions
        accentColor={contentAccentColor}
        label={t`Get started`}
        onContinue={handleContinue}
        scale={layoutScale}
      />
    );
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor,
          paddingLeft: left,
          paddingRight: right,
          paddingBottom: bottom,
          paddingTop: top + Spacing.lg,
        },
      ]}
    >
      <View style={[styles.progressWrap, sideBySide && styles.wide]}>
        {screenReader && stepIndex > 0 && (
          <TextButton
            color={textColor}
            label={t`Back`}
            onPress={() => goToStep(stepIndex - 1)}
          />
        )}
        <View aria-hidden style={styles.progress}>
          {steps.map((contentStep, contentStepIndex) => (
            <View
              key={contentStep.id}
              style={[styles.progressSegment, { backgroundColor: borderColor }]}
            >
              <ProgressSegmentFill
                index={contentStepIndex}
                inputRange={onboardingProgressInputRange}
                progress={screenProgress}
                stepAccentColors={stepAccentColors}
              />
            </View>
          ))}
        </View>
      </View>

      <View
        style={styles.viewport}
        {...(screenReader ? {} : panResponder.panHandlers)}
      >
        <Animated.View
          style={[
            styles.track,
            {
              columnGap: ONBOARDING_PANEL_GAP,
              width:
                width * ONBOARDING_STEP_COUNT +
                ONBOARDING_PANEL_GAP * (ONBOARDING_STEP_COUNT - 1),
            },
            trackStyle,
          ]}
        >
          {steps.map((contentStep, contentStepIndex) => {
            const contentAccentColor = stepAccentColors[contentStepIndex];
            const stepNumber = contentStepIndex + 1;
            const stepCount = steps.length;

            return (
              <View
                key={contentStep.id}
                aria-hidden={contentStepIndex !== stepIndex}
                style={[styles.panel, { width }]}
              >
                <ScrollView
                  ref={contentStepIndex === stepIndex ? activePanel : undefined}
                  style={styles.panelScroll}
                  contentInsetAdjustmentBehavior="never"
                  contentContainerStyle={[
                    styles.panelContent,
                    largeText && styles.largeTextContent,
                    sideBySide && styles.wide,
                    sideBySide && styles.columns,
                  ]}
                  showsVerticalScrollIndicator={largeText}
                >
                  <View style={[styles.panelBody, sideBySide && styles.column]}>
                    <View
                      aria-hidden
                      style={[styles.heroWrap, largeText && styles.smallHero]}
                    >
                      <View
                        style={[
                          styles.visualCard,
                          {
                            backgroundColor: cardColor,
                            padding: Spacing.xl,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.visualContentFrame,
                            {
                              transform: [
                                {
                                  scale: largeText
                                    ? visualScale * 0.6
                                    : visualScale,
                                },
                              ],
                            },
                          ]}
                        >
                          {contentStepIndex === 0 ? (
                            <WelcomeVisualContent logoColor={logoColor} />
                          ) : (
                            <VisualCardContent
                              accentColor={contentAccentColor}
                              index={contentStepIndex}
                              pushUnavailable={isPushUnavailable}
                            />
                          )}
                        </View>
                      </View>
                    </View>

                    <View style={styles.copy}>
                      <View
                        accessible
                        accessibilityRole="header"
                        style={styles.copy}
                        ref={
                          contentStepIndex === stepIndex ? heading : undefined
                        }
                      >
                        <ThemedText
                          fontSize={Typography.fontSize14 * layoutScale}
                          fontWeight="semiBold"
                          themeColor="textSecondary"
                          style={styles.kicker}
                        >
                          {t`Step ${stepNumber} of ${stepCount}`}
                        </ThemedText>
                        <ThemedText
                          fontSize={Typography.fontSize34 * layoutScale}
                          fontWeight="bold"
                          style={[
                            styles.title,
                            {
                              lineHeight:
                                Typography.fontSize34 * layoutScale * 1.1,
                            },
                          ]}
                        >
                          {contentStep.title}
                        </ThemedText>
                      </View>
                      <ThemedText
                        themeColor="textSecondary"
                        fontSize={Typography.fontSize16 * layoutScale}
                        style={[
                          styles.body,
                          {
                            lineHeight:
                              Typography.fontSize16 * layoutScale * 1.45,
                          },
                        ]}
                      >
                        {contentStep.body}
                      </ThemedText>
                    </View>
                  </View>

                  <View style={sideBySide ? styles.column : undefined}>
                    {renderStepActions(contentStepIndex)}
                  </View>
                </ScrollView>
              </View>
            );
          })}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    lineHeight: Typography.fontSize16 * 1.45,
    textAlign: "center",
  },
  column: { flex: 1 },
  columns: { alignItems: "center", flexDirection: "row", gap: Spacing.xl },
  container: {
    alignItems: "center",
    flex: 1,
    justifyContent: "space-between",
  },
  copy: {
    alignItems: "center",
    gap: Spacing.sm,
  },
  heroWrap: {
    alignItems: "center",
    height: 160,
    justifyContent: "center",
    width: "100%",
  },
  kicker: {
    textAlign: "center",
  },
  largeTextContent: { maxWidth: 720, paddingHorizontal: Spacing.md },
  panel: {
    alignItems: "center",
    justifyContent: "center",
  },
  panelBody: {
    alignItems: "center",
    flexGrow: 1,
    gap: Spacing.md,
    justifyContent: "center",
  },
  panelContent: {
    alignSelf: "center",
    flexGrow: 1,
    gap: Spacing.md,
    justifyContent: "space-between",
    maxWidth: 520,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    width: "100%",
  },
  panelScroll: {
    width: "100%",
  },
  progress: {
    flex: 1,
    flexDirection: "row",
    gap: Spacing.sm,
  },
  progressSegment: {
    borderRadius: Radii.sm,
    flex: 1,
    height: 4,
    overflow: "hidden",
  },
  progressWrap: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.sm,
    maxWidth: 520,
    paddingHorizontal: Spacing.xl,
    width: "100%",
  },
  smallHero: { height: 100 },
  title: {
    lineHeight: Typography.fontSize34 * 1.1,
    textAlign: "center",
  },
  track: {
    flex: 1,
    flexDirection: "row",
  },
  viewport: {
    flex: 1,
    overflow: "hidden",
    width: "100%",
  },
  visualCard: {
    alignItems: "center",
    borderCurve: "continuous",
    borderRadius: Radii.md,
    flex: 1,
    justifyContent: "center",
    width: "100%",
  },
  visualContentFrame: {
    alignItems: "center",
    justifyContent: "center",
  },
  wide: { maxWidth: 900 },
});
