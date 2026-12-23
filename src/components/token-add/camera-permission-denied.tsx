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

export type CameraPermissionDeniedProps = {
  onOpenSettings: () => void;
};

export function CameraPermissionDenied({
  onOpenSettings,
}: CameraPermissionDeniedProps) {
  const { t } = useLingui();
  const largeText = useWindowDimensions().fontScale > MAX_INLINE_FONT_SCALE;

  return (
    <View style={styles.permissionContainer}>
      <View style={styles.permissionIcon}>
        <QRCodeViewfinderIcon />
      </View>
      <ThemedText
        accessibilityRole="header"
        style={styles.permissionText}
        fontWeight="bold"
        fontSize={Typography.fontSize18}
      >
        <Trans>Camera access is turned off</Trans>
      </ThemedText>
      <ThemedText
        style={styles.permissionBody}
        fontSize={Typography.fontSize14}
      >
        <Trans>Enable camera access in Settings to scan QR codes.</Trans>
      </ThemedText>
      <View style={[styles.permissionButtonWrapper, largeText && styles.wide]}>
        <Host matchContents={{ vertical: true }} colorScheme="dark">
          <Button
            onPress={onOpenSettings}
            modifiers={[
              controlSize(largeText ? "regular" : "large"),
              buttonStyle(isLiquidGlassAvailable() ? "glass" : "bordered"),
              defaultMinSize({ minHeight: 48 }),
            ]}
          >
            <Row alignment="center" spacing={6}>
              <Spacer flexible />
              <Text textStyle={ANDROID_TEXT_STYLE}>{t`Open Settings`}</Text>
              <Spacer flexible />
            </Row>
          </Button>
        </Host>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  permissionBody: {
    color: StaticColors.grey,
    lineHeight: 18,
    marginBottom: Spacing.md,
    maxWidth: 280,
    textAlign: "center",
  },
  permissionButtonWrapper: {
    maxWidth: "100%",
    width: 240,
  },
  permissionContainer: {
    alignItems: "center",
    backgroundColor: StaticColors.black,
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  permissionIcon: {
    marginBottom: Spacing.md,
  },
  permissionText: {
    color: StaticColors.white,
    marginBottom: Spacing.sm,
    textAlign: "center",
  },
  wide: { width: "100%" },
});
