import { verifyPushRequest } from "@/services/push-api";
import { useNotificationStore } from "@/stores/notification";
import { usePushRequestStore } from "@/stores/push-request";
import { useSettingsStore } from "@/stores/settings";
import { useTokenStore } from "@/stores/token";
import type {
  NotificationAction,
  NotificationResponseData,
} from "@/types/notification";
import type { PushRequest } from "@/types/push-request";
import {
  addBackgroundMessageHandler,
  addMessageListener,
  getNotificationAction,
  getNotificationResponseData,
  getNotificationResponseKey,
  getNotificationResponseSentAt,
  isNotificationPermissionEnabled,
  parsePushRequestFromNotificationData,
} from "@/utils/notification";
import { isPushRequestExpired } from "@/utils/push-request";
import * as Notifications from "expo-notifications";
import { useCallback, useEffect } from "react";
import { useChallengePolling } from "./use-challenge-polling";

type NotificationActionHandler = (
  action: NotificationAction,
  pushRequest: PushRequest,
) => void;

const handledNotificationResponseKeys = new Set<string>();

export function useNotificationStatus() {
  const pushNotificationsEnabled = useSettingsStore(
    (state) => state.pushNotificationsEnabled,
  );
  const isInitialized = useNotificationStore((state) => state.isInitialized);
  const permissionStatus = useNotificationStore(
    (state) => state.permissionStatus,
  );
  const pushCapability = useNotificationStore((state) => state.pushCapability);
  const registrationStatus = useNotificationStore(
    (state) => state.registrationStatus,
  );
  const checkPermissions = useNotificationStore(
    (state) => state.checkPermissions,
  );
  const requestPermissions = useNotificationStore(
    (state) => state.requestPermissions,
  );
  return {
    checkPermissions,
    hasPermission: isNotificationPermissionEnabled(permissionStatus),
    isInitialized,
    isPushUnavailable:
      pushCapability !== null && pushCapability !== "supported",
    needsPermissionRequest: isInitialized && registrationStatus === "idle",
    permissionStatus,
    pushCapability,
    pushNotificationsEnabled,
    registrationStatus,
    requestPermissions,
  };
}

async function handlePushRequest(request: PushRequest) {
  if (!useSettingsStore.getState().pushNotificationsEnabled) return;

  const getServerKey = () =>
    useTokenStore.getState().tokens.find((token) => token.id === request.serial)
      ?.serverPublicKey;
  const serverKey = getServerKey();
  if (!serverKey || !(await verifyPushRequest(request, serverKey))) return;

  // The token may have been removed or replaced while verifying the signature.
  if (
    useSettingsStore.getState().pushNotificationsEnabled &&
    getServerKey() === serverKey
  ) {
    usePushRequestStore.getState().addPushRequest(request);
  }
}

export function useNotifications(onAction: NotificationActionHandler) {
  const canReceivePush = useNotificationStore(
    (state) => state.fcmToken !== null,
  );
  const { pollChallenges } = useChallengePolling();

  useEffect(() => {
    if (!canReceivePush) return;
    addBackgroundMessageHandler(handlePushRequest);
    return addMessageListener(handlePushRequest);
  }, [canReceivePush]);

  const handleNotificationAction = useCallback(
    async (
      action: NotificationAction,
      data: NotificationResponseData,
      sentAt: number,
    ) => {
      if (isPushRequestExpired(sentAt)) return;

      const { pushRequestId, nonce } = data;
      const { getPushRequestById, getPushRequestByNonce } =
        usePushRequestStore.getState();
      const findPushRequest = () =>
        (pushRequestId ? getPushRequestById(pushRequestId) : undefined) ??
        (nonce ? getPushRequestByNonce(nonce) : undefined);
      let pushRequest = findPushRequest();

      if (!pushRequest) {
        const parsedPushRequest = parsePushRequestFromNotificationData(
          data,
          pushRequestId ?? nonce ?? `notification-${Date.now()}`,
          sentAt,
        );

        if (parsedPushRequest) {
          await handlePushRequest(parsedPushRequest);
          pushRequest = getPushRequestByNonce(parsedPushRequest.nonce);
        }
      }

      if (!pushRequest) {
        await pollChallenges();
        pushRequest = findPushRequest();
      }

      if (!pushRequest) {
        console.warn("Could not find push request for notification action.");
        return;
      }

      if (
        useSettingsStore.getState().pushNotificationsEnabled &&
        !isPushRequestExpired(sentAt)
      ) {
        onAction(action, {
          ...pushRequest,
          sentAt: Math.min(pushRequest.sentAt, sentAt),
        });
      }
    },
    [pollChallenges, onAction],
  );

  useEffect(() => {
    const handleNotificationResponse = (
      response: Notifications.NotificationResponse,
    ) => {
      const action = getNotificationAction(response.actionIdentifier);
      if (!action) {
        return;
      }

      const responseKey = getNotificationResponseKey(response);
      if (handledNotificationResponseKeys.has(responseKey)) {
        return;
      }

      handledNotificationResponseKeys.add(responseKey);
      if (!useSettingsStore.getState().pushNotificationsEnabled) return;

      const data = getNotificationResponseData(response);
      void handleNotificationAction(
        action,
        data,
        getNotificationResponseSentAt(response),
      );
    };

    // Listen for notification responses (taps and action button presses)
    const responseSubscription =
      Notifications.addNotificationResponseReceivedListener(
        handleNotificationResponse,
      );

    // Handle notification that opened the app (when app was killed)
    const lastResponse = Notifications.getLastNotificationResponse();
    if (lastResponse) {
      handleNotificationResponse(lastResponse);
    }

    return () => responseSubscription.remove();
  }, [handleNotificationAction]);
}
