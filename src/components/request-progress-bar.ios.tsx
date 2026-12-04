import { useTheme } from "@/hooks/use-theme";
import { PUSH_REQUEST_MAX_AGE_MS } from "@/utils/push-request";
import { Host, ProgressView } from "@expo/ui/swift-ui";
import {
  animation,
  Animation,
  labelsHidden,
  progressViewStyle,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import type { RequestProgressBarProps } from "./request-progress-bar";

export function RequestProgressBar({
  progress,
  timerDeadline,
}: RequestProgressBarProps) {
  const theme = useTheme();
  const timerInterval =
    timerDeadline === undefined
      ? undefined
      : {
          lower: new Date(timerDeadline - PUSH_REQUEST_MAX_AGE_MS),
          upper: new Date(timerDeadline),
        };

  return (
    <Host matchContents={{ vertical: true }}>
      <ProgressView
        value={progress}
        timerInterval={timerInterval}
        countsDown
        modifiers={[
          progressViewStyle("linear"),
          labelsHidden(),
          tint(theme.branding),
          ...(timerDeadline === undefined
            ? []
            : [animation(Animation.easeOut({ duration: 0.2 }), timerDeadline)]),
        ]}
      />
    </Host>
  );
}
