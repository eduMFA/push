import { AndroidDevMenuSheet } from "@/components/android-dev-menu-sheet";
import {
  AndroidTokenSearchBar,
  type AndroidTokenSearchBarHandle,
} from "@/components/android-token-search-bar";
import { getSelectedToken } from "@/components/token-detail/token-detail-utils";
import { AndroidTokenPane } from "@/components/token-home/android-token-pane";
import { EmptyTokenList } from "@/components/token-home/empty-token-list";
import { EmptyTokenSearch } from "@/components/token-home/empty-token-search";
import { NotificationNotice } from "@/components/token-home/notification-notice";
import { TokenSplitView } from "@/components/token-home/token-split-view";
import { TokenListItem } from "@/components/token-list-item";
import {
  MAX_INLINE_FONT_SCALE,
  isAndroidTablet,
  readableContent,
  Spacing,
  canUseSplitView,
} from "@/constants/theme";
import { useAccessibility } from "@/hooks/use-accessibility";
import { useDeleteTokenConfirmation } from "@/hooks/use-delete-token-confirmation";
import { useDevMenu } from "@/hooks/use-dev-menu";
import { useTheme } from "@/hooks/use-theme";
import { useTokenRefresh } from "@/hooks/use-token-refresh";
import { useSettingsStore } from "@/stores/settings";
import { useTokenStore } from "@/stores/token";
import type { PushToken } from "@/types/token";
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
import type {
  NavigationSplitViewColumn,
  NavigationSplitViewVisibility,
} from "@expo/ui/swift-ui";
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
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  StyleSheet,
  useWindowDimensions,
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
  const tokens = useTokenStore((state) => state.tokens);
  const retryRollout = useTokenStore((state) => state.retryRollout);
  const isScreenFocused = useIsFocused();
  const devMenuSections = useDevMenu();
  const confirmDeleteToken = useDeleteTokenConfirmation();
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isAndroidDevMenuVisible, setIsAndroidDevMenuVisible] = useState(false);
  const { bottom, top, left, right } = useSafeAreaInsets();
  const { fontScale, width, height } = useWindowDimensions();
  const availableWidth = width - left - right;
  // Leave 368 dp for search and at least 392 dp for token details.
  const sideBySide = availableWidth >= 760;
  const androidSplit = Platform.OS === "android" && sideBySide;
  const [compactColumn, setCompactColumn] =
    useState<NavigationSplitViewColumn>("sidebar");
  // Keep the open detail when folding until the user returns to the list.
  const supportsAdaptiveSplitView =
    canUseSplitView(width) || compactColumn === "detail";
  const usesTokenPanes =
    supportsAdaptiveSplitView || androidSplit || isAndroidTablet;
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
  const largeText = fontScale > MAX_INLINE_FONT_SCALE;
  const inlineAdd =
    Platform.OS === "android" &&
    (availableWidth >= 600 || largeText) &&
    !hasTokens;
  const expandedFab = (!hasTokens || androidSplit) && !largeText;
  const [selectedId, setSelectedId] = useState<string>();
  // Remember the sidebar separately when it overlays the detail and when it fits alongside it.
  const [wideVisibility, setWideVisibility] =
    useState<NavigationSplitViewVisibility>("all");
  const [narrowVisibility, setNarrowVisibility] =
    useState<NavigationSplitViewVisibility>("automatic");
  const selectedToken = usesTokenPanes
    ? getSelectedToken(
        tokens,
        selectedId,
        androidSplit || supportsAdaptiveSplitView ? "split" : "compact",
      )
    : undefined;
  const selectToken = useCallback((id: string) => {
    setSelectedId(id);
    if (Platform.OS === "ios") {
      setCompactColumn("detail");
      setNarrowVisibility("detailOnly");
    }
  }, []);
  const { isRefreshing, onRefresh, onScroll } = useTokenRefresh(hasTokens);
  const { screenReader } = useAccessibility();
  const showRefreshButton = useSettingsStore(
    (state) => state.showRefreshButton,
  );
  const refreshAction =
    hasTokens && (screenReader || showRefreshButton) ? onRefresh : undefined;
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

  const handleOpenAddToken = useCallback(() => {
    playImpactSoftHaptic();
    router.navigate("/token/add");
  }, [router]);

  const editToken = useCallback(
    (id: string) => {
      if (usesTokenPanes) setSelectedId(id);
      router.push({
        pathname: "/token/[tokenId]",
        params: { edit: usesTokenPanes ? "split" : "1", tokenId: id },
      });
    },
    [router, usesTokenPanes],
  );

  const selectedTokenId = selectedToken?.id;
  const renderItem = useCallback(
    ({ item }: { item: PushToken }) => (
      <Animated.View
        entering={FadeIn}
        exiting={FadeOut}
        style={styles.tokenWrapper}
      >
        <TokenListItem
          token={item}
          selected={sideBySide && selectedTokenId === item.id}
          onSelect={usesTokenPanes ? selectToken : undefined}
          onEdit={editToken}
          onDelete={confirmDeleteToken}
          onRetry={retryRollout}
        />
      </Animated.View>
    ),
    [
      confirmDeleteToken,
      editToken,
      retryRollout,
      selectToken,
      selectedTokenId,
      sideBySide,
      usesTokenPanes,
    ],
  );

  const toolbarAddButton = (
    <Stack.Toolbar.Button
      accessibilityLabel={t`Add token`}
      icon="plus"
      variant="prominent"
      onPress={handleOpenAddToken}
    />
  );

  const iosHeader = (
    <>
      <Stack.Screen options={{ headerShown: true }} />
      <Stack.Screen.Title
        large={height >= 540}
        style={{ color: tabBarTintColor }}
      >
        {t`Tokens`}
      </Stack.Screen.Title>
      {hasTokens ? (
        <Stack.SearchBar
          placement={
            !supportsAdaptiveSplitView && isLiquidGlassAvailable()
              ? "integrated"
              : "stacked"
          }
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
        {refreshAction && (
          <Stack.Toolbar.Button
            accessibilityLabel={t`Refresh`}
            disabled={isRefreshing}
            icon="arrow.clockwise"
            onPress={refreshAction}
          />
        )}
        <Stack.Toolbar.Button
          accessibilityLabel={t`Settings`}
          icon={Icon.select({
            ios: "gearshape",
            android: SettingsSymbol,
          })}
          onPress={() => {
            router.navigate("/settings");
          }}
        />
        {__DEV__ && (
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
          (!isLiquidGlassAvailable() || supportsAdaptiveSplitView) &&
          hasTokens &&
          toolbarAddButton}
      </Stack.Toolbar>
    </>
  );

  const header =
    Platform.OS === "android" ? (
      <View
        style={[
          readableContent,
          styles.androidSearchHeader,
          { backgroundColor, paddingTop: top + Spacing.sm },
        ]}
      >
        <AndroidTokenSearchBar
          ref={androidSearchBarRef}
          query={searchText}
          placeholder={t`Search tokens`}
          searchEnabled={hasTokens}
          isRefreshing={isRefreshing}
          onRefresh={refreshAction}
          onFocusChange={setIsSearchFocused}
          onDevMenuPress={
            __DEV__
              ? () => {
                  dismissKeyboard();
                  setIsAndroidDevMenuVisible(true);
                }
              : undefined
          }
          onSettingsPress={() => {
            dismissKeyboard();
            router.navigate("/settings");
          }}
          onQueryChange={(query) => {
            router.setParams({ q: query });
          }}
        />
      </View>
    ) : (
      iosHeader
    );

  const footer =
    !supportsAdaptiveSplitView && isLiquidGlassAvailable() ? (
      <Stack.Toolbar placement="bottom">
        <Stack.Toolbar.SearchBarSlot />
        {hasTokens && toolbarAddButton}
      </Stack.Toolbar>
    ) : null;

  const androidDevMenuSheet =
    Platform.OS === "android" && __DEV__ ? (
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
    Platform.OS === "android" && isScreenFocused && !inlineAdd ? (
      <AndroidHost matchContents style={androidFabHostStyle}>
        <Box modifiers={[imePadding(), padding(0, 0, 0, fabSpacing)]}>
          <ExtendedFloatingActionButton
            expanded={expandedFab}
            onClick={handleOpenAddToken}
          >
            <ExtendedFloatingActionButton.Icon>
              <AndroidIcon
                source={AddSymbol}
                contentDescription={expandedFab ? undefined : t`Add token`}
              />
            </ExtendedFloatingActionButton.Icon>
            <ExtendedFloatingActionButton.Text>
              <Text style={styles.fabText}>{t`Add token`}</Text>
            </ExtendedFloatingActionButton.Text>
          </ExtendedFloatingActionButton>
        </Box>
      </AndroidHost>
    ) : null;

  const list = hasTokens ? (
    <KeyboardAvoidingView behavior="height" style={styles.listContainer}>
      <Animated.FlatList
        scrollToOverflowEnabled
        contentInsetAdjustmentBehavior="automatic"
        onScroll={onScroll}
        onScrollBeginDrag={dismissKeyboard}
        onTouchStart={dismissKeyboard}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        style={selectedToken ? undefined : { backgroundColor }}
        contentContainerStyle={[
          readableContent,
          styles.contentContainer,
          largeText && styles.smallGutters,
          // Leave room for the sidebar search field as Dynamic Type changes.
          supportsAdaptiveSplitView &&
            selectedToken &&
            sideBySide &&
            styles.sidebar,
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
          !searchQuery && !isSearchFocused ? NotificationNotice : undefined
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
      showAddButton={Platform.OS === "ios" || inlineAdd}
      dismissKeyboard={dismissKeyboard}
      onAddToken={handleOpenAddToken}
    />
  );

  if (Platform.OS === "android" && selectedToken) {
    return (
      <View
        style={[
          styles.androidPanes,
          { paddingLeft: left, paddingRight: right },
        ]}
      >
        {androidSplit && (
          <View style={styles.androidListPane}>
            {header}
            {list}
            {androidAddFab}
          </View>
        )}
        <AndroidTokenPane
          token={selectedToken}
          onBack={androidSplit ? undefined : () => setSelectedId(undefined)}
          onEdit={editToken}
          onDelete={confirmDeleteToken}
          onRetry={retryRollout}
        />
        {androidDevMenuSheet}
      </View>
    );
  }

  if (selectedToken) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false, title: t`Tokens` }} />
        <TokenSplitView
          token={selectedToken}
          compactColumn={compactColumn}
          columnVisibility={sideBySide ? wideVisibility : narrowVisibility}
          onColumnVisibilityChange={
            sideBySide ? setWideVisibility : setNarrowVisibility
          }
          onCompactColumnChange={setCompactColumn}
          devMenuSections={devMenuSections}
          searchText={searchText}
          onAdd={handleOpenAddToken}
          onDelete={confirmDeleteToken}
          onEdit={editToken}
          onRefresh={refreshAction}
          isRefreshing={isRefreshing}
          onRetry={retryRollout}
        >
          {list}
        </TokenSplitView>
      </>
    );
  }

  return (
    <>
      {header}
      {list}
      {androidAddFab}
      {androidDevMenuSheet}
      {footer}
    </>
  );
}

const styles = StyleSheet.create({
  androidListPane: {
    maxWidth: 432,
    minWidth: 368,
    width: "36%",
  },
  androidPanes: {
    flex: 1,
    flexDirection: "row",
  },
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
  sidebar: { paddingTop: Spacing.lg },
  smallGutters: { paddingHorizontal: Spacing.sm },
  tokenWrapper: {
    marginVertical: Spacing.sm,
  },
});
