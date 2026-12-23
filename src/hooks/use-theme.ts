import {
  Colors,
  getAndroidThemeColors,
  getIosThemeColors,
} from "@/constants/theme";
import { Platform, useColorScheme } from "react-native";

import { useAccessibility } from "./use-accessibility";

export function useTheme() {
  const { increaseContrast } = useAccessibility();
  const scheme = useColorScheme();
  const theme = scheme === "dark" ? "dark" : "light";

  if (Platform.OS === "android") {
    return getAndroidThemeColors(theme, increaseContrast) ?? Colors[theme];
  }

  if (Platform.OS === "ios") {
    return getIosThemeColors(theme, increaseContrast) ?? Colors[theme];
  }

  return Colors[theme];
}
