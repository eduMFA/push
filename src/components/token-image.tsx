import { SymbolView } from "@/components/symbol-view";
import { Image } from "expo-image";
import { useState } from "react";
import { StyleSheet, View, ViewStyle } from "react-native";
import SquircleView from "react-native-fast-squircle";

import { Spacing, Typography } from "@/constants/theme";
import { tokenColors, tokenIcons } from "@/constants/token-appearance";
import { useAccessibility } from "@/hooks/use-accessibility";
import { useTheme } from "@/hooks/use-theme";
import {
  getTokenAppearance,
  type TokenAppearance,
} from "@/types/token-appearance";
import { ThemedText } from "./themed-text";

function getInitials(label?: string | null) {
  const source = label?.trim();

  if (!source) {
    return "?";
  }

  const words = source.split(/\s+/).filter(Boolean);
  const initials =
    words.length === 1
      ? words[0].slice(0, 2)
      : `${words[0][0]}${words[words.length - 1][0]}`;

  return initials.toUpperCase();
}

export function TokenImage({
  imageUrl,
  appearance,
  label,
  size,
  style,
  animated,
}: {
  imageUrl?: string | null;
  appearance?: TokenAppearance;
  label?: string | null;
  size?: "small" | "medium" | "large" | "xlarge";
  style?: ViewStyle;
  animated?: boolean;
}) {
  const theme = useTheme();
  const { reduceMotion } = useAccessibility();
  const { type, color, icon } = getTokenAppearance(appearance, imageUrl);
  const { background, foreground } = tokenColors[color];
  const imageUri = type === "image" ? imageUrl : undefined;
  const [failedUri, setFailedUri] = useState<string>();
  const visibleImageUri = imageUri && imageUri !== failedUri ? imageUri : null;
  const [isLoading, setIsLoading] = useState(false);
  const imageSize = (() => {
    switch (size) {
      case "small":
        return styles.imageSizeSmall;
      case "large":
        return styles.imageSizeLarge;
      case "xlarge":
        return styles.imageSizeExtraLarge;
      case "medium":
      default:
        return styles.imageSizeMedium;
    }
  })();
  const imageStyles = [styles.profileImage, imageSize];
  const initialsFontSize = (() => {
    switch (size) {
      case "small":
        return Typography.fontSize14;
      case "large":
        return Typography.fontSize32;
      case "xlarge":
        return Typography.fontSize42;
      case "medium":
      default:
        return Typography.fontSize20;
    }
  })();

  const placeholder = (
    <View
      aria-hidden
      style={[
        imageStyles,
        styles.fallbackImage,
        { backgroundColor: background },
      ]}
    >
      {type === "icon" ? (
        <SymbolView
          name={tokenIcons[icon].symbol}
          size={Math.round(imageSize.width * 0.55)}
          tintColor={foreground}
        />
      ) : (
        <ThemedText
          adjustsFontSizeToFit
          numberOfLines={1}
          fontSize={initialsFontSize}
          fontWeight="bold"
          style={{ color: foreground }}
        >
          {getInitials(label)}
        </ThemedText>
      )}
    </View>
  );

  return (
    <SquircleView
      aria-hidden
      style={[
        imageSize,
        styles.imageContainer,
        style,
        { borderColor: theme.border },
      ]}
      cornerSmoothing={0.7}
    >
      {visibleImageUri ? (
        <Image
          source={{ uri: visibleImageUri }}
          recyclingKey={visibleImageUri}
          style={imageStyles}
          transition={animated && isLoading && !reduceMotion ? 300 : 0}
          onLoadStart={() => setIsLoading(true)}
          onLoadEnd={() => setIsLoading(false)}
          onError={() => setFailedUri(visibleImageUri)}
        />
      ) : (
        placeholder
      )}
    </SquircleView>
  );
}

const styles = StyleSheet.create({
  fallbackImage: {
    alignItems: "center",
    justifyContent: "center",
  },
  imageContainer: {
    borderWidth: 1,
    marginRight: Spacing.md,
    overflow: "hidden",
  },
  imageSizeExtraLarge: {
    borderRadius: 50,
    height: 200,
    width: 200,
  },
  imageSizeLarge: {
    borderRadius: 20,
    height: 96,
    width: 96,
  },
  imageSizeMedium: {
    borderRadius: 15,
    height: 60,
    width: 60,
  },
  imageSizeSmall: {
    borderRadius: 10,
    height: 42,
    width: 42,
  },
  profileImage: {
    height: 70,
    width: 50,
    ...StyleSheet.absoluteFill,
  },
});
