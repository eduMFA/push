import { StatusCard } from "@/components/status-card";
import { Spacing } from "@/constants/theme";
import { useNotificationStatus } from "@/hooks/use-notifications";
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

  const requestPermission = () => {
    requestPermissions().catch((error: unknown) => {
      console.warn("Could not request notification permission.", error);
    });
  };
  const action = registrationFailed
    ? { label: t`Try again`, onPress: () => void checkPermissions() }
    : canRequestPermission
      ? { label: t`Enable notifications`, onPress: requestPermission }
      : { label: t`Open notification settings`, onPress: openAppSettings };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={action.label}
      onPress={action.onPress}
      style={styles.notice}
    >
      <StatusCard
        variant="danger"
        title={
          registrationFailed
            ? t`Notifications aren't ready yet`
            : t`Notifications are disabled`
        }
        description={
          registrationFailed
            ? t`Notifications couldn't be set up. Check your connection and device settings, then tap to try again. You can still open the app to check for requests.`
            : t`Enable notifications to receive push approval requests on this device.`
        }
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  notice: {
    marginVertical: Spacing.sm,
  },
});
