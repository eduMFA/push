import {
  MAX_INLINE_FONT_SCALE,
  Radii,
  Spacing,
  Typography,
} from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { SymbolView } from "@/components/symbol-view";
import type { AndroidSymbol, SFSymbol } from "expo-symbols";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { ThemedText } from "./themed-text";

type SettingsRowProps = {
  detail?: string;
  icon: { android: AndroidSymbol; ios: SFSymbol };
  label: string;
  onPress?: () => void;
  trailing?: ReactNode;
};

export function SettingsRow({
  detail,
  icon,
  label,
  onPress,
  trailing,
}: SettingsRowProps) {
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale > MAX_INLINE_FONT_SCALE;
  const stacked = largeText && !!trailing;
  const rowStyle = [
    styles.row,
    largeText && styles.smallGutters,
    stacked && styles.stacked,
  ];
  const iconView = (
    <SymbolView name={icon} size={22} tintColor={theme.textSecondary} />
  );
  const content = (
    <>
      {largeText ? null : process.env.EXPO_OS === "ios" ? (
        <View
          style={[
            styles.iosIconContainer,
            {
              backgroundColor: theme.fill,
              borderColor: theme.border,
            },
          ]}
        >
          {iconView}
        </View>
      ) : (
        iconView
      )}
      <View style={[styles.copy, !stacked && styles.inlineCopy]}>
        <ThemedText fontSize={Typography.fontSize16}>{label}</ThemedText>
        {detail ? (
          <ThemedText
            fontSize={Typography.fontSize12}
            themeColor="textSecondary"
          >
            {detail}
          </ThemedText>
        ) : null}
      </View>
      {trailing ??
        (onPress ? (
          <SymbolView
            name={{ android: "chevron_right", ios: "chevron.right" }}
            size={14}
            tintColor={theme.textSecondary}
          />
        ) : null)}
    </>
  );

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={detail ? { text: detail } : undefined}
        onPress={onPress}
        style={({ pressed }) => [rowStyle, pressed && styles.pressed]}
      >
        {content}
      </Pressable>
    );
  }

  return <View style={rowStyle}>{content}</View>;
}

const styles = StyleSheet.create({
  copy: {
    gap: Spacing.xxs,
  },
  inlineCopy: { flex: 1 },
  iosIconContainer: {
    alignItems: "center",
    borderCurve: "continuous",
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    boxShadow: "0 1px 2px rgba(0, 0, 0, 0.16)",
    height: 32,
    justifyContent: "center",
    width: 32,
  },
  pressed: {
    opacity: 0.55,
  },
  row: {
    alignItems: "center",
    borderCurve: "continuous",
    borderRadius: Radii.lg,
    flexDirection: "row",
    gap: Spacing.md,
    minHeight: 58,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  smallGutters: { paddingHorizontal: Spacing.sm },
  stacked: { alignItems: "flex-start", flexDirection: "column" },
});
