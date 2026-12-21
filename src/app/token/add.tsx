import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { CameraPermissionSplash } from "@/components/token-add/camera-permission-splash";
import QRCodeScanner from "@/components/token-add/qr-code-scanner";
import { UploadQRCodeButton } from "@/components/token-add/upload-qr-code-button";
import {
  getResponsiveScale,
  Radii,
  Spacing,
  Typography,
} from "@/constants/theme";
import { useHandleTokenUri } from "@/hooks/use-handle-token-uri";
import { useTheme } from "@/hooks/use-theme";
import ArrowBackSymbol from "@expo/material-symbols/arrow_back.xml";
import { Trans } from "@lingui/react/macro";
import * as Camera from "expo-camera";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Stack, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AppState,
  Platform,
  type LayoutChangeEvent,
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
  const handleTokenUri = useHandleTokenUri();
  const [permission, requestPermission, getPermission] =
    Camera.useCameraPermissions({});
  const [isRequestingPermission, setIsRequestingPermission] = useState(false);
  const theme = useTheme();
  const { height, width } = useWindowDimensions();
  const { bottom, top } = useSafeAreaInsets();
  const [contentSize, setContentSize] = useState({
    height: height - top - bottom,
    width,
  });
  const layoutScale = getResponsiveScale(contentSize.width, contentSize.height);
  const isCompactLandscape =
    contentSize.width > contentSize.height && contentSize.height < 500;
  const [bodySize, setBodySize] = useState({ width: 0, height: 0 });
  const [actionsHeight, setActionsHeight] = useState(100);
  const isHorizontal = isCompactLandscape || bodySize.width >= 560;
  const actionsWidth = isHorizontal
    ? Math.min(bodySize.width * 0.44, isCompactLandscape ? 320 : 260)
    : Math.min(bodySize.width, 360);
  const scannerSize = Math.max(
    0,
    Math.min(
      isCompactLandscape ? 280 : 440,
      bodySize.width - (isHorizontal ? actionsWidth + Spacing.xl : 0),
      bodySize.height - (isHorizontal ? 0 : actionsHeight + Spacing.xl),
    ),
  );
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

  const content = (
    <SafeAreaView edges={["bottom", "left", "right"]} style={styles.safeArea}>
      <View style={styles.container}>
        {!isCompactLandscape && (
          <ThemedText
            fontWeight="bold"
            fontSize={Typography.fontSize24 * layoutScale}
            maxFontSizeMultiplier={1.15}
            style={styles.title}
          >
            <Trans>Pair new Push Token</Trans>
          </ThemedText>
        )}
        <View
          style={styles.body}
          onLayout={({ nativeEvent: { layout } }) => {
            setBodySize({ width: layout.width, height: layout.height });
          }}
        >
          <View
            style={[
              styles.pairingGroup,
              isHorizontal && styles.horizontalGroup,
            ]}
          >
            <View
              style={[
                styles.scanner,
                { width: scannerSize, height: scannerSize },
              ]}
            >
              {shouldShowPermissionSplash ? (
                <CameraPermissionSplash
                  disabled={isRequestingPermission}
                  onContinue={() => {
                    void handleRequestPermission();
                  }}
                />
              ) : (
                <QRCodeScanner
                  showHint={!isCompactLandscape}
                  permission={permission}
                  onQRCodeScanned={handleQRCodeScanned}
                />
              )}
            </View>
            <View
              onLayout={({ nativeEvent: { layout } }) => {
                setActionsHeight(layout.height);
              }}
              style={[
                styles.actions,
                { width: actionsWidth },
                isCompactLandscape && styles.landscapeActions,
              ]}
            >
              {isCompactLandscape && (
                <View style={styles.landscapeCopy}>
                  <ThemedText
                    fontWeight="bold"
                    fontSize={Typography.fontSize24}
                    maxFontSizeMultiplier={1.15}
                  >
                    <Trans>Pair new Push Token</Trans>
                  </ThemedText>
                  <ThemedText
                    themeColor="textSecondary"
                    maxFontSizeMultiplier={1.15}
                  >
                    <Trans>Place the QR code inside the frame</Trans>
                  </ThemedText>
                </View>
              )}
              {!isCompactLandscape && (
                <View style={styles.splitter}>
                  <View
                    style={[
                      styles.splitterLine,
                      { backgroundColor: borderColor },
                    ]}
                  />
                  <ThemedText
                    themeColor="textSecondary"
                    fontSize={Typography.fontSize14}
                  >
                    <Trans>OR</Trans>
                  </ThemedText>
                  <View
                    style={[
                      styles.splitterLine,
                      { backgroundColor: borderColor },
                    ]}
                  />
                </View>
              )}
              <UploadQRCodeButton
                onQRCodeScanned={handleQRCodeScanned}
                size="compact"
              />
            </View>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );

  return (
    <>
      <Stack.Header style={headerStyle} />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button
          icon={process.env.EXPO_OS === "ios" ? "xmark" : ArrowBackSymbol}
          onPress={() => router.back()}
        />
      </Stack.Toolbar>
      <ThemedView
        onLayout={handleContentLayout}
        style={styles.sheet}
        type={isLiquidGlassAvailable() ? "transparent" : "background"}
      >
        {content}
      </ThemedView>
    </>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: Spacing.md,
  },
  body: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    minHeight: 0,
  },
  container: {
    alignSelf: "center",
    flex: 1,
    gap: Spacing.md,
    maxWidth: 720,
    padding: Spacing.lg,
    width: "100%",
  },
  horizontalGroup: {
    alignItems: "center",
    flexDirection: "row",
  },
  landscapeActions: {
    gap: Spacing.xl,
  },
  landscapeCopy: {
    gap: Spacing.md,
  },
  pairingGroup: {
    alignItems: "center",
    gap: Spacing.xl,
  },
  safeArea: {
    flex: 1,
  },
  scanner: {
    borderRadius: Radii.xl,
    overflow: "hidden",
  },
  sheet: {
    flex: 1,
  },
  splitter: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.md,
  },
  splitterLine: {
    flex: 1,
    height: 1,
  },
  title: {
    textAlign: "center",
  },
});
