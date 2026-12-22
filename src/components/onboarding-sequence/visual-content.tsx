import { StaticColors } from "@/constants/theme";
import type { OnboardingStep } from "@/types/onboarding";
import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";

const artwork = {
  welcome: require("../../../assets/feature-mockups/in-app/welcome.svg"),
  notifications: require("../../../assets/feature-mockups/in-app/notifications.svg"),
  manualReview: require("../../../assets/feature-mockups/in-app/manual-review.svg"),
  privacy: require("../../../assets/feature-mockups/in-app/reports.svg"),
};

type Props = {
  step: OnboardingStep["id"];
  pushUnavailable: boolean;
};

export function OnboardingArtwork({ step, pushUnavailable }: Props) {
  const key =
    step === "notifications" && pushUnavailable ? "manualReview" : step;
  return (
    <View
      style={styles.frame}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Image
        contentFit="contain"
        source={artwork[key]}
        style={StyleSheet.absoluteFill}
      />
      {step === "welcome" && (
        <Image
          contentFit="contain"
          source={require("../../../assets/app-icons/edumfa.icon/Assets/logo.svg")}
          style={styles.logo}
          tintColor={StaticColors.white}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    width: "100%",
  },
  // Center the logo in the 300 × 160 illustration at either limiting dimension.
  logo: { height: "50%", width: "26.67%" },
});
