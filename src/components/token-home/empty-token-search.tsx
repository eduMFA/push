import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { Radii, Spacing, Typography } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { Trans } from "@lingui/react/macro";
import { SymbolView } from "expo-symbols";
import { StyleSheet } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

export function EmptyTokenSearch({ query }: { query: string }) {
  const theme = useTheme();

  return (
    <Animated.View
      entering={FadeIn}
      exiting={FadeOut}
      style={styles.noResultsWrapper}
    >
      <ThemedView style={styles.noResultsContainer}>
        <ThemedView type="backgroundSecondary" style={styles.noResultsIcon}>
          <SymbolView
            name={{ ios: "magnifyingglass", android: "search" }}
            size={32}
            tintColor={theme.textSecondary}
          />
        </ThemedView>
        <ThemedText
          fontSize={Typography.fontSize24}
          fontWeight="semiBold"
          style={styles.noResultsTitle}
        >
          <Trans>No tokens found</Trans>
        </ThemedText>
        <ThemedText
          fontWeight="light"
          style={styles.noResultsDescription}
          themeColor="textSecondary"
        >
          <Trans>Try another token name, issuer, or serial number.</Trans>
        </ThemedText>
        <ThemedView type="backgroundSecondary" style={styles.searchQueryChip}>
          <ThemedText
            fontSize={Typography.fontSize14}
            fontWeight="semiBold"
            numberOfLines={1}
            selectable
            style={styles.searchQueryText}
          >
            “{query}”
          </ThemedText>
        </ThemedView>
      </ThemedView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  noResultsContainer: {
    alignItems: "center",
    maxWidth: 360,
    paddingHorizontal: Spacing.xl,
  },
  noResultsDescription: {
    lineHeight: Typography.fontSize16 * 1.4,
    textAlign: "center",
  },
  noResultsIcon: {
    alignItems: "center",
    borderRadius: Radii.pill,
    height: 72,
    justifyContent: "center",
    marginBottom: Spacing.lg,
    width: 72,
  },
  noResultsTitle: {
    lineHeight: Typography.fontSize24 * 1.2,
    marginBottom: Spacing.sm,
    textAlign: "center",
  },
  noResultsWrapper: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
  },
  searchQueryChip: {
    borderRadius: Radii.pill,
    marginTop: Spacing.lg,
    maxWidth: "100%",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  searchQueryText: {
    textAlign: "center",
  },
});
