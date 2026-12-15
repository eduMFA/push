import type { TokenColor, TokenIcon } from "@/types/token-appearance";
import type { MessageDescriptor } from "@lingui/core";
import { msg } from "@lingui/core/macro";
import type { AndroidSymbol, SFSymbol } from "expo-symbols";

export const tokenColors = {
  lavender: {
    label: msg`Lavender`,
    background: "#EDE5FF",
    foreground: "#3F267F",
  },
  blue: { label: msg`Sky blue`, background: "#DCEAFF", foreground: "#173868" },
  mint: { label: msg`Mint`, background: "#D8F3EF", foreground: "#12483D" },
  peach: { label: msg`Peach`, background: "#FADDCB", foreground: "#633017" },
  rose: { label: msg`Rose`, background: "#F6D6E4", foreground: "#682342" },
  yellow: {
    label: msg`Butter yellow`,
    background: "#FAEDBD",
    foreground: "#4E3D0C",
  },
} satisfies Record<
  TokenColor,
  { label: MessageDescriptor; background: string; foreground: string }
>;

export const tokenIcons = {
  education: {
    label: msg`Education`,
    symbol: { ios: "graduationcap", android: "school" },
  },
  work: {
    label: msg`Work`,
    symbol: { ios: "briefcase", android: "business_center" },
  },
  institution: {
    label: msg`Institution`,
    symbol: { ios: "building.columns", android: "account_balance" },
  },
  shield: { label: msg`Shield`, symbol: { ios: "shield", android: "shield" } },
  key: { label: msg`Key`, symbol: { ios: "key", android: "vpn_key" } },
  globe: { label: msg`Globe`, symbol: { ios: "globe", android: "language" } },
  mail: { label: msg`Mail`, symbol: { ios: "envelope", android: "mail" } },
  cloud: { label: msg`Cloud`, symbol: { ios: "cloud", android: "cloud" } },
} satisfies Record<
  TokenIcon,
  {
    label: MessageDescriptor;
    symbol: { ios: SFSymbol; android: AndroidSymbol };
  }
>;
