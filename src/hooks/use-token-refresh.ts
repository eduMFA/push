import { refreshHapticAbortDistance } from "@/constants/haptics";
import { useChallengePolling } from "@/hooks/use-challenge-polling";
import {
  getRefreshHapticPullProgress,
  getRefreshHapticRipple,
  getRefreshHapticRippleIndex,
} from "@/utils/haptics";
import { useCallback } from "react";
import { useRealtimeComposer } from "react-native-pulsar";
import {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";

export function useTokenRefresh(hasTokens: boolean) {
  const { isPolling, pollChallenges } = useChallengePolling();
  const refreshHaptics = useRealtimeComposer();
  const didPopRefreshHaptic = useSharedValue(false);
  const isRefreshPullActive = useSharedValue(false);
  const refreshPullStartOffset = useSharedValue(0);
  const refreshHapticRippleIndex = useSharedValue(-1);

  const onRefresh = useCallback(() => {
    if (isPolling || !hasTokens) {
      return;
    }

    refreshHaptics.stop();
    refreshHaptics.playDiscrete(1, 1);
    void pollChallenges();
  }, [hasTokens, isPolling, pollChallenges, refreshHaptics]);

  const onScroll = useAnimatedScrollHandler({
    onBeginDrag: (event) => {
      refreshPullStartOffset.value = event.contentOffset.y;
      isRefreshPullActive.value = event.contentOffset.y <= 0;
      didPopRefreshHaptic.value = false;
      refreshHapticRippleIndex.value = -1;
    },
    onEndDrag: (event) => {
      const pullDistance = Math.max(
        refreshPullStartOffset.value - event.contentOffset.y,
        0,
      );
      const shouldPlayAbortHaptic =
        isRefreshPullActive.value &&
        !didPopRefreshHaptic.value &&
        pullDistance >= refreshHapticAbortDistance;

      refreshHaptics.stop();

      if (shouldPlayAbortHaptic) {
        refreshHaptics.playDiscrete(0.18, 0.75);
      }

      isRefreshPullActive.value = false;
      didPopRefreshHaptic.value = false;
      refreshHapticRippleIndex.value = -1;
    },
    onMomentumEnd: () => {
      refreshHaptics.stop();
      isRefreshPullActive.value = false;
      didPopRefreshHaptic.value = false;
      refreshHapticRippleIndex.value = -1;
    },
    onScroll: (event) => {
      if (!isRefreshPullActive.value) {
        return;
      }

      const pullDistance = Math.max(
        refreshPullStartOffset.value - event.contentOffset.y,
        0,
      );

      if (pullDistance <= 0) {
        refreshHaptics.stop();
        didPopRefreshHaptic.value = false;
        refreshHapticRippleIndex.value = -1;
        return;
      }

      const pullProgress = getRefreshHapticPullProgress(pullDistance);

      if (pullProgress >= 1 && !didPopRefreshHaptic.value) {
        refreshHaptics.stop();
        didPopRefreshHaptic.value = true;
        return;
      }

      if (pullProgress < 1) {
        didPopRefreshHaptic.value = false;
        const rippleIndex = getRefreshHapticRippleIndex(pullDistance);

        if (rippleIndex !== refreshHapticRippleIndex.value) {
          const ripple = getRefreshHapticRipple(
            rippleIndex,
            refreshHapticRippleIndex.value,
          );

          refreshHaptics.playDiscrete(ripple.amplitude, ripple.frequency);
          refreshHapticRippleIndex.value = rippleIndex;
        }
      }
    },
  });

  return { isRefreshing: isPolling, onRefresh, onScroll };
}
