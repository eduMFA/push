import { useFonts } from "expo-font";
import { Inter_300Light } from "@expo-google-fonts/inter/300Light";
import { Inter_300Light_Italic } from "@expo-google-fonts/inter/300Light_Italic";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_500Medium_Italic } from "@expo-google-fonts/inter/500Medium_Italic";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_600SemiBold_Italic } from "@expo-google-fonts/inter/600SemiBold_Italic";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { Inter_700Bold_Italic } from "@expo-google-fonts/inter/700Bold_Italic";
import { deviceType, DeviceType } from "expo-device";
import { Color } from "expo-router";
import { ColorValue, Platform } from "react-native";

export const BRAND_COLOR = "#246FEE";
const DARK_BRAND_COLOR = "#82B4FF";

export function getBrandColors(
  scheme: "light" | "dark",
  increaseContrast: boolean,
) {
  const darkContrast = increaseContrast && scheme === "dark";
  return {
    branding: darkContrast
      ? DARK_BRAND_COLOR
      : increaseContrast
        ? "#195ECA"
        : BRAND_COLOR,
    textOnBranding: darkContrast ? "#000000" : "#FFFFFF",
  };
}

// Switch layouts before controls crowd out text. Segments have less room
// because each label shares the row with the other choices.
export const MAX_INLINE_FONT_SCALE = 1.3;
export const MAX_SEGMENTED_FONT_SCALE = 1.15;

export const isAndroidTablet =
  Platform.OS === "android" && deviceType === DeviceType.TABLET;
const isIPad = Platform.OS === "ios" && Platform.isPad;

// Compact phones use the native stack's integrated search and add toolbar.
export function canUseSplitView(width: number) {
  if (Platform.OS !== "ios") return false;
  const version = parseInt(String(Platform.Version), 10);
  return isIPad ? version >= 17 : version >= 27 && width >= 600;
}

export const readableContent = {
  alignSelf: "center",
  maxWidth: 720,
  width: "100%",
} as const;

export function useInterFonts() {
  return useFonts({
    Inter_300Light,
    Inter_300Light_Italic,
    Inter_500Medium,
    Inter_500Medium_Italic,
    Inter_600SemiBold,
    Inter_600SemiBold_Italic,
    Inter_700Bold,
    Inter_700Bold_Italic,
  });
}

type ThemeColors = {
  branding: string;
  textOnBranding: string;
  transparent: ColorValue;
  background: ColorValue;
  backgroundSecondary: ColorValue;
  text: ColorValue;
  textSecondary: ColorValue;
  border: ColorValue;
  fill: ColorValue;
  error: ColorValue;
  neutralBackground: ColorValue;
  neutralBar: ColorValue;
  dangerBackground: ColorValue;
  dangerBar: ColorValue;
  errorBackground: ColorValue;
  errorBar: string;
  successBackground: ColorValue;
  successBar: string;
};

const fallbackColors = {
  light: {
    ...getBrandColors("light", false),
    transparent: "rgba(255,255,255,0)",
    background: "#FFFFFF",
    backgroundSecondary: "#f1f1f1",
    text: "#121212",
    textSecondary: "#606060",
    border: "#D9D9D0",
    fill: "#E5E5EA",
    error: "#DC3545",
    neutralBackground: "#F1F3F5",
    neutralBar: "#52606D",
    dangerBackground: "#FFF4E5",
    dangerBar: "#9A4D00",
    errorBackground: "#FDECEC",
    successBackground: "#EAF7EF",
    successBar: "#157A3D",
    errorBar: "#B42318",
  },
  dark: {
    ...getBrandColors("dark", false),
    transparent: "rgba(0,0,0,0)",
    background: "#000000",
    backgroundSecondary: "#242424",
    text: "#FFFFFF",
    textSecondary: "#CCCCCC",
    border: "#363A3F",
    fill: "#2C2C2E",
    error: "#FF453A",
    neutralBackground: "#272A2E",
    neutralBar: "#B8C0CC",
    dangerBackground: "#332611",
    dangerBar: "#FFAD33",
    errorBackground: "#36191D",
    successBackground: "#12301F",
    successBar: "#4CD27D",
    errorBar: "#FF6B63",
  },
} as const satisfies Record<"light" | "dark", ThemeColors>;

const iosColors = Color.ios;
export function getIosThemeColors(
  colorScheme: "light" | "dark",
  increaseContrast = false,
): ThemeColors | null {
  if (Platform.OS !== "ios" || !iosColors) {
    return null;
  }

  return {
    ...fallbackColors[colorScheme],
    ...getBrandColors(colorScheme, increaseContrast),
    transparent: "transparent",
    background: iosColors.systemGroupedBackground,
    backgroundSecondary: iosColors.secondarySystemGroupedBackground,
    text: iosColors.label,
    textSecondary: increaseContrast
      ? iosColors.label
      : iosColors.secondaryLabel,
    border: increaseContrast ? iosColors.opaqueSeparator : iosColors.separator,
    fill: iosColors.secondarySystemFill,
    error: increaseContrast
      ? fallbackColors[colorScheme].errorBar
      : iosColors.systemRed,
  } satisfies ThemeColors;
}

export function getAndroidThemeColors(
  colorScheme: "light" | "dark" = "light",
  increaseContrast = false,
): ThemeColors | null {
  if (Platform.OS !== "android") {
    return null;
  }

  const androidColors = Color.android.dynamic;

  if (!androidColors) {
    return null;
  }

  return {
    ...fallbackColors[colorScheme],
    ...getBrandColors(colorScheme, increaseContrast),
    transparent: "transparent",
    background: androidColors.background,
    backgroundSecondary: androidColors.surfaceContainerHigh,
    text: androidColors.onBackground,
    textSecondary: increaseContrast
      ? androidColors.onBackground
      : androidColors.onSurfaceVariant,
    border: androidColors.outline,
    fill: androidColors.surfaceVariant,
    error: androidColors.error,
  } satisfies ThemeColors;
}

export const Colors = {
  light:
    getIosThemeColors("light") ??
    getAndroidThemeColors("light") ??
    fallbackColors.light,
  dark:
    getIosThemeColors("dark") ??
    getAndroidThemeColors("dark") ??
    fallbackColors.dark,
} as const satisfies Record<"light" | "dark", ThemeColors>;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: "system-ui",
    serif: "ui-serif",
    rounded: "ui-rounded",
    mono: "ui-monospace",
  },
  default: {
    sans: "normal",
    serif: "serif",
    rounded: "normal",
    mono: "monospace",
  },
  web: {
    sans: "system-ui",
    serif: "serif",
    rounded: "system-ui",
    mono: "monospace",
  },
});

export const Spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
} as const;

export const Typography = {
  fontSize10: 10,
  fontSize12: 12,
  fontSize14: 14,
  fontSize16: 16,
  fontSize18: 18,
  fontSize20: 20,
  fontSize24: 24,
  fontSize28: 28,
  fontSize32: 32,
  fontSize34: 34,
  fontSize42: 42,
  fontFamilyLight: "Inter_300Light",
  fontFamilyLightItalic: "Inter_300Light_Italic",
  fontFamily: "Inter_500Medium",
  fontFamilyItalic: "Inter_500Medium_Italic",
  fontFamilySemiBold: "Inter_600SemiBold",
  fontFamilySemiBoldItalic: "Inter_600SemiBold_Italic",
  fontFamilyBold: "Inter_700Bold",
  fontFamilyBoldItalic: "Inter_700Bold_Italic",
} as const;

export const Radii = {
  sm: 4,
  xs: 6,
  md: 10,
  lg: 12,
  xl: 20,
  pill: 32,
} as const;

export const StaticColors = {
  white: "#FFFFFF",
  black: "#000000",
  grey: "#ADB5BD",
} as const;

type ResponsiveScaleOptions = {
  minimum?: number;
  referenceHeight?: number;
  referenceWidth?: number;
};

export function getResponsiveScale(
  width: number,
  height: number,
  {
    minimum = 0.82,
    referenceHeight = 850,
    referenceWidth = 430,
  }: ResponsiveScaleOptions = {},
) {
  return Math.min(
    1,
    Math.max(
      minimum,
      Math.min(width / referenceWidth, height / referenceHeight),
    ),
  );
}
