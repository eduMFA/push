import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { AccessibilityInfo, Platform } from "react-native";
import {
  ReduceMotion,
  ReducedMotionConfig,
  useReducedMotion,
} from "react-native-reanimated";

const AccessibilityContext = createContext({
  boldText: false,
  increaseContrast: false,
  reduceMotion: false,
  reduceTransparency: false,
  screenReader: false,
});

export function useAccessibility() {
  return useContext(AccessibilityContext);
}

function usePreference(
  event:
    | "boldTextChanged"
    | "darkerSystemColorsChanged"
    | "highTextContrastChanged"
    | "reduceMotionChanged"
    | "reduceTransparencyChanged"
    | "screenReaderChanged",
  read: () => Promise<boolean>,
  initial = false,
) {
  const [enabled, setEnabled] = useState(initial);
  useEffect(() => {
    if (
      Platform.OS !== "ios" &&
      event !== "highTextContrastChanged" &&
      event !== "reduceMotionChanged" &&
      event !== "screenReaderChanged"
    ) {
      return;
    }

    // A change can arrive before the initial native query resolves.
    let pending = true;
    const subscription = AccessibilityInfo.addEventListener(event, (value) => {
      pending = false;
      setEnabled(value);
    });
    void read().then(
      (value) => {
        if (pending) setEnabled(value);
      },
      () => {},
    );
    return () => {
      pending = false;
      subscription.remove();
    };
  }, [event, read]);
  return enabled;
}

export function AccessibilityProvider({ children }: { children: ReactNode }) {
  // Reanimated only reads the system preference at startup.
  const initialMotion = useReducedMotion();
  const reduceMotion = usePreference(
    "reduceMotionChanged",
    AccessibilityInfo.isReduceMotionEnabled,
    initialMotion,
  );
  const reduceTransparency = usePreference(
    "reduceTransparencyChanged",
    AccessibilityInfo.isReduceTransparencyEnabled,
  );
  const boldText = usePreference(
    "boldTextChanged",
    AccessibilityInfo.isBoldTextEnabled,
  );
  const android = Platform.OS === "android";
  const increaseContrast = usePreference(
    android ? "highTextContrastChanged" : "darkerSystemColorsChanged",
    android
      ? AccessibilityInfo.isHighTextContrastEnabled
      : AccessibilityInfo.isDarkerSystemColorsEnabled,
  );
  const screenReader = usePreference(
    "screenReaderChanged",
    AccessibilityInfo.isScreenReaderEnabled,
  );

  return (
    <AccessibilityContext
      value={{
        boldText,
        increaseContrast,
        reduceMotion,
        reduceTransparency,
        screenReader,
      }}
    >
      {reduceMotion !== initialMotion && (
        <ReducedMotionConfig
          mode={reduceMotion ? ReduceMotion.Always : ReduceMotion.Never}
        />
      )}
      {children}
    </AccessibilityContext>
  );
}
