import { ThemedText } from "@/components/themed-text";
import { TokenOverviewContent } from "@/components/token-detail/token-overview-content";
import {
  MAX_INLINE_FONT_SCALE,
  Radii,
  readableContent,
  Spacing,
  Typography,
} from "@/constants/theme";
import type { PushToken } from "@/types/token";
import ArrowBackSymbol from "@expo/material-symbols/arrow_back.xml";
import DeleteSymbol from "@expo/material-symbols/delete.xml";
import EditSymbol from "@expo/material-symbols/edit.xml";
import {
  BackHandler,
  Host,
  Icon,
  IconButton,
  Text,
  TopAppBar,
  useMaterialColors,
} from "@expo/ui/jetpack-compose";
import { useLingui } from "@lingui/react/macro";
import { useIsFocused } from "expo-router";
import {
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const titleStyle = { typography: "titleLarge" } as const;

type AndroidTokenPaneProps = {
  token: PushToken;
  onBack?: () => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onRetry: (id: string) => void;
};

export function AndroidTokenPane({
  token,
  onBack,
  onEdit,
  onDelete,
  onRetry,
}: AndroidTokenPaneProps) {
  const { t } = useLingui();
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale > MAX_INLINE_FONT_SCALE;
  const { top, bottom } = useSafeAreaInsets();
  const focused = useIsFocused();
  const { surface, surfaceContainerLow, error } = useMaterialColors();
  const backgroundColor = onBack ? surface : surfaceContainerLow;

  return (
    <View
      style={[
        styles.pane,
        !onBack && styles.inset,
        { backgroundColor, marginTop: top, marginBottom: bottom },
      ]}
    >
      <Host matchContents={{ vertical: true }}>
        {onBack && <BackHandler enabled={focused} onBack={onBack} />}
        <TopAppBar
          windowInsets={{}}
          colors={{ containerColor: backgroundColor }}
        >
          {onBack && (
            <TopAppBar.NavigationIcon>
              <IconButton onClick={onBack}>
                <Icon source={ArrowBackSymbol} contentDescription={t`Close`} />
              </IconButton>
            </TopAppBar.NavigationIcon>
          )}
          {!largeText && (
            <TopAppBar.Title>
              <Text style={titleStyle}>{t`Token details`}</Text>
            </TopAppBar.Title>
          )}
          <TopAppBar.Actions>
            <IconButton onClick={() => onEdit(token.id)}>
              <Icon source={EditSymbol} contentDescription={t`Edit`} />
            </IconButton>
            <IconButton onClick={() => onDelete(token.id)}>
              <Icon
                source={DeleteSymbol}
                tint={error}
                contentDescription={t`Delete`}
              />
            </IconButton>
          </TopAppBar.Actions>
        </TopAppBar>
      </Host>
      <ScrollView
        key={token.id}
        contentContainerStyle={[readableContent, styles.content]}
      >
        {largeText && (
          <ThemedText
            accessibilityRole="header"
            fontSize={Typography.fontSize20}
          >
            {t`Token details`}
          </ThemedText>
        )}
        <TokenOverviewContent
          token={token}
          onRetryRollout={() => onRetry(token.id)}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.xl,
    paddingBottom: Spacing.xl,
    paddingHorizontal: Spacing.xl,
  },
  inset: {
    borderRadius: Radii.xl,
    marginEnd: Spacing.lg,
    overflow: "hidden",
  },
  pane: { flex: 1 },
});
