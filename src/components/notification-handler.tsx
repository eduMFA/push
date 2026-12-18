import { useNotifications } from "@/hooks/use-notifications";
import { useToken } from "@/hooks/use-token";
import {
  findTokenForPushRequest,
  handlePushAuthRequest,
} from "@/services/push-auth";
import { usePushRequestStore } from "@/stores/push-request";
import { useScreenshotMode } from "@/stores/screenshot-mode";
import type { PushRequest } from "@/types/push-request";
import { PushRequestStatus } from "@/types/push-request";
import { isPushRequestExpired } from "@/utils/push-request";
import { useCallback, useEffect, useRef } from "react";
import { Alert, AppState } from "react-native";
import { useLingui } from "@lingui/react/macro";
import { PushRequestPopup } from "./push-request-popup";

/**
 * Component that handles push notifications and displays a popup for pending requests.
 * Supports queuing multiple requests and animates between them.
 */
export function NotificationHandler() {
  const { t } = useLingui();
  const { tokens } = useToken();
  const { pushRequests, updatePushRequestStatus } = usePushRequestStore();
  const screenshotMode = useScreenshotMode((state) => state.tokens !== null);
  const demoToken = useScreenshotMode((state) => state.tokens?.[0]);
  const demoRequest = useScreenshotMode((state) => state.request);
  const dismissDemoRequest = useScreenshotMode((state) => state.dismissRequest);
  const responding = useRef(new Set<string>());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    function checkExpiry() {
      clearTimeout(timer);
      const nextDeadline = usePushRequestStore
        .getState()
        .clearExpiredPushRequests(undefined, responding.current);

      if (nextDeadline !== Infinity) {
        timer = setTimeout(checkExpiry, Math.max(0, nextDeadline - Date.now()));
      }
    }

    checkExpiry();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") checkExpiry();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [pushRequests]);

  const handleRequest = useCallback(
    async (request: PushRequest) => {
      const { getPushRequestById } = usePushRequestStore.getState();
      const currentRequest = getPushRequestById(request.id);
      if (
        responding.current.has(request.id) ||
        currentRequest?.status !== PushRequestStatus.Pending
      ) {
        return;
      }

      const sentAt = Math.min(request.sentAt, currentRequest.sentAt);
      if (isPushRequestExpired(sentAt)) {
        updatePushRequestStatus(request.id, PushRequestStatus.Expired);
        return;
      }

      responding.current.add(request.id);
      try {
        const token = findTokenForPushRequest(request, tokens);
        const result =
          token && (await handlePushAuthRequest({ ...request, sentAt }, token));
        if (result?.success) {
          updatePushRequestStatus(request.id, request.status);
        } else if (isPushRequestExpired(sentAt)) {
          updatePushRequestStatus(request.id, PushRequestStatus.Expired);
        } else if (
          getPushRequestById(request.id)?.status === PushRequestStatus.Pending
        ) {
          updatePushRequestStatus(request.id, PushRequestStatus.Dismissed);
          Alert.alert(
            t`Response failed`,
            t`We couldn’t confirm your response. Check your connection, then start a new sign-in.`,
          );
        }
      } finally {
        responding.current.delete(request.id);
      }
    },
    [t, tokens, updatePushRequestStatus],
  );

  useNotifications(async (action, pushRequest) => {
    console.log("User action:", action, pushRequest);

    if (action === "TAP") return;

    const status =
      action === "ACCEPT"
        ? PushRequestStatus.Accepted
        : PushRequestStatus.Declined;
    await handleRequest({ ...pushRequest, status });
  });

  if (__DEV__ && screenshotMode) {
    return demoRequest && demoToken ? (
      <PushRequestPopup
        requests={[demoRequest]}
        onAction={async () => dismissDemoRequest()}
        onDismiss={dismissDemoRequest}
        previewToken={demoToken}
      />
    ) : null;
  }

  return (
    <PushRequestPopup
      requests={pushRequests}
      onAction={handleRequest}
      onDismiss={(request) =>
        updatePushRequestStatus(request.id, PushRequestStatus.Dismissed)
      }
    />
  );
}
