import { ThemedText } from "@/components/themed-text";
import { Radii, Spacing, StaticColors, Typography } from "@/constants/theme";
import { Trans } from "@lingui/react/macro";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

const scanHintBackgroundColor = "rgba(0, 0, 0, 0.62)";
const scanOverlayBackgroundColor = "rgba(0, 0, 0, 0.34)";
const scanWindowBorderColor = "rgba(255, 255, 255, 0.38)";
const scanWindowBackgroundColor = "rgba(0, 0, 0, 0.08)";

export function ScannerOverlay({ showHint = true }: { showHint?: boolean }) {
  const [size, setSize] = useState(0);
  return (
    <View
      pointerEvents="none"
      style={styles.scanOverlay}
      onLayout={({ nativeEvent: { layout } }) => {
        setSize(
          Math.max(
            0,
            Math.min(
              layout.width * 0.65,
              layout.height - (showHint ? 100 : 32),
              240,
            ),
          ),
        );
      }}
    >
      <View style={styles.scanDim} />
      <View
        style={[
          styles.scanWindow,
          showHint && styles.scanWindowWithHint,
          { width: size, height: size },
        ]}
      >
        <View style={[styles.scanCorner, styles.scanCornerTopLeft]} />
        <View style={[styles.scanCorner, styles.scanCornerTopRight]} />
        <View style={[styles.scanCorner, styles.scanCornerBottomLeft]} />
        <View style={[styles.scanCorner, styles.scanCornerBottomRight]} />
      </View>
      {showHint &&
        (isLiquidGlassAvailable() ? (
          <GlassView
            colorScheme="dark"
            glassEffectStyle="regular"
            style={styles.scanHint}
            tintColor="rgba(0, 0, 0, 0.35)"
          >
            <ScanHintText />
          </GlassView>
        ) : (
          <View style={[styles.scanHint, styles.scanHintFallback]}>
            <ScanHintText />
          </View>
        ))}
    </View>
  );
}

function ScanHintText() {
  return (
    <ThemedText
      fontSize={Typography.fontSize14}
      fontWeight="semiBold"
      style={styles.scanHintText}
    >
      <Trans>Place the QR code inside the frame</Trans>
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  scanCorner: {
    borderColor: StaticColors.white,
    height: 42,
    position: "absolute",
    width: 42,
  },
  scanCornerBottomLeft: {
    borderBottomLeftRadius: Radii.lg,
    borderBottomWidth: 5,
    borderLeftWidth: 5,
    bottom: -1,
    left: -1,
  },
  scanCornerBottomRight: {
    borderBottomRightRadius: Radii.lg,
    borderBottomWidth: 5,
    borderRightWidth: 5,
    bottom: -1,
    right: -1,
  },
  scanCornerTopLeft: {
    borderLeftWidth: 5,
    borderTopLeftRadius: Radii.lg,
    borderTopWidth: 5,
    left: -1,
    top: -1,
  },
  scanCornerTopRight: {
    borderRightWidth: 5,
    borderTopRightRadius: Radii.lg,
    borderTopWidth: 5,
    right: -1,
    top: -1,
  },
  scanDim: {
    backgroundColor: scanOverlayBackgroundColor,
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
  scanHint: {
    alignItems: "center",
    borderRadius: Radii.pill,
    bottom: Spacing.lg,
    left: Spacing.md,
    minHeight: 34,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    position: "absolute",
    right: Spacing.md,
  },
  scanHintFallback: {
    backgroundColor: scanHintBackgroundColor,
  },
  scanHintText: {
    color: StaticColors.white,
    lineHeight: 20,
    textAlign: "center",
  },
  scanOverlay: {
    alignItems: "center",
    bottom: 0,
    justifyContent: "center",
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
  scanWindow: {
    backgroundColor: scanWindowBackgroundColor,
    borderColor: scanWindowBorderColor,
    borderRadius: Radii.xl,
    borderWidth: 1,
  },
  scanWindowWithHint: {
    marginBottom: 36,
  },
});
