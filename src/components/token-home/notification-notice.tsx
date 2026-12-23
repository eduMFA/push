import { StatusCard } from "@/components/status-card";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useNotificationStatus } from "@/hooks/use-notifications";
import { showNotificationSetupError } from "@/utils/notification";
import { openAppSettings } from "@/utils/open-links";
import { useLingui } from "@lingui/react/macro";
import { Pressable, StyleSheet } from "react-native";

export function NotificationNotice() {
  const { t } = useLingui();
  const {
    checkPermissions,
    hasPermission,
    isInitialized,
    isPushUnavailable,
    needsPermissionRequest,
    permissionStatus,
    pushNotificationsEnabled,
    registrationStatus,
    requestPermissions,
  } = useNotificationStatus();

  if (!pushNotificationsEnabled || !isInitialized || isPushUnavailable) {
    return null;
  }

  const permissionDenied = permissionStatus !== null && !hasPermission;
  const canRequestPermission =
    needsPermissionRequest && permissionStatus?.canAskAgain !== false;
  const registrationFailed =
    !permissionDenied && registrationStatus === "failed";

  if (!registrationFailed && !canRequestPermission && !permissionDenied) {
    return null;
  }

  const action = registrationFailed
    ? {
        label: t`Try again`,
        onPress: () =>
          void checkPermissions().catch(showNotificationSetupError),
      }
    : canRequestPermission
      ? {
          label: t`Enable notifications`,
          onPress: () =>
            void requestPermissions().catch(showNotificationSetupError),
        }
      : { label: t`Open notification settings`, onPress: openAppSettings };
  const title = registrationFailed
    ? t`Notifications aren't ready yet`
    : t`Notifications are disabled`;
  const description = registrationFailed
    ? t`Notifications couldn't be set up. Check your connection and device settings, then tap to try again. You can still open the app to check for requests.`
    : t`Enable notifications to receive push approval requests on this device.`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={action.label}
      accessibilityValue={{ text: `${title}. ${description}` }}
      onPress={action.onPress}
      style={styles.notice}
    >
      <StatusCard variant="danger" title={title} description={description}>
        <ThemedText fontWeight="semiBold" style={styles.action}>
          {action.label}
        </ThemedText>
      </StatusCard>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  action: { marginTop: Spacing.sm, textDecorationLine: "underline" },
  notice: {
    marginVertical: Spacing.sm,
  },
});
