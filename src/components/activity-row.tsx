import { ThemedText } from "@/components/themed-text";
import { Spacing, Typography } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { ActivityType, type Activity } from "@/types/activity";
import { useLingui } from "@lingui/react/macro";
import { memo } from "react";
import { StyleSheet, View, type ColorValue } from "react-native";

export const ActivityRow = memo(function ActivityRow({
  activity,
}: {
  activity: Activity;
}) {
  const { t } = useLingui();
  const theme = useTheme();
  const content = {
    [ActivityType.EnrollmentStarted]: {
      label: t`Enrollment started`,
      color: theme.branding,
    },
    [ActivityType.EnrollmentCompleted]: {
      label: t`Enrollment completed`,
      color: theme.successBar,
    },
    [ActivityType.EnrollmentFailed]: {
      label: t`Enrollment failed`,
      color: theme.error,
    },
    [ActivityType.PushReceived]: {
      label: t`Push request received`,
      color: theme.branding,
    },
    [ActivityType.PushApproved]: {
      label: t`Push request approved`,
      color: theme.successBar,
    },
    [ActivityType.PushDenied]: {
      label: t`Push request denied`,
      color: theme.error,
    },
    [ActivityType.PushExpired]: {
      label: t`Push request expired`,
      color: theme.neutralBar,
    },
  } satisfies Record<ActivityType, { label: string; color: ColorValue }>;
  const event = content[activity.type];
  const timestamp = new Date(activity.timestamp).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <View style={styles.activityRow}>
      <View style={[styles.activityDot, { backgroundColor: event.color }]} />
      <View style={styles.activityContent}>
        <ThemedText fontSize={Typography.fontSize14} fontWeight="semiBold">
          {event.label}
        </ThemedText>
        {activity.title ? (
          <ThemedText
            themeColor="textSecondary"
            fontSize={Typography.fontSize12}
            numberOfLines={1}
          >
            {activity.title}
          </ThemedText>
        ) : null}
        <ThemedText themeColor="textSecondary" fontSize={Typography.fontSize12}>
          {timestamp}
        </ThemedText>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  activityContent: { flex: 1, gap: Spacing.xxs },
  activityDot: {
    borderRadius: 5,
    height: 10,
    marginTop: Spacing.xs,
    width: 10,
  },
  activityRow: {
    flexDirection: "row",
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
});
