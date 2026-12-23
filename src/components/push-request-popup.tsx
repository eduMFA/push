import {
  MAX_INLINE_FONT_SCALE,
  Radii,
  Spacing,
  Typography,
} from "@/constants/theme";
import { useAccessibility } from "@/hooks/use-accessibility";
import { useTheme } from "@/hooks/use-theme";
import { usePushRequestStore } from "@/stores/push-request";
import { useTokenStore } from "@/stores/token";
import type { PushRequest } from "@/types/push-request";
import { PushRequestStatus } from "@/types/push-request";
import { playImpactLightHaptic, playImpactMediumHaptic } from "@/utils/haptics";
import {
  getPushRequestDeadline,
  PUSH_REQUEST_MAX_AGE_MS,
} from "@/utils/push-request";
import { useLingui } from "@lingui/react/macro";
import { BlurView } from "expo-blur";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  AppState,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ViewInstance,
  useColorScheme,
  useWindowDimensions,
} from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { RequestProgressBar } from "./request-progress-bar";
import { ThemedText } from "./themed-text";
import { TokenImage } from "./token-image";

const AnimatedBlurView = Animated.createAnimatedComponent(BlurView);
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type PushRequestPopupProps = {
  requests: PushRequest[];
  onAction: (request: PushRequest) => Promise<void>;
};

export function PushRequestPopup({
  requests,
  onAction,
}: PushRequestPopupProps) {
  const [submittingRequestId, setSubmittingRequestId] = useState<string | null>(
    null,
  );
  const colorScheme = useColorScheme();
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale > MAX_INLINE_FONT_SCALE;
  const { reduceTransparency } = useAccessibility();
  const theme = useTheme();
  const { updatePushRequestStatus } = usePushRequestStore();
  const pendingRequests = requests.filter(
    (request) => request.status === PushRequestStatus.Pending,
  );
  const currentRequest = pendingRequests[0];
  const isSubmitting = submittingRequestId === currentRequest?.id;

  const handleDismiss = useCallback(() => {
    if (!currentRequest) return;
    updatePushRequestStatus(currentRequest.id, PushRequestStatus.Dismissed);
  }, [currentRequest, updatePushRequestStatus]);

  const handleAction = useCallback(
    async (action: "accept" | "decline") => {
      if (!currentRequest || isSubmitting) return;

      const status =
        action === "accept"
          ? PushRequestStatus.Accepted
          : PushRequestStatus.Declined;

      if (action === "accept") {
        playImpactMediumHaptic();
      } else {
        playImpactLightHaptic();
      }

      setSubmittingRequestId(currentRequest.id);
      try {
        await onAction({ ...currentRequest, status });
      } finally {
        setSubmittingRequestId((id) => (id === currentRequest.id ? null : id));
      }
    },
    [currentRequest, isSubmitting, onAction],
  );

  if (!currentRequest) return null;

  return (
    <Modal
      visible
      transparent
      animationType="none"
      supportedOrientations={["portrait", "portrait-upside-down", "landscape"]}
      statusBarTranslucent
      onRequestClose={handleDismiss}
    >
      <SafeAreaView
        accessibilityViewIsModal
        style={[styles.container, largeText && styles.smallGutters]}
      >
        {reduceTransparency ? (
          <View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: theme.backgroundSecondary },
            ]}
          />
        ) : (
          <AnimatedBlurView
            style={StyleSheet.absoluteFill}
            intensity={55}
            tint={colorScheme === "dark" ? "dark" : "light"}
            entering={FadeIn.duration(250)}
            exiting={FadeOut.duration(200)}
          />
        )}
        <PopupCard
          request={currentRequest}
          totalPending={pendingRequests.length}
          onAction={handleAction}
          isSubmitting={isSubmitting}
        />
      </SafeAreaView>
    </Modal>
  );
}

type PopupCardProps = {
  request: PushRequest;
  totalPending: number;
  onAction: (action: "accept" | "decline") => void;
  isSubmitting: boolean;
};

function PopupCard({
  request,
  totalPending,
  onAction,
  isSubmitting,
}: PopupCardProps) {
  const { t } = useLingui();
  const theme = useTheme();
  const { reduceMotion, screenReader } = useAccessibility();
  const heading = useRef<ViewInstance>(null);

  const { fontScale, height } = useWindowDimensions();
  const compact = height < 540 || fontScale > MAX_INLINE_FONT_SCALE;
  const token = useTokenStore((state) =>
    state.tokens.find((candidate) => candidate.id === request.serial),
  );
  const scale = useSharedValue(reduceMotion ? 1 : 0.96);

  useEffect(() => {
    scale.value = withTiming(1, {
      duration: 280,
      easing: Easing.out(Easing.quad),
    });
  }, [scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  const service = getServiceName(request.url);
  const receivedAt = useMemo(
    () =>
      new Date(request.sentAt).toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
      }),
    [request.sentAt],
  );
  const organizationName = token?.issuer ?? token?.label;
  const context = [
    ...new Set(
      [token?.label, service, receivedAt].filter(
        (value): value is string =>
          Boolean(value) && value !== organizationName,
      ),
    ),
  ];

  return (
    <Animated.View
      style={[
        styles.popup,
        fontScale > MAX_INLINE_FONT_SCALE && styles.widePopup,
        {
          backgroundColor: theme.background,
          borderColor: theme.border,
        },
        animatedStyle,
      ]}
      entering={FadeIn.duration(240)}
      exiting={FadeOut.duration(200)}
    >
      <ScrollView
        key={request.id}
        contentInsetAdjustmentBehavior="automatic"
        bounces={false}
        contentContainerStyle={[
          styles.scrollContent,
          compact && styles.compactContent,
        ]}
      >
        {!compact && (
          <TokenImage
            imageUrl={token?.imageUrl}
            appearance={token?.appearance}
            label={token?.label}
            size="medium"
            animated
            style={styles.organizationLogo}
          />
        )}

        <View
          accessible
          accessibilityRole="header"
          ref={heading}
          onLayout={() => {
            if (screenReader && heading.current) {
              AccessibilityInfo.sendAccessibilityEvent(
                heading.current,
                "focus",
              );
            }
          }}
          style={styles.heading}
        >
          <ThemedText
            fontSize={Typography.fontSize24}
            fontWeight="bold"
            style={styles.centeredText}
          >
            {t`Review sign-in`}
          </ThemedText>
          {organizationName ? (
            <ThemedText
              fontSize={Typography.fontSize14}
              themeColor="textSecondary"
              style={styles.centeredText}
            >
              {organizationName}
            </ThemedText>
          ) : null}
        </View>

        {request.title || request.question || context.length > 0 ? (
          <View
            style={[
              styles.requestMessage,
              {
                backgroundColor: theme.backgroundSecondary,
                borderColor: theme.border,
              },
            ]}
          >
            {request.title ? (
              <ThemedText
                fontSize={Typography.fontSize16}
                fontWeight="semiBold"
              >
                {request.title}
              </ThemedText>
            ) : null}
            {request.question ? (
              <ThemedText
                fontSize={Typography.fontSize14}
                themeColor="textSecondary"
              >
                {request.question}
              </ThemedText>
            ) : null}
            {context.length > 0 ? (
              <ThemedText
                fontSize={Typography.fontSize12}
                themeColor="textSecondary"
              >
                {context.join(" · ")}
              </ThemedText>
            ) : null}
          </View>
        ) : null}

        <View
          style={[
            styles.guidance,
            {
              backgroundColor: theme.dangerBackground,
              borderColor: theme.dangerBar,
            },
          ]}
        >
          <ThemedText fontSize={Typography.fontSize14}>
            {t`Only approve if you started this sign-in. If you are unsure, deny it.`}
          </ThemedText>
        </View>

        {totalPending > 1 ? (
          <ThemedText
            fontSize={Typography.fontSize12}
            themeColor="textSecondary"
            style={styles.centeredText}
          >
            {t`${totalPending} requests are waiting. Review each one separately.`}
          </ThemedText>
        ) : null}

        <RequestExpiryProgress
          deadline={getPushRequestDeadline(request.sentAt)}
        />

        <View style={styles.buttonContainer}>
          <ActionButton
            label={t`Deny`}
            onPress={() => onAction("decline")}
            disabled={isSubmitting}
          />
          <ActionButton
            label={t`Approve`}
            onPress={() => onAction("accept")}
            disabled={isSubmitting}
          />
        </View>
      </ScrollView>
    </Animated.View>
  );
}

function RequestExpiryProgress({ deadline }: { deadline: number }) {
  const { t } = useLingui();
  const { reduceMotion } = useAccessibility();
  const useNativeTimer =
    Platform.OS === "ios" && !reduceMotion && Number.isFinite(deadline);
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(0, Math.ceil((deadline - Date.now()) / 1000)),
  );
  const [progress, setProgress] = useState(() =>
    Math.min(1, (secondsLeft * 1000) / PUSH_REQUEST_MAX_AGE_MS),
  );
  const displayedProgress = useRef(progress);
  const previousDeadline = useRef(deadline);

  useEffect(() => {
    const from = displayedProgress.current;
    const transitionStartedAt = Date.now();
    const transitionDuration =
      !useNativeTimer && !reduceMotion && deadline !== previousDeadline.current
        ? Math.min(200, Math.max(0, deadline - transitionStartedAt))
        : 0;
    previousDeadline.current = deadline;
    let timer = setTimeout(() => tick(), 0);

    function tick(skipTransition = false) {
      clearTimeout(timer);
      const now = Date.now();
      const remainingMs = Math.max(0, deadline - now);
      setSecondsLeft(Math.ceil(remainingMs / 1000));

      if (!useNativeTimer) {
        const target = Math.min(1, remainingMs / PUSH_REQUEST_MAX_AGE_MS);
        const elapsed = now - transitionStartedAt;
        const fraction =
          skipTransition || transitionDuration === 0 || remainingMs === 0
            ? 1
            : Math.min(1, Math.max(0, elapsed / transitionDuration));
        displayedProgress.current = from + (target - from) * fraction;
        setProgress(displayedProgress.current);
      }

      if (remainingMs > 0) {
        const delay =
          useNativeTimer || reduceMotion
            ? remainingMs % 1000 || 1000
            : Math.min(32, remainingMs);
        timer = setTimeout(() => tick(skipTransition), delay);
      }
    }

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") tick(true);
      else clearTimeout(timer);
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [deadline, reduceMotion, useNativeTimer]);

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, "0");

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t`Time remaining`}
      accessibilityValue={{ text: `${minutes}:${seconds}` }}
    >
      {reduceMotion && (
        <ThemedText
          themeColor="textSecondary"
          fontSize={Typography.fontSize14}
          style={styles.timer}
        >
          {t`Time remaining`} {minutes}:{seconds}
        </ThemedText>
      )}
      <View aria-hidden>
        <RequestProgressBar
          progress={progress}
          timerDeadline={useNativeTimer ? deadline : undefined}
        />
      </View>
    </View>
  );
}

function getServiceName(value: string): string | undefined {
  if (!value) return undefined;

  try {
    return new URL(value).hostname;
  } catch {
    return undefined;
  }
}

function ActionButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled: boolean;
}) {
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const pressScale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: disabled, disabled }}
      style={[
        styles.button,
        {
          backgroundColor: theme.fill,
          borderColor: theme.border,
        },
        fontScale > MAX_INLINE_FONT_SCALE && styles.fullWidthButton,
        animatedStyle,
        disabled && styles.buttonDisabled,
      ]}
      onPress={onPress}
      onPressIn={() => pressScale.set(withTiming(0.97, { duration: 100 }))}
      onPressOut={() => pressScale.set(withTiming(1, { duration: 100 }))}
      disabled={disabled}
    >
      <ThemedText
        fontSize={Typography.fontSize16}
        fontWeight="semiBold"
        style={styles.centeredText}
      >
        {label}
      </ThemedText>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    borderCurve: "continuous",
    borderRadius: Radii.lg,
    borderWidth: 1,
    flexBasis: 0,
    flexGrow: 1,
    justifyContent: "center",
    maxWidth: "100%",
    minHeight: 52,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
  },
  buttonContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.md,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  centeredText: {
    textAlign: "center",
  },
  compactContent: { gap: Spacing.sm, padding: Spacing.md },
  container: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    padding: Spacing.xl,
  },
  fullWidthButton: { flexBasis: "100%" },
  guidance: {
    borderCurve: "continuous",
    borderLeftWidth: 3,
    borderRadius: Radii.md,
    gap: Spacing.xs,
    padding: Spacing.md,
  },
  heading: {
    gap: Spacing.xs,
  },
  organizationLogo: {
    alignSelf: "center",
    marginRight: 0,
  },
  popup: {
    borderCurve: "continuous",
    borderRadius: Radii.xl,
    borderWidth: 1,
    boxShadow: "0 12px 36px rgba(0, 0, 0, 0.24)",
    maxHeight: "100%",
    maxWidth: 420,
    overflow: "hidden",
    width: "100%",
  },
  requestMessage: {
    borderCurve: "continuous",
    borderRadius: Radii.lg,
    borderWidth: 1,
    gap: Spacing.sm,
    padding: Spacing.lg,
  },
  scrollContent: {
    gap: Spacing.lg,
    padding: Spacing.lg,
  },
  smallGutters: { padding: Spacing.sm },
  timer: {
    marginBottom: Spacing.xs,
    textAlign: "center",
  },
  widePopup: { maxWidth: 620 },
});
