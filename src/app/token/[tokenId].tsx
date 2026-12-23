import {
  getEditableTokenFields,
  getParamValue,
} from "@/components/token-detail/token-detail-utils";
import { TokenEditContent } from "@/components/token-detail/token-edit-content";
import { TokenOverviewContent } from "@/components/token-detail/token-overview-content";
import { readableContent, Spacing } from "@/constants/theme";
import { useDeleteTokenConfirmation } from "@/hooks/use-delete-token-confirmation";
import { useTheme } from "@/hooks/use-theme";
import { useTokenStore } from "@/stores/token";
import { getTokenAppearance } from "@/types/token-appearance";
import type { EditableTokenFields } from "@/types/token-detail";
import ArrowBackSymbol from "@expo/material-symbols/arrow_back.xml";
import CheckSymbol from "@expo/material-symbols/check.xml";
import CloseSymbol from "@expo/material-symbols/close.xml";
import DeleteSymbol from "@expo/material-symbols/delete.xml";
import EditSymbol from "@expo/material-symbols/edit.xml";
import { useLingui } from "@lingui/react/macro";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Platform, StyleSheet, useColorScheme } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function TokenScrollView({
  animationKey,
  children,
  contentBottomInset,
  contentTopInset,
  keyboardShouldPersistTaps,
}: {
  animationKey: string;
  children: ReactNode;
  contentBottomInset: number;
  contentTopInset: number;
  keyboardShouldPersistTaps?: "always" | "handled" | "never";
}) {
  const theme = useTheme();
  const backgroundColor = theme.background;
  const { left, right } = useSafeAreaInsets();

  return (
    <Animated.ScrollView
      key={animationKey}
      automaticallyAdjustContentInsets
      contentContainerStyle={[
        readableContent,
        styles.content,
        {
          paddingBottom: Spacing.xl + contentBottomInset,
          paddingTop: contentTopInset,
        },
      ]}
      contentInsetAdjustmentBehavior="automatic"
      entering={FadeIn.duration(180)}
      exiting={FadeOut.duration(120)}
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      showsVerticalScrollIndicator={false}
      style={[
        styles.scroll,
        { backgroundColor, marginLeft: left, marginRight: right },
      ]}
    >
      {children}
    </Animated.ScrollView>
  );
}

export default function TokenDetails() {
  const params = useLocalSearchParams<{
    edit?: string | string[];
    tokenId?: string | string[];
  }>();
  const tokenId = getParamValue(params.tokenId);
  const token = useTokenStore((state) =>
    state.tokens.find((item) => item.id === tokenId),
  );
  const retryRollout = useTokenStore((state) => state.retryRollout);
  const updateToken = useTokenStore((state) => state.updateToken);
  const router = useRouter();
  const colorScheme = useColorScheme() || "light";
  const { bottom, top } = useSafeAreaInsets();
  const { t } = useLingui();
  const theme = useTheme();
  const transparentColor = theme.transparent;
  const tabBarBackgroundColor = theme.background;
  const headerStyle = useMemo(
    () => ({
      backgroundColor:
        Platform.OS === "ios" ? transparentColor : tabBarBackgroundColor,
    }),
    [tabBarBackgroundColor, transparentColor],
  );
  const confirmDeleteToken = useDeleteTokenConfirmation({
    onDeleted: router.back,
  });
  const [editableFields, setEditableFields] =
    useState<Partial<EditableTokenFields> | null>(null);
  const edit = getParamValue(params.edit);
  const shouldOpenEditing = edit === "1" || edit === "split";
  const activeEditableFields = useMemo(
    () =>
      token && (editableFields || shouldOpenEditing)
        ? { ...getEditableTokenFields(token), ...editableFields }
        : null,
    [editableFields, shouldOpenEditing, token],
  );
  const isEditing = activeEditableFields !== null;

  useEffect(() => {
    if (!token) {
      router.back();
    }
  }, [router, token]);

  const startEditing = useCallback(() => {
    if (!token) {
      return;
    }

    setEditableFields({});
  }, [setEditableFields, token]);

  const cancelEditing = useCallback(() => {
    if (edit === "split") {
      router.back();
      return;
    }
    setEditableFields(null);
    router.setParams({ edit: undefined });
  }, [edit, router]);

  const saveEditing = useCallback(() => {
    if (!token || !activeEditableFields) {
      return;
    }

    const label = activeEditableFields.label.trim();
    if (!label) {
      Alert.alert(t`Label required`, t`Enter a label for this token.`);
      return;
    }

    updateToken(token.id, {
      label,
      ...(editableFields?.appearance && {
        appearance: getTokenAppearance(
          editableFields.appearance,
          token.imageUrl,
        ),
      }),
    });
    cancelEditing();
  }, [
    activeEditableFields,
    cancelEditing,
    editableFields,
    t,
    token,
    updateToken,
  ]);

  return (
    <>
      <Stack.Screen options={{ title: isEditing ? t`Edit token` : "" }} />
      <Stack.Header
        hidden={Platform.OS === "android" && edit !== "split"}
        blurEffect={
          isLiquidGlassAvailable()
            ? undefined
            : colorScheme === "dark"
              ? "dark"
              : "light"
        }
        style={headerStyle}
      />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button
          accessibilityLabel={isEditing ? t`Cancel` : t`Back`}
          icon={
            isEditing
              ? process.env.EXPO_OS === "ios"
                ? "xmark"
                : CloseSymbol
              : process.env.EXPO_OS === "ios"
                ? "chevron.left"
                : ArrowBackSymbol
          }
          onPress={isEditing ? cancelEditing : () => router.back()}
        />
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          accessibilityLabel={t`Save`}
          hidden={!token || !isEditing}
          icon={process.env.EXPO_OS === "ios" ? undefined : CheckSymbol}
          onPress={saveEditing}
          variant="prominent"
        >
          {process.env.EXPO_OS === "ios" ? t`Save` : undefined}
        </Stack.Toolbar.Button>
        <Stack.Toolbar.Button
          accessibilityLabel={t`Edit`}
          hidden={!token || isEditing}
          icon={
            process.env.EXPO_OS === "ios" ? "square.and.pencil" : EditSymbol
          }
          onPress={startEditing}
        />
        <Stack.Toolbar.Button
          accessibilityLabel={t`Delete`}
          hidden={!token || isEditing}
          icon={process.env.EXPO_OS === "ios" ? "trash" : DeleteSymbol}
          onPress={() => {
            if (token) {
              confirmDeleteToken(token.id);
            }
          }}
          tintColor={theme.error}
        />
      </Stack.Toolbar>
      {token && (
        <TokenScrollView
          animationKey={isEditing ? "edit" : "overview"}
          contentBottomInset={Platform.OS === "android" ? bottom : 0}
          contentTopInset={
            Platform.OS === "android" ? (isEditing ? Spacing.lg : top) : 0
          }
          keyboardShouldPersistTaps={isEditing ? "handled" : undefined}
        >
          {activeEditableFields ? (
            <TokenEditContent
              token={token}
              fields={activeEditableFields}
              onChange={(changes) =>
                setEditableFields((fields) => ({
                  ...fields,
                  ...changes,
                }))
              }
            />
          ) : (
            <TokenOverviewContent
              token={token}
              onRetryRollout={() => retryRollout(token.id)}
            />
          )}
        </TokenScrollView>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.xl,
    paddingHorizontal: Spacing.xl,
  },
  scroll: {
    flex: 1,
  },
});
