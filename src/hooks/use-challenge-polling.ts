import { pollAllChallenges } from "@/services/challenge-polling";
import { syncFcmRegistration } from "@/services/fcm-registration";
import {
  getFcmRegistrationTarget,
  useNotificationStore,
} from "@/stores/notification";
import { usePushRequestStore } from "@/stores/push-request";
import { useTokenStore } from "@/stores/token";
import { useCallback, useRef, useState } from "react";

export function syncCurrentFcmRegistration() {
  const target = getFcmRegistrationTarget();
  return syncFcmRegistration(
    () => useTokenStore.getState().tokens,
    target,
    useTokenStore.getState().updateToken,
    () => getFcmRegistrationTarget() === target,
  );
}

export function useChallengePolling() {
  const [isPolling, setIsPolling] = useState(false);
  const pollingRef = useRef(false);

  const applyPollingResults = useTokenStore(
    (state) => state.applyPollingResults,
  );
  const addPushRequest = usePushRequestStore((state) => state.addPushRequest);

  const pollChallenges = useCallback(async () => {
    if (getFcmRegistrationTarget() === null) {
      void useNotificationStore.getState().checkPermissions();
    }

    if (pollingRef.current) return;
    const tokens = useTokenStore.getState().tokens;
    if (!tokens.length) return;

    pollingRef.current = true;
    setIsPolling(true);

    try {
      void syncCurrentFcmRegistration();
      const result = await pollAllChallenges(tokens);
      applyPollingResults(result.tokenResults);
      const currentTokenIds = new Set(
        useTokenStore.getState().tokens.map((token) => token.id),
      );

      if (result.error) {
        console.warn("Polling completed with errors:", result.error);
      }

      for (const challenge of result.challenges) {
        if (currentTokenIds.has(challenge.serial)) addPushRequest(challenge);
      }
    } catch (err) {
      console.error("Polling failed:", err);
    } finally {
      pollingRef.current = false;
      setIsPolling(false);
    }
  }, [addPushRequest, applyPollingResults]);

  return {
    isPolling,
    pollChallenges,
  };
}
