import { MAX_INLINE_FONT_SCALE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import QRCodeScannerSymbol from "@expo/material-symbols/qr_code_scanner.xml";
import { Button, Host, Icon, Row, Spacer, Text } from "@expo/ui";
import { defaultMinSize } from "@expo/ui/jetpack-compose/modifiers";
import {
  accessibilityLabel,
  buttonStyle,
  controlSize,
  foregroundStyle,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { useLingui } from "@lingui/react/macro";
import * as Camera from "expo-camera";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import * as ImagePicker from "expo-image-picker";
import { Platform, useWindowDimensions } from "react-native";

const ANDROID_EXPANDED_TEXT_STYLE = Platform.select({
  android: { fontSize: 20 },
});
const ANDROID_COMPACT_TEXT_STYLE = Platform.select({
  android: { fontSize: 16 },
});

export type UploadQRCodeButtonProps = {
  onQRCodeScanned: (result: Camera.BarcodeScanningResult | null) => void;
  size?: "compact" | "expanded";
};

export async function pickAndScanQRCode(
  onQRCodeScanned: UploadQRCodeButtonProps["onQRCodeScanned"],
) {
  const pickerResult = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
  });

  if (pickerResult.canceled || pickerResult.assets.length === 0) {
    return;
  }

  const scannedBarcodes = await Camera.scanFromURLAsync(
    pickerResult.assets[0].uri || "",
    ["qr"],
  );

  onQRCodeScanned(scannedBarcodes.length > 0 ? scannedBarcodes[0] : null);
}

export function UploadQRCodeButton({
  onQRCodeScanned,
  size = "expanded",
}: UploadQRCodeButtonProps) {
  const { t } = useLingui();
  const theme = useTheme();
  const largeText = useWindowDimensions().fontScale > MAX_INLINE_FONT_SCALE;
  const isCompact = size === "compact";

  return (
    <Host matchContents={{ vertical: true }}>
      <Button
        onPress={() => {
          void pickAndScanQRCode(onQRCodeScanned);
        }}
        modifiers={[
          accessibilityLabel(t`Upload QR Code`),
          controlSize(largeText ? "regular" : "large"),
          tint(theme.branding),
          buttonStyle(
            isLiquidGlassAvailable() ? "glassProminent" : "borderedProminent",
          ),
          defaultMinSize({ minHeight: isCompact ? 56 : 100 }),
        ]}
      >
        <Row
          alignment="center"
          spacing={6}
          modifiers={[foregroundStyle(theme.textOnBranding)]}
        >
          <Spacer flexible />
          {!largeText && (
            <Icon
              name={Icon.select({
                ios: "qrcode.viewfinder",
                android: QRCodeScannerSymbol,
              })}
            />
          )}
          <Text
            textStyle={
              isCompact
                ? ANDROID_COMPACT_TEXT_STYLE
                : ANDROID_EXPANDED_TEXT_STYLE
            }
          >
            {t`Upload QR Code`}
          </Text>
          <Spacer flexible />
        </Row>
      </Button>
    </Host>
  );
}
