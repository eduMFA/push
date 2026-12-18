import { AndroidDevMenuSheet } from "@/components/android-dev-menu-sheet";
import {
  AndroidTokenSearchBar,
  type AndroidTokenSearchBarHandle,
} from "@/components/android-token-search-bar";
import { EmptyTokenList } from "@/components/token-home/empty-token-list";
import { EmptyTokenSearch } from "@/components/token-home/empty-token-search";
import { NotificationNotice } from "@/components/token-home/notification-notice";
import { TokenListItem } from "@/components/token-list-item";
import { Spacing } from "@/constants/theme";
import { useDeleteTokenConfirmation } from "@/hooks/use-delete-token-confirmation";
import { useDevMenu } from "@/hooks/use-dev-menu";
import { useTheme } from "@/hooks/use-theme";
import { useTokenRefresh } from "@/hooks/use-token-refresh";
import { useToken } from "@/hooks/use-token";
import { useScreenshotMode } from "@/stores/screenshot-mode";
import type { PushToken } from "@/types/token";
import { PushTokenRolloutState } from "@/types/token";
import type { TokenAction } from "@/types/token-actions";
import { playImpactSoftHaptic } from "@/utils/haptics";
import AddSymbol from "@expo/material-symbols/add.xml";
import CodeSymbol from "@expo/material-symbols/code.xml";
import SettingsSymbol from "@expo/material-symbols/settings.xml";
import { Icon } from "@expo/ui";
import {
  Host as AndroidHost,
  Icon as AndroidIcon,
  Box,
  ExtendedFloatingActionButton,
  Text,
} from "@expo/ui/jetpack-compose";
import { imePadding, padding } from "@expo/ui/jetpack-compose/modifiers";
import { useLingui } from "@lingui/react/macro";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import {
  Stack,
  useIsFocused,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  StyleSheet,
  View,
} from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function Tokens() {
  const router = useRouter();
  const { tokens: savedTokens, rolloutToken } = useToken();
  const demoTokens = useScreenshotMode((state) => state.tokens);
  const stopScreenshotMode = useScreenshotMode((state) => state.stop);
  const screenshotMode = __DEV__ && demoTokens !== null;
  const tokens = screenshotMode ? demoTokens : savedTokens;
  const isScreenFocused = useIsFocused();
  const devMenuSections = useDevMenu();
  const confirmDeleteToken = useDeleteTokenConfirmation();
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isAndroidDevMenuVisible, setIsAndroidDevMenuVisible] = useState(false);
  const { bottom, top } = useSafeAreaInsets();
  const theme = useTheme();
  const androidSearchBarRef = useRef<AndroidTokenSearchBarHandle>(null);
  const backgroundColor = theme.background;
  const { t } = useLingui();
  const tabBarTintColor = theme.text;
  const transparentColor = theme.transparent;
  const tabBarBackgroundColor = theme.background;
  const refreshControlColor =
    Platform.OS === "android" ? theme.branding : theme.text;
  const refreshControlProgressBackgroundColor =
    Platform.OS === "android" ? theme.backgroundSecondary : undefined;

  useEffect(() => {
    if (Platform.OS !== "android") {
      return;
    }

    const showSubscription = Keyboard.addListener("keyboardDidShow", () => {
      setIsKeyboardVisible(true);
    });
    const hideSubscription = Keyboard.addListener("keyboardDidHide", () => {
      setIsKeyboardVisible(false);
    });

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  const params = useLocalSearchParams<{ q?: string }>();

  const searchText = params?.q?.trim() || "";
  const searchQuery = searchText.toLowerCase();
  const hasTokens = tokens.length > 0;
  const { isRefreshing, onRefresh, onScroll } = useTokenRefresh(
    hasTokens && !screenshotMode,
  );
  const stackHeaderStyle = useMemo(
    () => ({
      backgroundColor: isLiquidGlassAvailable()
        ? transparentColor
        : tabBarBackgroundColor,
    }),
    [tabBarBackgroundColor, transparentColor],
  );

  const filteredTokens = useMemo(() => {
    if (!searchQuery) {
      return tokens;
    }

    return tokens.filter((token) => {
      return [token.label, token.issuer, token.id]
        .filter((value): value is string => Boolean(value))
        .some((value) => value.toLowerCase().includes(searchQuery));
    });
  }, [searchQuery, tokens]);

  const dismissKeyboard = () => {
    androidSearchBarRef.current?.blur();
    Keyboard.dismiss();
  };

  useEffect(() => {
    if (screenshotMode) {
      router.setParams({ q: undefined });
    }
  }, [router, screenshotMode]);

  const handleSettingsPress = () => {
    dismissKeyboard();
    if (screenshotMode) {
      void stopScreenshotMode().catch(() => {
        Alert.alert("Could not exit Screenshot Mode");
      });
      return;
    }
    router.navigate("/settings");
  };

  const handleOpenAddToken = useCallback(() => {
    playImpactSoftHaptic();
    router.navigate("/token/add");
  }, [router]);

  const renderItem = useCallback(
    ({ item }: { item: PushToken }) => {
      const primaryTokenAction: TokenAction = PushTokenRolloutState.isFailed(
        item.rolloutState,
      )
        ? {
            iosIcon: "arrow.clockwise",
            key: "refresh",
            label: t`Retry Rollout`,
            onPress: () => rolloutToken(item.id),
          }
        : {
            iosIcon: "square.and.pencil",
            key: "edit",
            label: t`Edit`,
            onPress: () => {
              router.push({
                pathname: "/token/[tokenId]",
                params: { edit: "1", tokenId: item.id },
              });
            },
          };
      const tokenActions: TokenAction[] = [
        primaryTokenAction,
        {
          destructive: true,
          iosIcon: "trash",
          key: "delete",
          label: t`Delete`,
          onPress: () => confirmDeleteToken(item.id),
        },
      ];
      const isRolloutFinished = PushTokenRolloutState.isFinished(
        item.rolloutState,
      );

      return (
        <Animated.View
          key={item.id}
          entering={FadeIn}
          exiting={FadeOut}
          style={styles.tokenWrapper}
        >
          <TokenListItem
            actions={screenshotMode ? [] : tokenActions}
            isRolloutFinished={isRolloutFinished}
            token={item}
          />
        </Animated.View>
      );
    },
    [confirmDeleteToken, rolloutToken, router, screenshotMode, t],
  );

  const toolbarAddButton = (
    <Stack.Toolbar.Button
      icon="plus"
      variant="prominent"
      onPress={handleOpenAddToken}
    />
  );

  const iosHeader = (
    <>
      <Stack.Screen.Title large style={{ color: tabBarTintColor }}>
        Tokens
      </Stack.Screen.Title>
      {hasTokens ? (
        <Stack.SearchBar
          placement={isLiquidGlassAvailable() ? "integrated" : "stacked"}
          headerIconColor={tabBarTintColor}
          tintColor={tabBarTintColor}
          textColor={tabBarTintColor}
          placeholder={t`Search tokens`}
          onBlur={() => {
            setIsSearchFocused(false);
          }}
          onChangeText={(event) => {
            router.setParams({
              q: event.nativeEvent.text,
            });
          }}
          onFocus={() => {
            setIsSearchFocused(true);
          }}
        />
      ) : null}

      <Stack.Header style={stackHeaderStyle} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          accessibilityLabel={
            screenshotMode ? "Exit Screenshot Mode" : undefined
          }
          icon={Icon.select({
            ios: "gearshape",
            android: SettingsSymbol,
          })}
          onPress={handleSettingsPress}
        />
        {__DEV__ && !screenshotMode && (
          <Stack.Toolbar.Menu
            icon={Icon.select({
              ios: "hammer.fill",
              android: CodeSymbol,
            })}
          >
            <Stack.Toolbar.Label>DEV</Stack.Toolbar.Label>
            {devMenuSections.map((section) => (
              <Stack.Toolbar.Menu icon={section.iosIcon} key={section.key}>
                <Stack.Toolbar.Label>{section.title}</Stack.Toolbar.Label>
                {section.actions.map((action) => (
                  <Stack.Toolbar.MenuAction
                    destructive={action.destructive}
                    disabled={action.disabled}
                    icon={action.iosIcon}
                    key={action.key}
                    onPress={action.onPress}
                  >
                    {action.label}
                  </Stack.Toolbar.MenuAction>
                ))}
              </Stack.Toolbar.Menu>
            ))}
          </Stack.Toolbar.Menu>
        )}
        {Platform.OS === "ios" &&
          !isLiquidGlassAvailable() &&
          hasTokens &&
          toolbarAddButton}
      </Stack.Toolbar>
    </>
  );

  const header =
    Platform.OS === "android" ? (
      <View
        style={[
          styles.androidSearchHeader,
          { backgroundColor, paddingTop: top + Spacing.sm },
        ]}
      >
        <AndroidTokenSearchBar
          ref={androidSearchBarRef}
          query={searchText}
          placeholder={t`Search tokens`}
          searchEnabled={hasTokens}
          onFocusChange={setIsSearchFocused}
          onDevMenuPress={
            __DEV__ && !screenshotMode
              ? () => {
                  dismissKeyboard();
                  setIsAndroidDevMenuVisible(true);
                }
              : undefined
          }
          onSettingsPress={handleSettingsPress}
          settingsAccessibilityLabel={
            screenshotMode ? "Exit Screenshot Mode" : undefined
          }
          onQueryChange={(query) => {
            router.setParams({ q: query });
          }}
        />
      </View>
    ) : (
      iosHeader
    );

  const footer = isLiquidGlassAvailable() ? (
    <Stack.Toolbar placement="bottom">
      <Stack.Toolbar.SearchBarSlot />
      {hasTokens && toolbarAddButton}
    </Stack.Toolbar>
  ) : null;

  const androidDevMenuSheet =
    Platform.OS === "android" && __DEV__ && !screenshotMode ? (
      <AndroidDevMenuSheet
        sections={devMenuSections}
        visible={isAndroidDevMenuVisible}
        onDismissRequest={() => {
          setIsAndroidDevMenuVisible(false);
        }}
      />
    ) : null;

  const shouldAvoidBottomInset = isKeyboardVisible && Keyboard.isVisible();
  const usesLegacyAndroidInsets =
    Platform.OS === "android" &&
    typeof Platform.Version === "number" &&
    Platform.Version < 29;
  const fabSpacing =
    shouldAvoidBottomInset && usesLegacyAndroidInsets ? Spacing.xl : Spacing.lg;
  const androidFabHostStyle = [
    styles.fabHost,
    { bottom: shouldAvoidBottomInset ? 0 : bottom },
  ];

  const androidAddFab =
    Platform.OS === "android" && isScreenFocused ? (
      <AndroidHost matchContents style={androidFabHostStyle}>
        <Box modifiers={[imePadding(), padding(0, 0, 0, fabSpacing)]}>
          <ExtendedFloatingActionButton
            expanded={!hasTokens}
            onClick={() => {
              router.navigate("/token/add");
            }}
          >
            <ExtendedFloatingActionButton.Icon>
              <AndroidIcon source={AddSymbol} />
            </ExtendedFloatingActionButton.Icon>
            <ExtendedFloatingActionButton.Text>
              <Text style={styles.fabText}>{t`Add token`}</Text>
            </ExtendedFloatingActionButton.Text>
          </ExtendedFloatingActionButton>
        </Box>
      </AndroidHost>
    ) : null;

  return (
    <>
      {header}
      {hasTokens ? (
        <KeyboardAvoidingView behavior="height" style={styles.listContainer}>
          <Animated.FlatList
            scrollToOverflowEnabled
            contentInsetAdjustmentBehavior="automatic"
            onScroll={onScroll}
            onScrollBeginDrag={dismissKeyboard}
            onTouchStart={dismissKeyboard}
            scrollEventThrottle={16}
            keyboardShouldPersistTaps="handled"
            style={{ backgroundColor }}
            contentContainerStyle={[
              styles.contentContainer,
              {
                paddingBottom: Platform.select({
                  android: filteredTokens.length > 0 ? 100 + bottom : 0,
                  default: 0,
                }),
              },
            ]}
            renderItem={renderItem}
            data={filteredTokens}
            keyExtractor={(item) => item.id}
            itemLayoutAnimation={LinearTransition}
            ListEmptyComponent={<EmptyTokenSearch query={searchText} />}
            ListHeaderComponent={
              !screenshotMode && !searchQuery && !isSearchFocused
                ? NotificationNotice
                : undefined
            }
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={onRefresh}
                title={t`Refreshing...`}
                tintColor={refreshControlColor}
                titleColor={refreshControlColor}
                colors={[refreshControlColor]}
                progressBackgroundColor={refreshControlProgressBackgroundColor}
              />
            }
          />
        </KeyboardAvoidingView>
      ) : (
        <EmptyTokenList
          dismissKeyboard={dismissKeyboard}
          onAddToken={handleOpenAddToken}
        />
      )}
      {androidAddFab}
      {androidDevMenuSheet}
      {footer}
    </>
  );
}

const styles = StyleSheet.create({
  androidSearchHeader: {
    paddingBottom: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  contentContainer: {
    flexGrow: 1,
    paddingHorizontal: Spacing.lg,
  },
  fabHost: {
    position: "absolute",
    right: Spacing.lg,
    zIndex: 10,
  },
  fabText: {
    fontWeight: "bold",
  },
  listContainer: {
    flex: 1,
  },
  tokenWrapper: {
    marginVertical: Spacing.sm,
  },
});
