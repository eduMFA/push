import { Spacing } from "@/constants/theme";
import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Follow the current window, including rotation and iPad multitasking. */
export function useContentLayout(maxWidth = 720) {
  const { width, fontScale } = useWindowDimensions();
  const { left, right } = useSafeAreaInsets();
  const availableWidth = width - left - right;
  const contentWidth = Math.min(availableWidth - Spacing.lg * 2, maxWidth);

  return {
    contentWidth,
    fontScale,
    paddingLeft: left + (availableWidth - contentWidth) / 2,
    paddingRight: right + (availableWidth - contentWidth) / 2,
  };
}
