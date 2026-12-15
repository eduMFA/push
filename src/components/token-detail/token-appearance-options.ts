import { tokenColors, tokenIcons } from "@/constants/token-appearance";
import type {
  TokenAppearance,
  TokenColor,
  TokenIcon,
} from "@/types/token-appearance";
import { useLingui } from "@lingui/react/macro";

export type TokenAppearancePickerProps = {
  appearance: TokenAppearance;
  hasImage: boolean;
  onChange: (appearance: TokenAppearance) => void;
};

export function useTokenAppearanceOptions(hasImage: boolean) {
  const { t, i18n } = useLingui();

  const modes: { value: TokenAppearance["type"]; label: string }[] = [
    { value: "monogram", label: t`Monogram` },
    { value: "icon", label: t`Icon` },
  ];
  if (hasImage) {
    modes.push({ value: "image", label: t`Logo` });
  }

  return {
    modes,
    colors: (Object.keys(tokenColors) as TokenColor[]).map((value) => ({
      value,
      label: i18n._(tokenColors[value].label),
    })),
    icons: (Object.keys(tokenIcons) as TokenIcon[]).map((value) => ({
      value,
      label: i18n._(tokenIcons[value].label),
      symbol: tokenIcons[value].symbol,
    })),
  };
}
