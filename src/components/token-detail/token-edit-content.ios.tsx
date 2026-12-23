import { TokenImage } from "@/components/token-image";
import { MAX_SEGMENTED_FONT_SCALE, Radii, Spacing } from "@/constants/theme";
import { tokenColorSwatches } from "@/constants/token-color-swatches";
import { useTheme } from "@/hooks/use-theme";
import {
  Divider,
  Host,
  HStack,
  Image,
  Label,
  LabeledContent,
  Menu,
  Picker,
  Text,
  TextField,
  VStack,
  useNativeState,
} from "@expo/ui/swift-ui";
import {
  accessibilityHidden,
  accessibilityLabel,
  accessibilityValue,
  autocorrectionDisabled,
  foregroundStyle,
  frame,
  menuIndicator,
  padding,
  pickerStyle,
  renderingMode,
  submitLabel,
  tag,
  textContentType,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { useLingui } from "@lingui/react/macro";
import type { ReactElement } from "react";
import {
  StyleSheet,
  View,
  useWindowDimensions,
  type ColorValue,
} from "react-native";
import { useTokenAppearanceOptions } from "./token-appearance-options";
import type { TokenEditContentProps } from "./token-edit-content.d";

const rowFrame = frame({
  minHeight: 52,
  maxWidth: Infinity,
  alignment: "leading",
});
const secondary = foregroundStyle({ type: "hierarchical", style: "secondary" });

function AppearancePickerRow<T extends string>({
  label,
  value,
  options,
  valueColor,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; icon: ReactElement }[];
  valueColor: ColorValue;
  onChange: (value: T) => void;
}) {
  const selected = options.find((option) => option.value === value);

  return (
    <LabeledContent label={label} modifiers={[rowFrame]}>
      <Menu
        modifiers={[
          menuIndicator("hidden"),
          tint(valueColor),
          accessibilityLabel(label),
          accessibilityValue(selected?.label ?? ""),
        ]}
        label={
          <HStack
            spacing={Spacing.xs}
            modifiers={[foregroundStyle(valueColor)]}
          >
            {selected?.icon}
            <Text>{selected?.label}</Text>
            <Image systemName="chevron.up.chevron.down" size={11} />
          </HStack>
        }
      >
        <Picker
          label={label}
          modifiers={[pickerStyle("inline")]}
          selection={value}
          onSelectionChange={onChange}
        >
          {options.map((option) => (
            <Label
              key={option.value}
              modifiers={[tag(option.value)]}
              title={option.label}
              icon={option.icon}
            />
          ))}
        </Picker>
      </Menu>
    </LabeledContent>
  );
}

export function TokenEditContent({
  token,
  fields,
  onChange,
}: TokenEditContentProps) {
  const { t } = useLingui();
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale > MAX_SEGMENTED_FONT_SCALE;
  const LabelStack = largeText ? VStack : HStack;
  const { appearance, label } = fields;
  const { color, icon, type } = appearance;
  const { modes, colors, icons } = useTokenAppearanceOptions(
    Boolean(token.imageUrl),
  );
  const labelState = useNativeState(label);

  return (
    <View style={styles.editor}>
      <TokenImage
        imageUrl={token.imageUrl}
        appearance={appearance}
        label={label}
        size="large"
        style={styles.preview}
      />
      <Host matchContents={{ vertical: true }} style={styles.modePicker}>
        <Picker
          label={t`Appearance`}
          modifiers={[pickerStyle(largeText ? "menu" : "segmented")]}
          selection={type}
          onSelectionChange={(type) =>
            onChange({ appearance: { ...appearance, type } })
          }
        >
          {modes.map(({ value, label }) => (
            <Text key={value} modifiers={[tag(value)]}>
              {label}
            </Text>
          ))}
        </Picker>
      </Host>
      <Host
        matchContents={{ vertical: true }}
        style={[styles.form, { backgroundColor: theme.backgroundSecondary }]}
      >
        <VStack
          alignment="leading"
          spacing={0}
          modifiers={[padding({ horizontal: Spacing.lg })]}
        >
          <LabelStack spacing={Spacing.md} modifiers={[rowFrame]}>
            <Text
              modifiers={[secondary, accessibilityHidden(true)]}
            >{t`Label`}</Text>
            <TextField
              text={labelState}
              placeholder={t`Label`}
              onTextChange={(label) => onChange({ label })}
              modifiers={[
                accessibilityLabel(t`Label`),
                autocorrectionDisabled(),
                submitLabel("done"),
                textContentType("name"),
              ]}
            />
          </LabelStack>
          {type === "icon" && (
            <>
              <Divider />
              <AppearancePickerRow
                label={t`Icon`}
                value={icon}
                valueColor={theme.textSecondary}
                options={icons.map(({ value, label, symbol }) => ({
                  value,
                  label,
                  icon: <Image systemName={symbol.ios} />,
                }))}
                onChange={(icon) =>
                  onChange({ appearance: { ...appearance, icon } })
                }
              />
            </>
          )}
          {type !== "image" && (
            <>
              <Divider />
              <AppearancePickerRow
                label={t`Background`}
                value={color}
                valueColor={theme.textSecondary}
                options={colors.map(({ value, label }) => ({
                  value,
                  label,
                  icon: (
                    <Image
                      uiImage={tokenColorSwatches[value]}
                      modifiers={[renderingMode("original")]}
                    />
                  ),
                }))}
                onChange={(color) =>
                  onChange({ appearance: { ...appearance, color } })
                }
              />
            </>
          )}
        </VStack>
      </Host>
    </View>
  );
}

const styles = StyleSheet.create({
  editor: {
    alignItems: "center",
    alignSelf: "center",
    gap: Spacing.xl,
    maxWidth: 480,
    paddingTop: Spacing.lg,
    width: "100%",
  },
  form: {
    alignSelf: "stretch",
    borderRadius: Radii.xl,
  },
  modePicker: {
    maxWidth: 270,
    width: "100%",
  },
  preview: {
    marginRight: 0,
  },
});
