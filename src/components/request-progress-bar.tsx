import { Radii, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { StyleSheet, View } from "react-native";

export type RequestProgressBarProps = {
  progress: number;
  timerDeadline?: number;
};

export function RequestProgressBar({ progress }: RequestProgressBarProps) {
  const theme = useTheme();

  return (
    <View style={[styles.track, { backgroundColor: theme.fill }]}>
      <View
        style={[
          styles.fill,
          { backgroundColor: theme.branding, width: `${progress * 100}%` },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    borderRadius: Radii.pill,
    height: "100%",
  },
  track: {
    borderRadius: Radii.pill,
    height: Spacing.xs,
  },
});
