import { SymbolView } from "@/components/symbol-view";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import {
  MAX_INLINE_FONT_SCALE,
  Radii,
  Spacing,
  Typography,
} from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import AddSymbol from "@expo/material-symbols/add.xml";
import { Button, Text as ExpoText, Host, Icon, Row } from "@expo/ui";
import {
  accessibilityLabel,
  buttonStyle,
  controlSize,
  foregroundStyle,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { Trans, useLingui } from "@lingui/react/macro";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import {
  Platform,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export function EmptyTokenList({
  dismissKeyboard,
  showAddButton,
  onAddToken,
}: {
  dismissKeyboard: () => void;
  showAddButton: boolean;
  onAddToken: () => void;
}) {
  const { width, height, fontScale } = useWindowDimensions();
  const theme = useTheme();
  const largeText = fontScale > MAX_INLINE_FONT_SCALE;
  const { left, right, bottom } = useSafeAreaInsets();
  const { t } = useLingui();
  const gutter = largeText ? Spacing.md : Spacing.xl;
  const buttonWidth = Math.min(
    largeText ? 480 : 320,
    width - left - right - gutter * 2,
  );

  return (
    <ScrollView
      alwaysBounceVertical={false}
      centerContent
      contentInsetAdjustmentBehavior="automatic"
      onTouchStart={dismissKeyboard}
      contentContainerStyle={[
        styles.noTokenContainer,
        {
          paddingLeft: left + gutter,
          paddingRight: right + gutter,
          paddingBottom: bottom + Spacing.xl,
        },
      ]}
    >
      {height >= 440 && !largeText && (
        <ThemedView type="backgroundSecondary" style={styles.noTokenIcon}>
          <SymbolView
            name={{ ios: "lock.shield", android: "shield_lock" }}
            size={36}
            tintColor={theme.textSecondary}
          />
        </ThemedView>
      )}
      <ThemedText
        accessibilityRole="header"
        fontSize={Typography.fontSize24}
        fontWeight="semiBold"
        style={styles.noTokenTitle}
      >
        <Trans>No tokens yet</Trans>
      </ThemedText>
      <ThemedText
        fontSize={Typography.fontSize16}
        fontWeight="light"
        style={[styles.noTokenDescription, largeText && styles.wide]}
        themeColor="textSecondary"
      >
        <Trans>
          Add your first eduMFA Push token to approve sign-ins securely from
          this device.
        </Trans>
      </ThemedText>
      {showAddButton && (
        <Host
          matchContents={{ vertical: true }}
          style={[styles.noTokenButton, { width: buttonWidth }]}
        >
          <Button
            modifiers={[
              accessibilityLabel(t`Add token`),
              controlSize(largeText ? "regular" : "large"),
              tint(theme.branding),
              buttonStyle(
                isLiquidGlassAvailable()
                  ? "glassProminent"
                  : "borderedProminent",
              ),
            ]}
            onPress={onAddToken}
            style={{ width: buttonWidth }}
          >
            <Row
              alignment="center"
              spacing={6}
              modifiers={[foregroundStyle(theme.textOnBranding)]}
            >
              {!largeText && (
                <Icon
                  name={Icon.select({
                    ios: "plus",
                    android: AddSymbol,
                  })}
                />
              )}
              <ExpoText>{t`Add token`}</ExpoText>
            </Row>
          </Button>
        </Host>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  noTokenButton: {
    marginTop: Spacing.xl,
  },
  noTokenContainer: {
    alignItems: "center",
    flexGrow: Platform.OS === "ios" ? 0 : 1,
    justifyContent: "center",
    padding: Spacing.xl,
  },
  noTokenDescription: {
    lineHeight: Typography.fontSize16 * 1.4,
    maxWidth: 320,
    textAlign: "center",
  },
  noTokenIcon: {
    alignItems: "center",
    borderRadius: Radii.pill,
    height: 80,
    justifyContent: "center",
    marginBottom: Spacing.xl,
    width: 80,
  },
  noTokenTitle: {
    lineHeight: Typography.fontSize24 * 1.2,
    marginBottom: Spacing.sm,
    textAlign: "center",
  },
  wide: { maxWidth: 520 },
});
