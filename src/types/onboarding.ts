import { SymbolView } from "expo-symbols";
import type { ComponentProps, ReactNode } from "react";

export type IconName = ComponentProps<typeof SymbolView>["name"];

export type OnboardingStep = {
  body: string;
  id: "welcome" | "notifications" | "privacy";
  title: ReactNode;
};

export type EasingFunction = (value: number) => number;
