import { ThemedText } from "@/components/themed-text";
import {
  MAX_INLINE_FONT_SCALE,
  Spacing,
  StaticColors,
  Typography,
} from "@/constants/theme";
import { Button, Host, Row, Spacer, Text } from "@expo/ui";
import { defaultMinSize } from "@expo/ui/jetpack-compose/modifiers";
import { buttonStyle, controlSize } from "@expo/ui/swift-ui/modifiers";
import { Trans, useLingui } from "@lingui/react/macro";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import { QRCodeViewfinderIcon } from "./qr-code-viewfinder-icon";

const ANDROID_TEXT_STYLE = Platform.select({
  android: { fontSize: 18 },
});

export type CameraPermissionSplashProps = {
  disabled: boolean;
  onContinue: () => void;
};

export function CameraPermissionSplash({
  disabled,
  onContinue,
}: CameraPermissionSplashProps) {
  const { t } = useLingui();
  const largeText = useWindowDimensions().fontScale > MAX_INLINE_FONT_SCALE;

  return (
    <View style={styles.permissionSplash}>
      <View style={styles.permissionIcon}>
        <QRCodeViewfinderIcon />
      </View>
      <ThemedText
        accessibilityRole="header"
        fontWeight="bold"
        fontSize={Typography.fontSize18}
        style={styles.permissionTitle}
      >
        <Trans>Allow camera access</Trans>
      </ThemedText>
      <ThemedText
        fontSize={Typography.fontSize14}
        style={styles.permissionText}
      >
        <Trans>Use your camera to scan a QR code.</Trans>
      </ThemedText>
      <View style={[styles.permissionButtonWrapper, largeText && styles.wide]}>
        <Host matchContents={{ vertical: true }} colorScheme="dark">
          <Button
            onPress={onContinue}
            disabled={disabled}
            modifiers={[
              controlSize(largeText ? "regular" : "large"),
              buttonStyle(isLiquidGlassAvailable() ? "glass" : "bordered"),
              defaultMinSize({ minHeight: 48 }),
            ]}
          >
            <Row alignment="center" spacing={6}>
              <Spacer flexible />
              <Text textStyle={ANDROID_TEXT_STYLE}>{t`Continue`}</Text>
              <Spacer flexible />
            </Row>
          </Button>
        </Host>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  permissionButtonWrapper: {
    maxWidth: "100%",
    width: 240,
  },
  permissionIcon: {
    marginBottom: Spacing.md,
  },
  permissionSplash: {
    alignItems: "center",
    backgroundColor: StaticColors.black,
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  permissionText: {
    color: StaticColors.grey,
    lineHeight: 18,
    marginBottom: Spacing.md,
    maxWidth: 280,
    textAlign: "center",
  },
  permissionTitle: {
    color: StaticColors.white,
    marginBottom: Spacing.sm,
    textAlign: "center",
  },
  wide: { width: "100%" },
});
