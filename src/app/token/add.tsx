import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { CameraPermissionSplash } from "@/components/token-add/camera-permission-splash";
import QRCodeScanner from "@/components/token-add/qr-code-scanner";
import { UploadQRCodeButton } from "@/components/token-add/upload-qr-code-button";
import {
  MAX_INLINE_FONT_SCALE,
  getResponsiveScale,
  Radii,
  readableContent,
  Spacing,
  Typography,
} from "@/constants/theme";
import { useAccessibility } from "@/hooks/use-accessibility";
import { useHandleTokenUri } from "@/hooks/use-handle-token-uri";
import { useTheme } from "@/hooks/use-theme";
import ArrowBackSymbol from "@expo/material-symbols/arrow_back.xml";
import { Trans, useLingui } from "@lingui/react/macro";
import * as Camera from "expo-camera";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Stack, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AppState,
  type LayoutChangeEvent,
  Platform,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

export default function AddToken() {
  const router = useRouter();
  const { t } = useLingui();
  const { reduceTransparency } = useAccessibility();
  const handleTokenUri = useHandleTokenUri();
  const [permission, requestPermission, getPermission] =
    Camera.useCameraPermissions({});
  const [isRequestingPermission, setIsRequestingPermission] = useState(false);
  const theme = useTheme();
  const { fontScale, height, width } = useWindowDimensions();
  const { bottom, top, left, right } = useSafeAreaInsets();
  const [contentSize, setContentSize] = useState({
    height: height - top - bottom,
    width,
  });
  const layoutScale = getResponsiveScale(contentSize.width, contentSize.height);
  const uploadButtonSize =
    layoutScale < 0.95 || contentSize.width >= 600 ? "compact" : "expanded";
  const shortSheet = contentSize.height < 520;
  const sideBySide =
    shortSheet &&
    contentSize.width - left - right >= 560 &&
    fontScale <= MAX_INLINE_FONT_SCALE;
  const contentGap = shortSheet
    ? Spacing.sm
    : Spacing.lg + Spacing.sm * layoutScale;
  const contentTopPadding =
    Platform.OS === "ios" && !shortSheet ? 56 + Spacing.md : Spacing.md;
  const borderColor = theme.border;
  const transparentColor = theme.transparent;
  const tabBarBackgroundColor = theme.background;
  const headerStyle = useMemo(
    () => ({
      backgroundColor:
        Platform.OS === "ios" ? transparentColor : tabBarBackgroundColor,
    }),
    [tabBarBackgroundColor, transparentColor],
  );

  const handleQRCodeScanned = async (
    result: Camera.BarcodeScanningResult | null,
  ) => {
    router.back();
    const uri = result?.data ?? null;
    void handleTokenUri(uri);
  };

  const handleRequestPermission = async () => {
    setIsRequestingPermission(true);
    try {
      await requestPermission();
    } finally {
      setIsRequestingPermission(false);
    }
  };

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void getPermission();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [getPermission]);

  const shouldShowPermissionSplash =
    !permission?.granted && (permission?.canAskAgain ?? true);

  const handleContentLayout = useCallback((event: LayoutChangeEvent) => {
    const { height: contentHeight, width: contentWidth } =
      event.nativeEvent.layout;

    setContentSize((currentSize) => {
      if (
        currentSize.height === contentHeight &&
        currentSize.width === contentWidth
      ) {
        return currentSize;
      }

      return { height: contentHeight, width: contentWidth };
    });
  }, []);

  const title = (
    <View collapsable={false}>
      <ThemedText
        fontWeight="bold"
        dynamicTypeRamp="title1"
        fontSize={Typography.fontSize28 * layoutScale}
        accessibilityRole="header"
        style={styles.title}
      >
        <Trans>Pair new Push Token</Trans>
      </ThemedText>
    </View>
  );

  const content = (
    <SafeAreaView
      edges={
        shortSheet
          ? ["bottom", "left", "right", "top"]
          : ["bottom", "left", "right"]
      }
      style={styles.safeArea}
    >
      <ScrollView
        alwaysBounceVertical={false}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={[
          readableContent,
          styles.container,
          fontScale > MAX_INLINE_FONT_SCALE && styles.smallGutters,
          sideBySide && styles.columns,
          {
            gap: sideBySide ? Spacing.xl : contentGap,
            paddingTop: contentTopPadding,
          },
        ]}
      >
        {!sideBySide && title}
        <View style={[styles.scanner, sideBySide && styles.scannerColumn]}>
          {shouldShowPermissionSplash ? (
            <CameraPermissionSplash
              disabled={isRequestingPermission}
              onContinue={() => {
                void handleRequestPermission();
              }}
            />
          ) : (
            <QRCodeScanner
              permission={permission}
              onQRCodeScanned={handleQRCodeScanned}
            />
          )}
        </View>
        <View style={sideBySide ? styles.actionsColumn : { gap: contentGap }}>
          {sideBySide ? (
            title
          ) : (
            <View style={[styles.splitter, { gap: Spacing.lg * layoutScale }]}>
              <View
                style={[styles.splitterLine, { backgroundColor: borderColor }]}
              />
              <ThemedText
                themeColor="textSecondary"
                fontSize={Typography.fontSize16 * layoutScale}
                fontWeight="bold"
              >
                <Trans>OR</Trans>
              </ThemedText>
              <View
                style={[styles.splitterLine, { backgroundColor: borderColor }]}
              />
            </View>
          )}
          <UploadQRCodeButton
            onQRCodeScanned={handleQRCodeScanned}
            size={uploadButtonSize}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );

  return (
    <>
      <Stack.Header style={headerStyle} />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button
          accessibilityLabel={t`Close`}
          icon={process.env.EXPO_OS === "ios" ? "xmark" : ArrowBackSymbol}
          onPress={() => router.back()}
        />
      </Stack.Toolbar>
      <ThemedView
        onLayout={handleContentLayout}
        style={styles.sheet}
        type={
          isLiquidGlassAvailable() && !reduceTransparency
            ? "transparent"
            : "background"
        }
      >
        {content}
      </ThemedView>
    </>
  );
}

const styles = StyleSheet.create({
  actionsColumn: { flex: 1, gap: Spacing.xl, justifyContent: "center" },
  columns: { flexDirection: "row" },
  container: {
    flexGrow: 1,
    paddingBottom: Spacing.lg,
    paddingHorizontal: Spacing.xl,
  },
  safeArea: {
    flex: 1,
  },
  scanner: {
    borderRadius: Radii.xl,
    flexGrow: 1,
    minHeight: 248,
    overflow: "hidden",
    width: "100%",
  },
  scannerColumn: { flexBasis: 0 },
  sheet: {
    flex: 1,
  },
  smallGutters: { paddingHorizontal: Spacing.md },
  splitter: {
    alignItems: "center",
    flexDirection: "row",
  },
  splitterLine: {
    flex: 1,
    height: 1,
  },
  title: {
    textAlign: "center",
  },
});
