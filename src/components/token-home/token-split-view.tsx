import { TokenOverviewContent } from "@/components/token-detail/token-overview-content";
import { Spacing, readableContent } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import type { DevMenuSection } from "@/types/dev-menu";
import type { PushToken } from "@/types/token";
import {
  Button,
  Host,
  Menu,
  NavigationSplitView,
  type NavigationSplitViewColumn,
  type NavigationSplitViewVisibility,
  RNHostView,
  Toolbar,
  ToolbarItem,
  useNativeState,
} from "@expo/ui/swift-ui";
import {
  background,
  disabled,
  labelStyle,
  navigationBarTitleDisplayMode,
  navigationSplitViewColumnWidth,
  navigationSplitViewStyle,
  navigationTitle,
  searchable,
} from "@expo/ui/swift-ui/modifiers";
import { useLingui } from "@lingui/react/macro";
import { useRouter } from "expo-router";
import type { ReactElement } from "react";
import { ScrollView, StyleSheet, useWindowDimensions } from "react-native";

type TokenSplitViewProps = {
  children: ReactElement;
  token: PushToken;
  compactColumn: NavigationSplitViewColumn;
  columnVisibility: NavigationSplitViewVisibility;
  onColumnVisibilityChange: (visibility: NavigationSplitViewVisibility) => void;
  onCompactColumnChange: (column: NavigationSplitViewColumn) => void;
  devMenuSections: DevMenuSection[];
  searchText: string;
  onAdd: () => void;
  onDelete: (id: string) => void;
  onEdit: (id: string) => void;
  onRefresh?: () => void;
  isRefreshing: boolean;
  onRetry: (id: string) => void;
};

export function TokenSplitView({
  children,
  token,
  compactColumn,
  columnVisibility,
  onColumnVisibilityChange,
  onCompactColumnChange,
  devMenuSections,
  searchText,
  onAdd,
  onDelete,
  onEdit,
  onRefresh,
  isRefreshing,
  onRetry,
}: TokenSplitViewProps) {
  const { t } = useLingui();
  const router = useRouter();
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const query = useNativeState(searchText);

  return (
    <Host style={styles.container}>
      <NavigationSplitView
        modifiers={[navigationSplitViewStyle("balanced")]}
        preferredCompactColumn={compactColumn}
        columnVisibility={columnVisibility}
        onColumnVisibilityChange={onColumnVisibilityChange}
        onPreferredCompactColumnChange={onCompactColumnChange}
      >
        <NavigationSplitView.Sidebar>
          <Toolbar
            modifiers={[
              background(theme.background),
              navigationTitle(t`Tokens`),
              navigationBarTitleDisplayMode("large"),
              navigationSplitViewColumnWidth({
                min: 280,
                ideal: 350,
                max: 440,
              }),
              searchable(query, {
                placement: "sidebar",
                prompt: t`Search tokens`,
                onChange: (q) => router.setParams({ q }),
              }),
            ]}
          >
            <RNHostView>{children}</RNHostView>
            <Toolbar.Content>
              {onRefresh && (
                <ToolbarItem placement="topBarTrailing">
                  <Button
                    label={t`Refresh`}
                    systemImage="arrow.clockwise"
                    modifiers={[labelStyle("iconOnly"), disabled(isRefreshing)]}
                    onPress={onRefresh}
                  />
                </ToolbarItem>
              )}
              <ToolbarItem placement="topBarTrailing">
                <Button
                  label={t`Settings`}
                  systemImage="gearshape"
                  modifiers={[labelStyle("iconOnly")]}
                  onPress={() => router.navigate("/settings")}
                />
              </ToolbarItem>
              {__DEV__ && (
                <ToolbarItem
                  placement="topBarTrailing"
                  visibilityPriority="low"
                >
                  <Menu
                    label="DEV"
                    systemImage="hammer.fill"
                    modifiers={[labelStyle("iconOnly")]}
                  >
                    {devMenuSections.map((section) => (
                      <Menu
                        key={section.key}
                        label={section.title}
                        systemImage={section.iosIcon}
                      >
                        {section.actions.map((action) => (
                          <Button
                            key={action.key}
                            label={action.label}
                            systemImage={action.iosIcon}
                            role={
                              action.destructive ? "destructive" : "default"
                            }
                            modifiers={[disabled(!!action.disabled)]}
                            onPress={action.onPress}
                          />
                        ))}
                      </Menu>
                    ))}
                  </Menu>
                </ToolbarItem>
              )}
              <ToolbarItem placement="primaryAction">
                <Button
                  label={t`Add token`}
                  systemImage="plus"
                  modifiers={[labelStyle("iconOnly")]}
                  onPress={onAdd}
                />
              </ToolbarItem>
            </Toolbar.Content>
          </Toolbar>
        </NavigationSplitView.Sidebar>
        <NavigationSplitView.Detail>
          <Toolbar
            modifiers={[
              background(theme.background),
              navigationBarTitleDisplayMode("inline"),
            ]}
          >
            <RNHostView>
              <ScrollView
                key={token.id}
                style={styles.container}
                contentContainerStyle={[readableContent, styles.content]}
              >
                {/* SwiftUI's RNHostView can retain the previous text measurements
                    after a live Dynamic Type change. Preserve the scroll view. */}
                <TokenOverviewContent
                  key={fontScale}
                  token={token}
                  onRetryRollout={() => onRetry(token.id)}
                />
              </ScrollView>
            </RNHostView>
            <Toolbar.Content>
              <ToolbarItem placement="topBarTrailing">
                <Button
                  label={t`Edit`}
                  systemImage="square.and.pencil"
                  modifiers={[labelStyle("iconOnly")]}
                  onPress={() => onEdit(token.id)}
                />
              </ToolbarItem>
              <ToolbarItem placement="topBarTrailing">
                <Button
                  label={t`Delete`}
                  systemImage="trash"
                  role="destructive"
                  modifiers={[labelStyle("iconOnly")]}
                  onPress={() => onDelete(token.id)}
                />
              </ToolbarItem>
            </Toolbar.Content>
          </Toolbar>
        </NavigationSplitView.Detail>
      </NavigationSplitView>
    </Host>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { gap: Spacing.xl, padding: Spacing.xl },
});
