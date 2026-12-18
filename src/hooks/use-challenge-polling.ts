import {
  ChallengePollingNetworkError,
  ChallengePollingServerError,
} from "@/errors/challenge-polling";
import { pollAllChallenges } from "@/services/challenge-polling";
import { syncFcmRegistration } from "@/services/fcm-registration";
import {
  getFcmRegistrationTarget,
  useNotificationStore,
} from "@/stores/notification";
import { usePushRequestStore } from "@/stores/push-request";
import { useScreenshotMode } from "@/stores/screenshot-mode";
import { useTokenStore } from "@/stores/token";
import {
  PushTokenRefreshErrorType,
  PushTokenRefreshStatus,
} from "@/types/token";
import { useCallback, useRef, useState } from "react";

function getRefreshErrorType(error: Error | undefined) {
  if (error instanceof ChallengePollingNetworkError) {
    return PushTokenRefreshErrorType.Network;
  }

  if (error instanceof ChallengePollingServerError) {
    return PushTokenRefreshErrorType.Server;
  }

  return error ? PushTokenRefreshErrorType.Unknown : undefined;
}

/**
 * Hook for polling challenges for all tokens
 * Handles deduplication and adds new challenges to the push request store
 */
export function useChallengePolling() {
  const [isPolling, setIsPolling] = useState(false);
  const pollingRef = useRef(false);

  const updateToken = useTokenStore((state) => state.updateToken);
  const addPushRequest = usePushRequestStore((state) => state.addPushRequest);

  const pollChallenges = useCallback(async () => {
    if (__DEV__ && useScreenshotMode.getState().tokens) return;

    if (getFcmRegistrationTarget() === null) {
      void useNotificationStore.getState().checkPermissions();
    }

    // Prevent concurrent polling
    if (pollingRef.current) {
      console.log("Polling already in progress, skipping...");
      return;
    }

    const tokens = useTokenStore.getState().tokens;

    if (tokens.length === 0) {
      console.log("No tokens available to poll");
      return;
    }

    pollingRef.current = true;
    setIsPolling(true);

    try {
      const fcmToken = getFcmRegistrationTarget();
      void syncFcmRegistration(
        () => useTokenStore.getState().tokens,
        fcmToken,
        updateToken,
        () => getFcmRegistrationTarget() === fcmToken,
      );
      console.log(`Starting challenge polling for ${tokens.length} tokens`);
      const result = await pollAllChallenges(tokens);
      const refreshTimestamp = Date.now();
      const currentTokenIds = new Set(
        useTokenStore.getState().tokens.map((token) => token.id),
      );

      for (const tokenResult of result.tokenResults ?? []) {
        if (!currentTokenIds.has(tokenResult.tokenId)) {
          continue;
        }
        updateToken(tokenResult.tokenId, {
          ...(tokenResult.imageUrl && { imageUrl: tokenResult.imageUrl }),
          lastRefreshResult: {
            status: tokenResult.success
              ? PushTokenRefreshStatus.Success
              : PushTokenRefreshStatus.Failed,
            timestamp: refreshTimestamp,
            error: tokenResult.error?.message,
            errorType: getRefreshErrorType(tokenResult.error),
          },
        });
      }

      if (result.error) {
        console.warn("Polling completed with errors:", result.error);
      }

      // Add new challenges to the store (deduplication is handled by the store)
      let addedCount = 0;
      for (const challenge of result.challenges) {
        if (
          currentTokenIds.has(challenge.serial) &&
          addPushRequest(challenge)
        ) {
          addedCount++;
        }
      }

      console.log(
        `Polling complete. Found ${result.challenges.length} challenges, added ${addedCount} new`,
      );
    } catch (err) {
      console.error("Polling failed:", err);
    } finally {
      pollingRef.current = false;
      setIsPolling(false);
    }
  }, [addPushRequest, updateToken]);

  return {
    isPolling,
    pollChallenges,
  };
}
