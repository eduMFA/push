import { SymbolView } from "@/components/symbol-view";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import {
  MAX_INLINE_FONT_SCALE,
  Radii,
  readableContent,
  Spacing,
  Typography,
} from "@/constants/theme";
import { OPEN_SOURCE_LICENSES } from "@/generated/open-source-licenses";
import { useTheme } from "@/hooks/use-theme";
import { Trans, useLingui } from "@lingui/react/macro";
import { Stack, useRouter } from "expo-router";
import {
  FlatList,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function LicensesScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useLingui();
  const { bottom, left, right } = useSafeAreaInsets();
  const licenseCount = OPEN_SOURCE_LICENSES.length;
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale > MAX_INLINE_FONT_SCALE;

  return (
    <>
      <FlatList
        style={{ marginLeft: left, marginRight: right }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          readableContent,
          styles.content,
          { paddingBottom: Spacing.xl * 2 + bottom },
        ]}
        data={OPEN_SOURCE_LICENSES}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <ThemedText style={styles.intro} themeColor="textSecondary">
            <Trans>
              eduMFA Push uses {licenseCount} open-source packages. Package
              details are generated from the installed production dependency
              graph.
            </Trans>
          </ThemedText>
        }
        ItemSeparatorComponent={() => (
          <ThemedView type="border" style={styles.divider} />
        )}
        renderItem={({ item, index }) => (
          <ThemedView
            type="backgroundSecondary"
            style={[
              index === 0 && styles.firstRow,
              index === OPEN_SOURCE_LICENSES.length - 1 && styles.lastRow,
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.name}
              accessibilityValue={{ text: `${item.version}, ${item.license}` }}
              onPress={() => {
                router.navigate({
                  pathname: "/settings/license",
                  params: { id: item.id },
                });
              }}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <View style={[styles.info, !largeText && styles.inline]}>
                <View style={styles.name}>
                  <ThemedText>{item.name}</ThemedText>
                  <ThemedText
                    fontSize={Typography.fontSize12}
                    themeColor="textSecondary"
                  >
                    {item.version}
                  </ThemedText>
                </View>
                <ThemedText
                  fontSize={Typography.fontSize14}
                  style={!largeText && styles.detail}
                  themeColor="textSecondary"
                >
                  {item.license}
                </ThemedText>
              </View>
              <SymbolView
                name={{ android: "chevron_right", ios: "chevron.right" }}
                size={14}
                tintColor={theme.textSecondary}
              />
            </Pressable>
          </ThemedView>
        )}
      />
      <Stack.Screen.Title>{t`Open-source licenses`}</Stack.Screen.Title>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: Spacing.lg,
  },
  detail: {
    maxWidth: "45%",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: Spacing.lg,
  },
  firstRow: {
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
  },
  info: {
    flex: 1,
    gap: Spacing.xxs,
  },
  inline: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.md,
  },
  intro: {
    paddingBottom: Spacing.lg,
  },
  lastRow: {
    borderBottomLeftRadius: Radii.xl,
    borderBottomRightRadius: Radii.xl,
  },
  name: {
    flexGrow: 1,
    flexShrink: 1,
    gap: Spacing.xxs,
  },
  pressed: {
    opacity: 0.55,
  },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.md,
    minHeight: 52,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
});
