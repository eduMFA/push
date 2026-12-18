import { ActivityRow } from "@/components/activity-row";
import { ThemedText } from "@/components/themed-text";
import { getParamValue } from "@/components/token-detail/token-detail-utils";
import { Spacing, Typography } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { useActivityStore } from "@/stores/activity";
import { useScreenshotMode } from "@/stores/screenshot-mode";
import { useTokenStore } from "@/stores/token";
import type { Activity } from "@/types/activity";
import DeleteSymbol from "@expo/material-symbols/delete.xml";
import { useLingui } from "@lingui/react/macro";
import { Redirect, Stack, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo } from "react";
import { Alert, SectionList, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function TokenActivity() {
  const params = useLocalSearchParams<{ tokenId?: string | string[] }>();
  const tokenId = getParamValue(params.tokenId);
  const savedToken = useTokenStore((state) =>
    state.tokens.find((item) => item.id === tokenId),
  );
  const savedActivities = useActivityStore((state) => state.activities);
  const demoTokens = useScreenshotMode((state) => state.tokens);
  const demoActivities = useScreenshotMode((state) => state.activities);
  const screenshotMode = __DEV__ && demoTokens !== null;
  const token = screenshotMode
    ? demoTokens.find((item) => item.id === tokenId)
    : savedToken;
  const activities = screenshotMode ? demoActivities : savedActivities;
  const clearTokenActivities = useActivityStore(
    (state) => state.clearTokenActivities,
  );
  const { i18n, t } = useLingui();
  const theme = useTheme();
  const { bottom } = useSafeAreaInsets();
  const sections = useMemo(() => {
    const days = new Map<
      string,
      { key: string; title: string; data: Activity[] }
    >();
    const formatter = new Intl.DateTimeFormat(i18n.locale, {
      dateStyle: "full",
    });
    for (const activity of activities
      .filter((entry) => entry.tokenId === tokenId)
      .sort((a, b) => b.timestamp - a.timestamp)) {
      const date = new Date(activity.timestamp);
      const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      const section = days.get(key) ?? {
        key,
        title: formatter.format(date),
        data: [],
      };
      section.data.push(activity);
      days.set(key, section);
    }
    return [...days.values()];
  }, [activities, tokenId, i18n.locale]);
  const confirmClear = useCallback(() => {
    if (!tokenId || screenshotMode) return;
    Alert.alert(
      t`Clear activity log?`,
      t`This permanently removes all activity for this token.`,
      [
        { text: t`Cancel`, style: "cancel" },
        {
          text: t`Clear`,
          style: "destructive",
          onPress: () => clearTokenActivities(tokenId),
        },
      ],
    );
  }, [clearTokenActivities, screenshotMode, t, tokenId]);

  if (!token) return <Redirect href="/" />;

  return (
    <>
      <Stack.Screen
        options={{ title: t`Activity Log`, headerTransparent: false }}
      />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          accessibilityLabel={t`Clear activity log`}
          hidden={screenshotMode || sections.length === 0}
          icon={process.env.EXPO_OS === "ios" ? "trash" : DeleteSymbol}
          tintColor={theme.error}
          onPress={confirmClear}
        />
      </Stack.Toolbar>
      <SectionList
        sections={sections}
        keyExtractor={(activity) => activity.id}
        renderItem={({ item }) => <ActivityRow activity={item} />}
        renderSectionHeader={({ section }) => (
          <View
            style={[styles.dayHeader, { backgroundColor: theme.background }]}
          >
            <ThemedText fontSize={Typography.fontSize14} fontWeight="semiBold">
              {section.title}
            </ThemedText>
          </View>
        )}
        ListHeaderComponent={
          <ThemedText
            themeColor="textSecondary"
            fontSize={Typography.fontSize14}
            style={styles.tokenLabel}
          >
            {token.label}
          </ThemedText>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <ThemedText
              fontSize={Typography.fontSize16}
              fontWeight="semiBold"
            >{t`No interactions yet`}</ThemedText>
          </View>
        }
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: bottom + Spacing.xl },
        ]}
        style={{ backgroundColor: theme.background }}
        stickySectionHeadersEnabled
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={5}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.xl },
  dayHeader: { paddingVertical: Spacing.md },
  empty: { alignItems: "center", paddingVertical: Spacing.xl },
  tokenLabel: { paddingVertical: Spacing.md },
});
