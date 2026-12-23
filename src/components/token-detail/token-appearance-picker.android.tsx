import { MAX_SEGMENTED_FONT_SCALE, Spacing } from "@/constants/theme";
import { tokenColors } from "@/constants/token-appearance";
import { useTheme } from "@/hooks/use-theme";
import AccountBalanceSymbol from "@expo/material-symbols/account_balance.xml";
import BusinessCenterSymbol from "@expo/material-symbols/business_center.xml";
import CheckSymbol from "@expo/material-symbols/check.xml";
import CloudSymbol from "@expo/material-symbols/cloud.xml";
import LanguageSymbol from "@expo/material-symbols/language.xml";
import MailSymbol from "@expo/material-symbols/mail.xml";
import SchoolSymbol from "@expo/material-symbols/school.xml";
import ShieldSymbol from "@expo/material-symbols/shield.xml";
import VpnKeySymbol from "@expo/material-symbols/vpn_key.xml";
import {
  Box,
  Column,
  FlowRow,
  Host,
  Icon,
  RadioButton,
  Row,
  SegmentedButton,
  SingleChoiceSegmentedButtonRow,
  Text,
} from "@expo/ui/jetpack-compose";
import {
  background,
  clip,
  defaultMinSize,
  fillMaxSize,
  fillMaxWidth,
  height,
  paddingAll,
  selectable,
  selectableGroup,
  semantics,
  size,
  Shapes,
  weight,
} from "@expo/ui/jetpack-compose/modifiers";
import { useLingui } from "@lingui/react/macro";
import {
  useWindowDimensions,
  type ColorValue,
  type ImageSourcePropType,
} from "react-native";
import {
  type TokenAppearancePickerProps,
  useTokenAppearanceOptions,
} from "./token-appearance-options";

const iconSources = {
  education: SchoolSymbol,
  work: BusinessCenterSymbol,
  institution: AccountBalanceSymbol,
  shield: ShieldSymbol,
  key: VpnKeySymbol,
  globe: LanguageSymbol,
  mail: MailSymbol,
  cloud: CloudSymbol,
};
const sectionHeading = { fontWeight: "600" } as const;

function SectionHeading({
  label,
  value,
  valueColor,
}: {
  label: string;
  value?: string;
  valueColor: ColorValue;
}) {
  return (
    <FlowRow horizontalArrangement="spaceBetween" modifiers={[fillMaxWidth()]}>
      <Text style={sectionHeading}>{label}</Text>
      <Text color={valueColor}>{value}</Text>
    </FlowRow>
  );
}

function ArtworkButton({
  label,
  colors,
  selected,
  source,
  onPress,
}: {
  label: string;
  colors: { background: ColorValue; foreground: ColorValue };
  selected: boolean;
  source?: ImageSourcePropType;
  onPress: () => void;
}) {
  const tileSize = source ? 40 : 36;
  const shape = source ? Shapes.RoundedCorner(10) : Shapes.Circle;

  return (
    <Box
      contentAlignment="center"
      modifiers={[
        ...(source ? [weight(1), height(48)] : [size(48, 48)]),
        clip(Shapes.RoundedCorner(12)),
        semantics({ contentDescription: label }),
        selectable(selected, onPress, "radioButton"),
      ]}
    >
      <Box
        contentAlignment="center"
        modifiers={[
          size(tileSize, tileSize),
          clip(shape),
          background(selected ? colors.foreground : colors.background),
          paddingAll(selected ? 2 : 0),
        ]}
      >
        <Box
          contentAlignment="center"
          modifiers={[
            fillMaxSize(),
            clip(source ? Shapes.RoundedCorner(8) : Shapes.Circle),
            background(colors.background),
          ]}
        >
          {(source || selected) && (
            <Icon
              source={source ?? CheckSymbol}
              tint={colors.foreground}
              size={source ? 22 : 18}
            />
          )}
        </Box>
      </Box>
    </Box>
  );
}

export function TokenAppearancePicker({
  appearance,
  hasImage,
  onChange,
}: TokenAppearancePickerProps) {
  const { t } = useLingui();
  const theme = useTheme();
  const { modes, colors, icons } = useTokenAppearanceOptions(hasImage);
  const { type, color, icon } = appearance;
  const { fontScale } = useWindowDimensions();

  const iconButtons = icons.map(({ value, label }) => (
    <ArtworkButton
      key={value}
      label={label}
      colors={
        value === icon
          ? tokenColors[color]
          : { background: theme.fill, foreground: theme.text }
      }
      selected={value === icon}
      source={iconSources[value]}
      onPress={() => onChange({ ...appearance, icon: value })}
    />
  ));

  return (
    <Host matchContents={{ vertical: true }}>
      <Column
        verticalArrangement={{ spacedBy: Spacing.md }}
        modifiers={[fillMaxWidth()]}
      >
        {fontScale > MAX_SEGMENTED_FONT_SCALE ? (
          <Column modifiers={[fillMaxWidth(), selectableGroup()]}>
            {modes.map(({ value, label }) => (
              <Row
                key={value}
                verticalAlignment="center"
                horizontalArrangement={{ spacedBy: Spacing.md }}
                modifiers={[
                  fillMaxWidth(),
                  defaultMinSize({ minHeight: 48 }),
                  selectable(
                    value === type,
                    () => onChange({ ...appearance, type: value }),
                    "radioButton",
                  ),
                ]}
              >
                <RadioButton selected={value === type} />
                <Text modifiers={[weight(1)]}>{label}</Text>
              </Row>
            ))}
          </Column>
        ) : (
          <SingleChoiceSegmentedButtonRow modifiers={[fillMaxWidth()]}>
            {modes.map(({ value, label }) => (
              <SegmentedButton
                key={value}
                // Keep room for the checkmark when a segment becomes selected.
                modifiers={[weight(label.length + 8)]}
                selected={value === type}
                onClick={() => onChange({ ...appearance, type: value })}
              >
                <SegmentedButton.Label>
                  <Text>{label}</Text>
                </SegmentedButton.Label>
              </SegmentedButton>
            ))}
          </SingleChoiceSegmentedButtonRow>
        )}
        {type !== "image" && (
          <Column verticalArrangement={{ spacedBy: Spacing.xs }}>
            <SectionHeading
              label={t`Color`}
              value={colors.find((option) => option.value === color)?.label}
              valueColor={theme.textSecondary}
            />
            <FlowRow
              horizontalArrangement="spaceBetween"
              modifiers={[fillMaxWidth(), selectableGroup()]}
            >
              {colors.map(({ value, label }) => (
                <ArtworkButton
                  key={value}
                  label={label}
                  colors={tokenColors[value]}
                  selected={value === color}
                  onPress={() => onChange({ ...appearance, color: value })}
                />
              ))}
            </FlowRow>
          </Column>
        )}
        {type === "icon" && (
          <Column
            verticalArrangement={{ spacedBy: Spacing.xs }}
            modifiers={[fillMaxWidth(), selectableGroup()]}
          >
            <SectionHeading
              label={t`Icon`}
              value={icons.find((option) => option.value === icon)?.label}
              valueColor={theme.textSecondary}
            />
            <Row modifiers={[fillMaxWidth()]}>{iconButtons.slice(0, 4)}</Row>
            <Row modifiers={[fillMaxWidth()]}>{iconButtons.slice(4)}</Row>
          </Column>
        )}
      </Column>
    </Host>
  );
}
