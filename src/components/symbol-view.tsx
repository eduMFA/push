import { SymbolView as ExpoSymbol, type SymbolViewProps } from "expo-symbols";
import { Platform, StyleSheet, useWindowDimensions } from "react-native";

export function SymbolView({ size = 24, style, ...props }: SymbolViewProps) {
  const { fontScale } = useWindowDimensions();
  // Expo renders Android symbols as scalable text inside a fixed-size square.
  // Keep the glyph inside its box without changing the scale of nearby labels.
  const glyphSize = Platform.OS === "android" ? size / fontScale : size;
  return (
    <ExpoSymbol
      aria-hidden
      {...props}
      size={glyphSize}
      style={[styles.center, { height: size, width: size }, style]}
    />
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
});
