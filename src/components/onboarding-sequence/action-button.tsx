import { SymbolView } from "@/components/symbol-view";
import { ThemedText } from "@/components/themed-text";
import { Radii, Spacing, Typography } from "@/constants/theme";
import { useAccessibility } from "@/hooks/use-accessibility";
import { useTheme } from "@/hooks/use-theme";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  type ColorValue,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import type { IconName } from "@/types/onboarding";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type ActionButtonProps = {
  accentColor: string;
  icon: IconName;
  isLoading?: boolean;
  label: string;
  onPress: () => void;
  scale?: number;
  variant?: "neutral" | "primary" | "secondary";
};

export function ActionButton({
  accentColor,
  icon,
  isLoading = false,
  label,
  onPress,
  scale = 1,
  variant = "primary",
}: ActionButtonProps) {
  const theme = useTheme();
  const { reduceMotion } = useAccessibility();
  const isPrimary = variant === "primary";
  const isNeutral = variant === "neutral";
  const foregroundColor: ColorValue = isPrimary
    ? theme.textOnBranding
    : theme.text;
  const pressScale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));
  const handlePressIn = () => {
    pressScale.set(withTiming(0.98, { duration: 90 }));
  };
  const handlePressOut = () => {
    pressScale.set(withTiming(1, { duration: 120 }));
  };

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: isLoading, disabled: isLoading }}
      disabled={isLoading}
      onPress={onPress}
      onPressIn={reduceMotion ? undefined : handlePressIn}
      onPressOut={reduceMotion ? undefined : handlePressOut}
      style={[
        styles.actionButton,
        {
          backgroundColor: isPrimary ? accentColor : theme.transparent,
          borderColor: isNeutral ? theme.border : accentColor,
          minHeight: Math.max(48, 56 * scale),
          paddingHorizontal: Spacing.lg * scale,
        },
        !reduceMotion && animatedStyle,
      ]}
    >
      {isLoading && !reduceMotion ? (
        <ActivityIndicator color={foregroundColor} />
      ) : (
        <SymbolView name={icon} size={18 * scale} tintColor={foregroundColor} />
      )}
      <ThemedText
        fontSize={Typography.fontSize16 * scale}
        fontWeight="semiBold"
        style={[
          styles.actionLabel,
          {
            color: foregroundColor,
            lineHeight: Typography.fontSize16 * scale * 1.25,
          },
        ]}
      >
        {label}
      </ThemedText>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  actionButton: {
    alignItems: "center",
    borderCurve: "continuous",
    borderRadius: Radii.xl,
    borderWidth: 1,
    flexDirection: "row",
    gap: Spacing.sm,
    justifyContent: "center",
    paddingVertical: Spacing.sm,
  },
  actionLabel: {
    flexShrink: 1,
    textAlign: "center",
  },
});
