import { SymbolView } from "@/components/symbol-view";
import { MAX_INLINE_FONT_SCALE, Typography } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import CloseSymbol from "@expo/material-symbols/close.xml";
import ConstructionSymbol from "@expo/material-symbols/construction.xml";
import RefreshSymbol from "@expo/material-symbols/refresh.xml";
import SettingsSymbol from "@expo/material-symbols/settings.xml";
import {
  AnimatedVisibility,
  EnterTransition,
  ExitTransition,
  Host,
  Icon,
  IconButton,
  RNHostView,
  Row,
  Shape,
  Text,
  TextField,
  type TextFieldRef,
  useMaterialColors,
  useNativeState,
} from "@expo/ui/jetpack-compose";
import {
  fillMaxWidth,
  defaultMinSize,
  padding,
  semantics,
  size,
  weight,
} from "@expo/ui/jetpack-compose/modifiers";
import { useLingui } from "@lingui/react/macro";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  Image,
  Keyboard,
  Platform,
  StyleSheet,
  TextInput as ReactNativeTextInput,
  type TextInputInstance,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

const logoSource = require("../../assets/app-icons/icon-monochrome-android.png");
const usesLegacyAndroidIme =
  typeof Platform.Version === "number" && Platform.Version < 29;

const iconEnterTransition = EnterTransition.fadeIn({ initialAlpha: 0.6 }).plus(
  EnterTransition.slideInHorizontally({ initialOffsetX: 0.2 }),
);
const reverseIconExitTransition = ExitTransition.fadeOut({
  targetAlpha: 0.6,
}).plus(ExitTransition.slideOutHorizontally({ targetOffsetX: 0.2 }));
const searchTextStyle = {
  fontFamily: Typography.fontFamily,
  fontSize: Typography.fontSize16,
  fontWeight: "500",
} as const;
const appNameTextStyle = {
  fontFamily: Typography.fontFamilyBold,
  fontSize: Typography.fontSize20,
  fontWeight: "700",
} as const;

export type AndroidTokenSearchBarHandle = {
  blur: () => void;
};

type AndroidTokenSearchBarProps = {
  isRefreshing: boolean;
  onDevMenuPress?: () => void;
  onFocusChange?: (focused: boolean) => void;
  onQueryChange: (query: string) => void;
  onRefresh?: () => void;
  onSettingsPress: () => void;
  placeholder: string;
  query: string;
  searchEnabled: boolean;
};

export const AndroidTokenSearchBar = forwardRef<
  AndroidTokenSearchBarHandle,
  AndroidTokenSearchBarProps
>(function AndroidTokenSearchBar(
  {
    isRefreshing,
    onDevMenuPress,
    onFocusChange,
    onQueryChange,
    onRefresh,
    onSettingsPress,
    placeholder,
    query,
    searchEnabled,
  },
  forwardedRef,
) {
  const theme = useTheme();
  const { t } = useLingui();
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale > MAX_INLINE_FONT_SCALE;
  const { onSurface: leadingIconColor } = useMaterialColors();
  const nativeQuery = useNativeState(query);
  const inputRef = useRef<TextFieldRef>(null);
  const keyboardDismissTargetRef = useRef<TextInputInstance>(null);
  const isFocusedRef = useRef(false);
  const [isFocused, setIsFocused] = useState(false);
  const focusProgress = useSharedValue(0);

  const dismissInput = useCallback(() => {
    const wasFocused = isFocusedRef.current;

    void inputRef.current?.blur();
    Keyboard.dismiss();

    if (wasFocused) {
      isFocusedRef.current = false;
      setIsFocused(false);

      if (usesLegacyAndroidIme) {
        keyboardDismissTargetRef.current?.focus();
        requestAnimationFrame(() => {
          keyboardDismissTargetRef.current?.blur();
          Keyboard.dismiss();
        });
      }
    }
  }, []);

  useEffect(() => {
    focusProgress.value = withTiming(isFocused ? 1 : 0, { duration: 180 });
  }, [focusProgress, isFocused]);

  const logoAnimatedStyle = useAnimatedStyle(() => ({
    opacity: 1 - focusProgress.value,
    transform: [{ translateX: -4 * focusProgress.value }],
  }));
  const searchAnimatedStyle = useAnimatedStyle(() => ({
    opacity: focusProgress.value,
    transform: [{ translateX: 4 * (1 - focusProgress.value) }],
  }));

  useImperativeHandle(
    forwardedRef,
    () => ({
      blur: dismissInput,
    }),
    [dismissInput],
  );

  useEffect(() => {
    if (nativeQuery.get() !== query) {
      nativeQuery.set(query);
    }
  }, [nativeQuery, query]);

  useEffect(() => {
    if (searchEnabled) {
      return;
    }

    dismissInput();
    onFocusChange?.(false);
  }, [dismissInput, onFocusChange, searchEnabled]);

  const handleClose = () => {
    if (query) {
      nativeQuery.set("");
      onQueryChange("");
      void inputRef.current?.focus();
      return;
    }

    dismissInput();
  };

  const handleFocusChanged = (focused: boolean) => {
    isFocusedRef.current = focused;
    setIsFocused(focused);
    onFocusChange?.(focused);
  };

  const containerColor = theme.backgroundSecondary;

  const searchBar = (
    <Host matchContents={{ vertical: true }} style={styles.host}>
      <Row
        horizontalArrangement={{ spacedBy: 4 }}
        verticalAlignment="center"
        modifiers={[fillMaxWidth(), defaultMinSize({ minHeight: 56 })]}
      >
        {searchEnabled ? (
          <TextField
            ref={inputRef}
            value={nativeQuery}
            singleLine
            shape={Shape.Pill({})}
            colors={{
              cursorColor: theme.branding,
              focusedContainerColor: containerColor,
              unfocusedContainerColor: containerColor,
              focusedIndicatorColor: containerColor,
              unfocusedIndicatorColor: containerColor,
              focusedPlaceholderColor: theme.textSecondary,
              unfocusedPlaceholderColor: theme.textSecondary,
              focusedTextColor: theme.text,
              unfocusedTextColor: theme.text,
            }}
            keyboardOptions={{ imeAction: "search" }}
            textStyle={searchTextStyle}
            keyboardActions={{
              onSearch: () => {
                dismissInput();
              },
            }}
            modifiers={[
              weight(1),
              semantics({ contentDescription: placeholder }),
            ]}
            onFocusChanged={handleFocusChanged}
            onValueChange={onQueryChange}
          >
            {!largeText && (
              <TextField.LeadingIcon>
                <RNHostView matchContents>
                  <View aria-hidden style={styles.leadingIconContainer}>
                    <Animated.View
                      pointerEvents="none"
                      style={[styles.leadingIcon, logoAnimatedStyle]}
                    >
                      <Image
                        resizeMode="contain"
                        source={logoSource}
                        style={[styles.logo, { tintColor: leadingIconColor }]}
                      />
                    </Animated.View>
                    <Animated.View
                      pointerEvents="none"
                      style={[styles.leadingIcon, searchAnimatedStyle]}
                    >
                      <SymbolView
                        name={{ ios: "magnifyingglass", android: "search" }}
                        size={24}
                        tintColor={leadingIconColor}
                      />
                    </Animated.View>
                  </View>
                </RNHostView>
              </TextField.LeadingIcon>
            )}
            <TextField.Placeholder>
              <Text style={searchTextStyle}>{placeholder}</Text>
            </TextField.Placeholder>
            <TextField.TrailingIcon>
              <AnimatedVisibility
                visible={isFocused}
                enterTransition={iconEnterTransition}
                exitTransition={reverseIconExitTransition}
              >
                <IconButton onClick={handleClose} modifiers={[size(40, 40)]}>
                  <Icon
                    contentDescription={
                      query ? t`Clear search` : t`Close search`
                    }
                    source={CloseSymbol}
                    tint={theme.textSecondary}
                    size={22}
                  />
                </IconButton>
              </AnimatedVisibility>
            </TextField.TrailingIcon>
          </TextField>
        ) : (
          <Text
            color={theme.text as string}
            modifiers={[weight(1), padding(16, 0, 0, 0)]}
            style={appNameTextStyle}
          >
            eduMFA <Text color={theme.branding}>Push</Text>
          </Text>
        )}
        {onRefresh && !isFocused && (
          <IconButton
            enabled={!isRefreshing}
            modifiers={[size(48, 48)]}
            onClick={onRefresh}
          >
            <Icon
              contentDescription={t`Refresh`}
              source={RefreshSymbol}
              tint={theme.textSecondary}
              size={24}
            />
          </IconButton>
        )}
        {onDevMenuPress ? (
          <IconButton onClick={onDevMenuPress} modifiers={[size(48, 48)]}>
            <Icon
              contentDescription="Developer tools"
              source={ConstructionSymbol}
              tint={theme.textSecondary}
              size={24}
            />
          </IconButton>
        ) : null}
        <IconButton onClick={onSettingsPress} modifiers={[size(48, 48)]}>
          <Icon
            contentDescription={t`Settings`}
            source={SettingsSymbol}
            tint={theme.textSecondary}
            size={24}
          />
        </IconButton>
      </Row>
    </Host>
  );

  // The keyboard workaround must be available even without a leading icon.
  return (
    <>
      {searchBar}
      {usesLegacyAndroidIme && (
        <ReactNativeTextInput
          ref={keyboardDismissTargetRef}
          aria-hidden
          caretHidden
          showSoftInputOnFocus={false}
          style={styles.keyboardDismissTarget}
        />
      )}
    </>
  );
});

const styles = StyleSheet.create({
  host: {
    minHeight: 56,
    width: "100%",
  },
  keyboardDismissTarget: {
    height: 0,
    opacity: 0,
    position: "absolute",
    width: 0,
  },
  leadingIcon: {
    alignItems: "center",
    height: 32,
    justifyContent: "center",
    position: "absolute",
    width: 32,
  },
  leadingIconContainer: {
    height: 32,
    width: 32,
  },
  logo: {
    // The adaptive icon asset has transparent padding around the mark.
    height: 50,
    width: 50,
  },
});
