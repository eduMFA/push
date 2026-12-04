import { useNotificationStore } from "@/stores/notification";
import { usePushRequestStore } from "@/stores/push-request";
import { useSettingsStore } from "@/stores/settings";
import { useTokenStore } from "@/stores/token";
import type {
  NotificationAction,
  NotificationResponseData,
} from "@/types/notification";
import type { PushRequest } from "@/types/push-request";
import { base32ToBase64 } from "@/utils/crypto";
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
import {
  buildPushRequestSignedData,
  isPushRequestExpired,
} from "@/utils/push-request";
import { verifyMessage } from "@/utils/rsa";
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

export function useNotifications(onAction: NotificationActionHandler) {
  const canReceivePush = useNotificationStore(
    (state) => state.fcmToken !== null,
  );
  const { pollChallenges } = useChallengePolling();
  const addPushRequest = usePushRequestStore((state) => state.addPushRequest);
  const getPushRequestByNonce = usePushRequestStore(
    (state) => state.getPushRequestByNonce,
  );
  const getPushRequestById = usePushRequestStore(
    (state) => state.getPushRequestById,
  );

  const handlePushRequest = useCallback(
    async (pushRequest: PushRequest) => {
      if (!useSettingsStore.getState().pushNotificationsEnabled) return;
      console.log("Received push request:", pushRequest.id);

      const token = useTokenStore
        .getState()
        .tokens.find((t) => t.id === pushRequest.serial);

      if (!token?.serverPublicKey) {
        console.warn(
          "Server public key not found for token serial:",
          pushRequest.serial,
        );
        return;
      }

      const signedData = buildPushRequestSignedData(pushRequest);
      let isValid = false;
      try {
        isValid = await verifyMessage(
          signedData,
          base32ToBase64(pushRequest.signature),
          token.serverPublicKey,
        );
      } catch (error) {
        console.error("Error verifying push request signature:", error);
        return;
      }

      if (!isValid) {
        console.warn(
          "Signature verification failed for push request:",
          pushRequest.id,
        );
        return;
      }

      const currentToken = useTokenStore
        .getState()
        .tokens.find((t) => t.id === pushRequest.serial);
      if (
        useSettingsStore.getState().pushNotificationsEnabled &&
        currentToken?.serverPublicKey === token.serverPublicKey
      ) {
        addPushRequest(pushRequest);
      }
    },
    [addPushRequest],
  );

  const handleNotificationAction = useCallback(
    async (
      action: NotificationAction,
      data: NotificationResponseData,
      sentAt: number,
    ) => {
      if (isPushRequestExpired(sentAt)) return;

      // Try to find the push request by id or nonce
      const pushRequestId = data.pushRequestId;
      const nonce = data.nonce;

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
        console.warn("Could not find push request for notification action", {
          pushRequestId,
          nonce,
        });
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
    [
      getPushRequestById,
      getPushRequestByNonce,
      handlePushRequest,
      pollChallenges,
      onAction,
    ],
  );

  useEffect(() => {
    // Listen for foreground messages
    const unsubscribeMessage = canReceivePush
      ? addMessageListener((pushRequest) => {
          void handlePushRequest(pushRequest);
        })
      : () => {};

    // Set up background message handler
    if (canReceivePush) {
      addBackgroundMessageHandler((pushRequest) => {
        void handlePushRequest(pushRequest);
      });
    }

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
      console.debug("Notification response received:", { action, data });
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

    return () => {
      unsubscribeMessage();
      responseSubscription.remove();
    };
  }, [canReceivePush, handleNotificationAction, handlePushRequest]);
}
