import { ThemedText } from "@/components/themed-text";
import { TokenImage } from "@/components/token-image";
import { Radii, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { useLingui } from "@lingui/react/macro";
import { StyleSheet, View } from "react-native";
import { TokenAppearancePicker } from "./token-appearance-picker";
import { TokenEditForm } from "./token-edit-form";
import type { TokenEditContentProps } from "./token-edit-content.d";

export function TokenEditContent({
  token,
  fields,
  onChange,
}: TokenEditContentProps) {
  const { t } = useLingui();
  const theme = useTheme();

  return (
    <View style={styles.editor}>
      <TokenImage
        imageUrl={token.imageUrl}
        appearance={fields.appearance}
        label={fields.label}
        size="large"
        style={styles.editImage}
        animated
      />
      <TokenEditForm
        key={token.id}
        label={fields.label}
        onLabelChange={(label) => onChange({ label })}
      />
      <View
        style={[
          styles.appearance,
          { backgroundColor: theme.backgroundSecondary },
        ]}
      >
        <ThemedText accessibilityRole="header" fontWeight="semiBold">
          {t`Appearance`}
        </ThemedText>
        <TokenAppearancePicker
          appearance={fields.appearance}
          hasImage={Boolean(token.imageUrl)}
          onChange={(appearance) => onChange({ appearance })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  appearance: {
    borderRadius: Radii.xl,
    gap: Spacing.md,
    padding: Spacing.lg,
  },
  editImage: {
    alignSelf: "center",
    marginRight: 0,
  },
  editor: {
    alignSelf: "center",
    gap: Spacing.lg,
    maxWidth: 480,
    width: "100%",
  },
});
