import {
  PushTokenRefreshStatus,
  PushTokenRolloutState,
  type PushToken,
} from "@/types/token";
import { TOKEN_ACTIONS_MENU_VERTICAL_OFFSET } from "@/constants/token-actions";
import type {
  TokenAction,
  TokenActionsMenuAnchor,
} from "@/types/token-actions";
import { getRolloutStateLabel } from "./token-detail/token-detail-utils";
import { Color, Link } from "expo-router";
import { memo, useRef, useState } from "react";
import {
  type LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";

import {
  MAX_INLINE_FONT_SCALE,
  Radii,
  Spacing,
  Typography,
} from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { useTokenPollOnly } from "@/hooks/use-token-poll-only";
import { useLingui } from "@lingui/react/macro";
import Animated, {
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { TokenActionsMenu } from "./token-actions-menu";
import { SymbolView } from "./symbol-view";
import { ThemedText } from "./themed-text";
import { TokenImage } from "./token-image";
import { PollOnlyIcon } from "./poll-only-icon";

type TokenListItemProps = {
  selected?: boolean;
  onSelect?: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (id: string) => void;
  onRetry: (id: string) => void;
  token: PushToken;
};

export const TokenListItem = memo(function TokenListItem({
  onDelete,
  onEdit,
  onRetry,
  onSelect,
  selected,
  token,
}: TokenListItemProps) {
  const { i18n, t } = useLingui();
  const { fontScale } = useWindowDimensions();
  const pollOnly = useTokenPollOnly(token);
  const isRolloutFinished = PushTokenRolloutState.isFinished(
    token.rolloutState,
  );
  const refreshFailed =
    token.lastRefreshResult?.status === PushTokenRefreshStatus.Failed;
  const status = [
    i18n._(getRolloutStateLabel(token.rolloutState)),
    pollOnly && t`Poll only`,
    refreshFailed && t`Refresh failed`,
  ]
    .filter(Boolean)
    .join(", ");
  const [actionsMenuAnchor, setActionsMenuAnchor] =
    useState<TokenActionsMenuAnchor | null>(null);
  const [isActionsMenuExpanded, setIsActionsMenuExpanded] = useState(false);
  const actionMenuAnchorRef = useRef<TokenActionsMenuAnchor | null>(null);

  const actions: TokenAction[] = [
    PushTokenRolloutState.isFailed(token.rolloutState)
      ? {
          iosIcon: "arrow.clockwise",
          key: "refresh",
          label: t`Retry Rollout`,
          onPress: () => onRetry(token.id),
        }
      : {
          iosIcon: "square.and.pencil",
          key: "edit",
          label: t`Edit`,
          onPress: () => onEdit(token.id),
        },
    {
      destructive: true,
      iosIcon: "trash",
      key: "delete",
      label: t`Delete`,
      onPress: () => onDelete(token.id),
    },
  ];

  const closeActionsMenu = () => {
    setIsActionsMenuExpanded(false);
  };

  const updateActionsMenuAnchor = (event: LayoutChangeEvent) => {
    const { height, width } = event.nativeEvent.layout;

    actionMenuAnchorRef.current = {
      x: width,
      y: height + TOKEN_ACTIONS_MENU_VERTICAL_OFFSET,
    };
  };

  const openActionsMenu = () => {
    const anchor = actionMenuAnchorRef.current;

    if (!anchor) {
      return;
    }

    setActionsMenuAnchor(anchor);
    setIsActionsMenuExpanded(true);
  };

  return (
    <>
      <Link
        push
        onPress={(event) => {
          if (onSelect) {
            event.preventDefault();
            onSelect(token.id);
          }
        }}
        href={{
          pathname: "/token/[tokenId]",
          params: { tokenId: token.id },
        }}
        asChild
      >
        <Link.Trigger>
          <Pressable
            accessibilityLabel={
              token.issuer ? `${token.label}, ${token.issuer}` : token.label
            }
            accessibilityRole="button"
            accessibilityValue={{ text: status }}
            accessibilityHint={
              pollOnly
                ? t`Requests are checked when you open the app or refresh the token list.`
                : undefined
            }
            disabled={!isRolloutFinished}
            onLayout={updateActionsMenuAnchor}
            onLongPress={Platform.OS === "android" ? openActionsMenu : () => {}}
            accessibilityState={{
              selected,
              busy: !isRolloutFinished,
              disabled: !isRolloutFinished,
            }}
            style={styles.tokenCard}
          >
            <TokenListItemContent
              key={fontScale}
              fontScale={fontScale}
              token={token}
              refreshFailed={refreshFailed}
              pollOnly={pollOnly}
              selected={selected}
            />
          </Pressable>
        </Link.Trigger>
        {Platform.OS === "ios" ? (
          <Link.Menu>
            {actions.map((action) => (
              <Link.MenuAction
                key={action.key}
                icon={action.iosIcon}
                onPress={action.onPress}
                disabled={action.disabled}
                destructive={action.destructive}
              >
                {action.label}
              </Link.MenuAction>
            ))}
          </Link.Menu>
        ) : null}
      </Link>
      {Platform.OS === "android" && actionsMenuAnchor ? (
        <TokenActionsMenu
          actions={actions}
          anchor={actionsMenuAnchor}
          expanded={isActionsMenuExpanded}
          onDismissRequest={closeActionsMenu}
        />
      ) : null}
    </>
  );
});

const TokenListItemContent = memo(function TokenListItemContent({
  fontScale,
  token,
  refreshFailed,
  pollOnly,
  selected,
}: {
  fontScale: number;
  selected?: boolean;
  token: PushToken;
  pollOnly: boolean;
  refreshFailed: boolean;
}) {
  const { t } = useLingui();
  const theme = useTheme();
  const largeText = fontScale > MAX_INLINE_FONT_SCALE;
  const backgroundColor = selected
    ? Platform.OS === "android"
      ? (Color.android.dynamic?.primaryContainer ?? theme.fill)
      : theme.fill
    : theme.backgroundSecondary;
  const failed = PushTokenRolloutState.isFailed(token.rolloutState);
  const completed = token.rolloutState === PushTokenRolloutState.Completed;
  const progress = PushTokenRolloutState.getProgress(token.rolloutState);
  const progressStyle = useAnimatedStyle(() => ({
    width: withTiming(`${progress}%`, { duration: 500 }),
  }));

  return (
    <View style={{ backgroundColor }}>
      <View style={[styles.token, largeText && styles.wrappedToken]}>
        <TokenImage
          imageUrl={token.imageUrl}
          appearance={token.appearance}
          label={token.label}
          animated
          size="small"
        />
        {/* Wrap below the image when the remaining column is too narrow. */}
        <View
          style={[
            styles.tokenDetails,
            largeText && { flexBasis: 140 * fontScale },
          ]}
        >
          <View style={styles.titleRow}>
            <ThemedText
              fontSize={Typography.fontSize16}
              style={styles.tokenLabel}
            >
              {token.label}
            </ThemedText>
            {pollOnly ? (
              <View style={styles.statusIcon}>
                <PollOnlyIcon />
              </View>
            ) : null}
            {refreshFailed && (
              <SymbolView
                name={{ ios: "exclamationmark.circle.fill", android: "error" }}
                size={largeText ? 22 : 16}
                style={styles.statusIcon}
                tintColor={theme.error}
              />
            )}
          </View>
          {token.issuer ? (
            <ThemedText
              fontSize={Typography.fontSize14}
              fontWeight="medium"
              themeColor="textSecondary"
            >
              {token.issuer}
            </ThemedText>
          ) : null}
          {!completed && (
            <ThemedText
              fontSize={Typography.fontSize14}
              themeColor={failed ? "errorBar" : "textSecondary"}
            >
              {failed ? t`Rollout Failed` : t`Rolling out...`}
            </ThemedText>
          )}
        </View>
      </View>
      {!completed && (
        <Animated.View
          style={[
            styles.progressBar,
            { backgroundColor: failed ? theme.errorBar : theme.successBar },
            progressStyle,
          ]}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  progressBar: {
    height: 4,
  },
  statusIcon: { marginLeft: Spacing.xs },
  titleRow: {
    alignItems: "center",
    flexDirection: "row",
  },
  token: {
    alignItems: "center",
    flexDirection: "row",
    minHeight: 70,
    padding: Spacing.md,
    rowGap: Spacing.sm,
  },
  tokenCard: {
    borderRadius: Radii.xl,
    overflow: "hidden",
    position: "relative",
  },
  tokenDetails: {
    flexBasis: 0,
    flexGrow: 1,
    gap: Spacing.xxs,
    justifyContent: "center",
    maxWidth: "100%",
  },
  tokenLabel: {
    flexShrink: 1,
  },
  wrappedToken: { flexWrap: "wrap", paddingHorizontal: Spacing.sm },
});
