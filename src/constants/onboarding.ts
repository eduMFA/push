import { getBrandColors, Spacing } from "@/constants/theme";

export const ONBOARDING_PANEL_GAP = Spacing.xl * 3;

export function getOnboardingAccents(
  scheme: "light" | "dark",
  increaseContrast: boolean,
) {
  const { branding } = getBrandColors(scheme, increaseContrast);
  if (!increaseContrast) return [branding, "#087F8C", "#6952C7"];
  return scheme === "dark"
    ? [branding, "#52C7CE", "#B7A2FF"]
    : [branding, "#08717D", "#6952C7"];
}

export const onboardingProgressInputRange = [0, 1, 2];
export const ONBOARDING_STEP_COUNT = onboardingProgressInputRange.length;
