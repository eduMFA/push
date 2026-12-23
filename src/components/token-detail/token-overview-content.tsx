import { StatusCard } from "@/components/status-card";
import { ThemedPressable } from "@/components/themed-pressable";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { TokenImage } from "@/components/token-image";
import { PollOnlyIcon } from "@/components/poll-only-icon";
import { Radii, Spacing, Typography } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { useTokenPollOnly } from "@/hooks/use-token-poll-only";
import { useActivityStore } from "@/stores/activity";
import { ActivityRow } from "@/components/activity-row";
import { Link } from "expo-router";
import {
  PushTokenRefreshStatus,
  PushTokenRolloutState,
  type PushToken,
} from "@/types/token";
import ForwardMediaSymbol from "@expo/material-symbols/forward_media.xml";
import { Button, Host, Icon, Row, Text } from "@expo/ui";
import {
  accessibilityLabel,
  buttonStyle,
  controlSize,
} from "@expo/ui/swift-ui/modifiers";
import { useLingui } from "@lingui/react/macro";
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import {
  formatTimestamp,
  getRolloutFailureDetails,
  getRolloutStateLabel,
  prettifyRefreshError,
  refreshErrorMessages,
} from "./token-detail-utils";

const ACTIVITY_PREVIEW_SIZE = 5;

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View accessible style={styles.detailRow}>
      <ThemedText themeColor="textSecondary" fontSize={Typography.fontSize14}>
        {label}
      </ThemedText>
      <ThemedText
        fontSize={Typography.fontSize16}
        fontWeight="semiBold"
        style={styles.detailValue}
      >
        {value}
      </ThemedText>
    </View>
  );
}

export function TokenOverviewContent({
  token,
  onRetryRollout,
}: {
  token: PushToken;
  onRetryRollout: () => void;
}) {
  const { i18n, t } = useLingui();
  const theme = useTheme();
  const pollOnly = useTokenPollOnly(token);
  const allActivities = useActivityStore((state) => state.activities);
  const activities = useMemo(
    () =>
      allActivities
        .filter((activity) => activity.tokenId === token.id)
        .slice(0, ACTIVITY_PREVIEW_SIZE),
    [allActivities, token.id],
  );
  const isRolloutFailed = PushTokenRolloutState.isFailed(token.rolloutState);
  const rolloutFailureDetails = getRolloutFailureDetails(token.rolloutState);
  const rolloutStateLabel = getRolloutStateLabel(token.rolloutState);
  const refreshResult = token.lastRefreshResult;
  const hasRefreshFailure =
    refreshResult?.status === PushTokenRefreshStatus.Failed;
  const refreshFailedAt = formatTimestamp(refreshResult?.timestamp);
  const refreshFailureDetails = prettifyRefreshError(
    refreshResult?.error,
    refreshResult?.errorType,
    {
      defaultMessage: i18n._(refreshErrorMessages.defaultMessage),
      networkMessage: i18n._(refreshErrorMessages.networkMessage),
    },
  );

  return (
    <>
      <View style={styles.hero}>
        <TokenImage
          imageUrl={token.imageUrl}
          appearance={token.appearance}
          label={token.label}
          size="large"
          style={styles.heroImage}
          animated
        />
        <ThemedText
          accessibilityRole="header"
          fontSize={Typography.fontSize28}
          fontWeight="bold"
          style={styles.heroTitle}
        >
          {token.label}
        </ThemedText>
        {token.issuer ? (
          <ThemedText
            themeColor="textSecondary"
            fontSize={Typography.fontSize16}
            fontWeight="medium"
            style={styles.heroIssuer}
          >
            {token.issuer}
          </ThemedText>
        ) : null}
      </View>

      {isRolloutFailed ? (
        <StatusCard
          variant="error"
          title={i18n._(rolloutFailureDetails.title)}
          description={i18n._(rolloutFailureDetails.description)}
        >
          <View style={styles.nativeButton}>
            <Host matchContents={{ vertical: true }} style={styles.retryHost}>
              <Button
                label={t`Retry Rollout`}
                onPress={onRetryRollout}
                modifiers={[
                  accessibilityLabel(t`Retry Rollout`),
                  controlSize("regular"),
                  buttonStyle("glass"),
                ]}
              >
                <Row alignment="center" spacing={6}>
                  <Icon
                    name={Icon.select({
                      ios: "arrow.clockwise",
                      android: ForwardMediaSymbol,
                    })}
                  />
                  <Text>{t`Retry Rollout`}</Text>
                </Row>
              </Button>
            </Host>
          </View>
        </StatusCard>
      ) : null}

      {hasRefreshFailure ? (
        <StatusCard
          variant="error"
          title={t`Refresh failed`}
          description={refreshFailureDetails.message}
        >
          {refreshFailureDetails.serverMessage ? (
            <View
              style={[styles.serverError, { borderLeftColor: theme.errorBar }]}
            >
              <ThemedText
                themeColor="textSecondary"
                fontSize={Typography.fontSize12}
                fontWeight="semiBold"
              >
                {t`Server message`}
              </ThemedText>
              <ThemedText
                themeColor="text"
                fontSize={Typography.fontSize14}
                style={styles.serverErrorMessage}
              >
                {refreshFailureDetails.serverMessage}
              </ThemedText>
            </View>
          ) : null}
          {refreshFailedAt ? (
            <ThemedText
              themeColor="textSecondary"
              fontSize={Typography.fontSize12}
              style={styles.statusMeta}
            >
              {t`Last failed`} {refreshFailedAt}
            </ThemedText>
          ) : null}
        </StatusCard>
      ) : null}

      <View style={styles.section}>
        <ThemedText fontSize={Typography.fontSize18} fontWeight="bold">
          {t`Details`}
        </ThemedText>
        <ThemedView type="backgroundSecondary" style={styles.detailsCard}>
          <DetailRow label={t`Status`} value={i18n._(rolloutStateLabel)} />
          {pollOnly ? (
            <View style={styles.detailRow}>
              <ThemedText
                themeColor="textSecondary"
                fontSize={Typography.fontSize14}
              >
                {t`Request delivery`}
              </ThemedText>
              <View
                accessible
                accessibilityLabel={t`Poll only`}
                style={styles.deliveryValue}
              >
                <PollOnlyIcon />
                <ThemedText
                  fontSize={Typography.fontSize16}
                  fontWeight="semiBold"
                  style={styles.deliveryText}
                >
                  {t`Poll only`}
                </ThemedText>
              </View>
              <ThemedText
                themeColor="textSecondary"
                fontSize={Typography.fontSize14}
                style={styles.deliveryDescription}
              >
                {t`Requests are checked when you open the app or refresh the token list.`}
              </ThemedText>
            </View>
          ) : null}
          <DetailRow label={t`Serial`} value={token.id} />
          <DetailRow label={t`Token version`} value={String(token.version)} />
        </ThemedView>
      </View>

      <View style={styles.section}>
        <ThemedText
          fontSize={Typography.fontSize18}
          fontWeight="bold"
        >{t`Activity Log`}</ThemedText>
        <ThemedView type="backgroundSecondary" style={styles.activityCard}>
          {activities.length > 0 ? (
            <>
              {activities.map((activity) => (
                <ActivityRow key={activity.id} activity={activity} />
              ))}
              <Link
                href={{
                  pathname: "/token/activity",
                  params: { tokenId: token.id },
                }}
                asChild
              >
                <ThemedPressable
                  accessibilityRole="link"
                  style={styles.viewAllButton}
                  type="fill"
                >
                  <ThemedText
                    fontSize={Typography.fontSize14}
                    fontWeight="semiBold"
                  >{t`View all activity`}</ThemedText>
                </ThemedPressable>
              </Link>
            </>
          ) : (
            <View style={styles.auditPlaceholder}>
              <ThemedText
                fontSize={Typography.fontSize16}
                fontWeight="semiBold"
              >
                {t`No interactions yet`}
              </ThemedText>
              <ThemedText
                themeColor="textSecondary"
                fontSize={Typography.fontSize14}
                style={styles.auditDescription}
              >
                {t`Token approvals, denials, push requests, and enrollment activity will appear here.`}
              </ThemedText>
            </View>
          )}
        </ThemedView>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  activityCard: {
    borderRadius: Radii.xl,
    paddingHorizontal: Spacing.lg,
  },
  auditDescription: {
    lineHeight: 20,
    marginTop: Spacing.xs,
    textAlign: "center",
  },
  auditPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 132,
    padding: Spacing.xl,
  },
  deliveryDescription: {
    lineHeight: 20,
  },
  deliveryText: { flexShrink: 1 },
  deliveryValue: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.xs,
  },
  detailRow: {
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
  },
  detailValue: {
    lineHeight: 22,
  },
  detailsCard: {
    borderRadius: Radii.xl,
    paddingHorizontal: Spacing.lg,
  },
  hero: {
    alignItems: "center",
    gap: Spacing.xs,
    paddingTop: Spacing.md,
  },
  heroImage: {
    marginBottom: Spacing.lg,
    marginRight: 0,
  },
  heroIssuer: {
    textAlign: "center",
  },
  heroTitle: {
    textAlign: "center",
  },
  nativeButton: {
    alignItems: "flex-start",
    marginTop: Spacing.lg,
  },
  retryHost: { width: "100%" },
  section: {
    gap: Spacing.md,
  },
  serverError: {
    borderLeftWidth: 2,
    gap: Spacing.xs,
    marginTop: Spacing.md,
    paddingLeft: Spacing.md,
  },
  serverErrorMessage: {
    lineHeight: 20,
  },
  statusMeta: {
    marginTop: Spacing.md,
  },
  viewAllButton: {
    alignItems: "center",
    borderRadius: Radii.lg,
    marginBottom: Spacing.lg,
    marginTop: Spacing.sm,
    padding: Spacing.md,
  },
});
