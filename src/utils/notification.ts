import {
  NOTIFICATION_ACTION_ACCEPT,
  NOTIFICATION_ACTION_DECLINE,
  PUSH_AUTHENTICATION_CATEGORY,
} from "@/constants/notification";
import type {
  NotificationAction,
  NotificationActionHandler,
  NotificationResponseData,
  PushRequestHandler,
} from "@/types/notification";
import type { PushRequest } from "@/types/push-request";
import {
  createPendingPushRequest,
  validatePushRequestData,
} from "@/utils/push-request";
import { i18n } from "@lingui/core";
import { t } from "@lingui/core/macro";
import type { RemoteMessage } from "@react-native-firebase/messaging";
import {
  getMessaging,
  onMessage,
  setBackgroundMessageHandler,
} from "@react-native-firebase/messaging";
import * as Notifications from "expo-notifications";
import { AndroidImportance, IosAuthorizationStatus } from "expo-notifications";
import { Alert, Platform } from "react-native";

export function showNotificationSetupError() {
  Alert.alert(
    t`Notifications aren't ready yet`,
    t`Notifications couldn't be set up. Check your connection and device settings, then try again. You can still open the app to check for requests.`,
  );
}

export function isNotificationPermissionEnabled(
  settings: Notifications.NotificationPermissionsStatus | null,
): boolean {
  return Boolean(
    settings?.granted ||
    settings?.ios?.status === IosAuthorizationStatus.PROVISIONAL,
  );
}

export function isNotificationPermissionPending(
  status: Notifications.NotificationPermissionsStatus | null,
) {
  return (
    status === null ||
    status.status === Notifications.PermissionStatus.UNDETERMINED
  );
}

/**
 * Configure notification categories with quick actions
 */
export async function setupNotificationCategories() {
  // Create Android notification channel
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("push-auth", {
      name: "Push Authentication",
      importance: AndroidImportance.HIGH,
    });
  }

  // Set up notification categories with actions for both platforms
  await Notifications.setNotificationCategoryAsync(
    PUSH_AUTHENTICATION_CATEGORY,
    [
      {
        identifier: NOTIFICATION_ACTION_ACCEPT,
        buttonTitle: i18n._(t`Accept`),
        options: {
          opensAppToForeground: false,
          isAuthenticationRequired: true,
        },
      },
      {
        identifier: NOTIFICATION_ACTION_DECLINE,
        buttonTitle: i18n._(t`Decline`),
        options: {
          opensAppToForeground: false,
          isDestructive: true,
        },
      },
    ],
  );
}

export { validatePushRequestData };

// Android has no top-level category and APNs metadata is optional on iOS.
export function parsePushRequest(message: RemoteMessage): PushRequest | null {
  const { data, messageId, sentTime } = message;
  if (!validatePushRequestData(data)) return null;

  const now = Date.now();
  return createPendingPushRequest(
    data,
    messageId || `${data.nonce}-${now}`,
    sentTime || now,
  );
}

export function parsePushRequestFromNotificationData(
  data: unknown,
  fallbackId: string,
  sentAt = Date.now(),
): PushRequest | null {
  return validatePushRequestData(data)
    ? createPendingPushRequest(data, fallbackId, sentAt)
    : null;
}

export function getNotificationResponseData(
  response: Notifications.NotificationResponse,
): NotificationResponseData {
  const data = response.notification.request.content.data;

  if (!data || typeof data !== "object") {
    return {};
  }

  return data;
}

export function getNotificationResponseSentAt(
  response: Notifications.NotificationResponse,
) {
  const { date } = response.notification;
  // Expo exposes the native date in seconds on iOS and milliseconds on Android.
  return Platform.OS === "ios" ? date * 1000 : date;
}

export function getNotificationAction(
  actionIdentifier: string,
): NotificationAction | null {
  if (
    actionIdentifier === NOTIFICATION_ACTION_ACCEPT ||
    actionIdentifier === NOTIFICATION_ACTION_DECLINE
  ) {
    return actionIdentifier;
  }

  if (actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
    return "TAP";
  }

  return null;
}

export function getNotificationResponseKey(
  response: Notifications.NotificationResponse,
): string {
  const { identifier } = response.notification.request;
  return `${identifier}:${response.actionIdentifier}`;
}

function handleRemoteMessage(handler: PushRequestHandler) {
  return async (message: RemoteMessage) => {
    const request = parsePushRequest(message);
    if (request) await handler(request);
  };
}

export function addMessageListener(handler: PushRequestHandler) {
  return onMessage(getMessaging(), handleRemoteMessage(handler));
}

export function addBackgroundMessageHandler(handler: PushRequestHandler) {
  setBackgroundMessageHandler(getMessaging(), handleRemoteMessage(handler));
}

/**
 * Set up foreground notification event listener using expo-notifications
 */
export function setupForegroundNotificationHandler(
  handler: NotificationActionHandler,
) {
  // Handle notification responses (taps and action button presses)
  const subscription = Notifications.addNotificationResponseReceivedListener(
    (response) => {
      const action = getNotificationAction(response.actionIdentifier);
      const notification = response.notification;

      if (action) {
        handler(action, notification);
      }
    },
  );

  return () => subscription.remove();
}

/**
 * Cancel all notifications
 */
export async function cancelAllNotifications() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

/**
 * Cancel a specific notification by ID
 */
export async function cancelNotification(notificationId: string) {
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}
