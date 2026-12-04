import { useTheme } from "@/hooks/use-theme";
import { Host, LinearProgressIndicator } from "@expo/ui/jetpack-compose";
import { fillMaxWidth } from "@expo/ui/jetpack-compose/modifiers";
import type { RequestProgressBarProps } from "./request-progress-bar";

export function RequestProgressBar({ progress }: RequestProgressBarProps) {
  const theme = useTheme();

  return (
    <Host matchContents={{ vertical: true }}>
      <LinearProgressIndicator
        progress={progress}
        color={theme.branding}
        trackColor={theme.fill}
        gapSize={0}
        drawStopIndicator={{ stopSize: 0 }}
        modifiers={[fillMaxWidth()]}
      />
    </Host>
  );
}
