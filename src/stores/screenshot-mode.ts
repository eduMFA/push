import { createSamplePushRequest } from "@/dev/sample-data";
import { ActivityType, type Activity } from "@/types/activity";
import type { PushRequest } from "@/types/push-request";
import { PushTokenRolloutState, type PushToken } from "@/types/token";
import type { TokenAppearance } from "@/types/token-appearance";
import { requireOptionalNativeModule } from "expo";
import { create } from "zustand";

type ExpoDevMenu = {
  hideMenu(): Promise<void>;
  setToolsButtonVisible(visible: boolean): Promise<void>;
};

type ExpoDevMenuPreferences = {
  getPreferencesAsync(): Promise<{ showFloatingActionButton: boolean }>;
};

type ScreenshotModeState = {
  tokens: PushToken[] | null;
  activities: Activity[];
  request: PushRequest | null;
  start: (screen?: "tokens" | "sign-in") => Promise<void>;
  stop: () => Promise<void>;
  dismissRequest: () => void;
};

const demoAccounts = [
  ["Campus Portal", "Northbridge University", "education", "blue"],
  ["Staff Access", "Northbridge Research", "work", "mint"],
  ["Library Account", "Northbridge Library", "institution", "lavender"],
] as const satisfies readonly [
  string,
  string,
  TokenAppearance["icon"],
  TokenAppearance["color"],
][];

const signInTitle = "Safari on macOS";

function createDemoHistory(tokenId: string): Activity[] {
  const today = new Date();
  const events = [
    [0, 9, 41, ActivityType.PushApproved, signInTitle],
    [0, 9, 40, ActivityType.PushReceived, signInTitle],
    [1, 16, 23, ActivityType.PushDenied, "Chrome on Windows"],
    [1, 16, 22, ActivityType.PushReceived, "Chrome on Windows"],
    [1, 8, 15, ActivityType.PushApproved, signInTitle],
    [1, 8, 14, ActivityType.PushReceived, signInTitle],
    [3, 10, 5, ActivityType.EnrollmentCompleted],
    [3, 10, 4, ActivityType.EnrollmentStarted],
  ] as const;
  // Keep the entire sequence in the past, even during early morning captures.
  const offset =
    today.getHours() * 60 + today.getMinutes() < 9 * 60 + 41 ? 1 : 0;
  return events.map(([daysAgo, hour, minute, type, title], index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - daysAgo - offset);
    date.setHours(hour, minute, 0, 0);
    return {
      id: `demo-${index}`,
      tokenId,
      type,
      title,
      timestamp: date.getTime(),
    };
  });
}

function createDemoTokens(): PushToken[] {
  return demoAccounts.map(([label, issuer, icon, color], index) => ({
    id: `screenshot-demo-${index + 1}`,
    version: 1,
    label,
    issuer,
    callbackUrl: "https://login.example.edu/push",
    ttl: 10,
    enrollmentCredential: "",
    sslVerify: true,
    rolloutState: PushTokenRolloutState.Completed,
    appearance: { type: "icon", icon, color },
  }));
}

export const useScreenshotMode = create<ScreenshotModeState>((set, get) => {
  let changing = false;
  let restoreToolsButton = true;

  return {
    tokens: null,
    activities: [],
    request: null,
    dismissRequest: () => set({ request: null }),
    start: async (screen = "tokens") => {
      if (!__DEV__ || changing || get().tokens) return;
      changing = true;
      try {
        const menu = requireOptionalNativeModule<ExpoDevMenu>("ExpoDevMenu");
        const preferences =
          requireOptionalNativeModule<ExpoDevMenuPreferences>(
            "DevMenuPreferences",
          );
        restoreToolsButton =
          (await preferences?.getPreferencesAsync())
            ?.showFloatingActionButton ?? true;
        await menu?.hideMenu();
        await menu?.setToolsButtonVisible?.(false);
        const tokens = createDemoTokens();
        const firstToken = tokens[0];
        set({
          tokens,
          activities: createDemoHistory(firstToken.id),
          request:
            screen === "sign-in"
              ? {
                  ...createSamplePushRequest(firstToken),
                  title: signInTitle,
                  question: "Are you signing in to Campus Portal?",
                }
              : null,
        });
      } finally {
        changing = false;
      }
    },
    stop: async () => {
      if (!__DEV__ || changing || !get().tokens) return;
      changing = true;
      try {
        const menu = requireOptionalNativeModule<ExpoDevMenu>("ExpoDevMenu");
        await menu?.setToolsButtonVisible?.(restoreToolsButton);
        set({ tokens: null, activities: [], request: null });
      } finally {
        changing = false;
      }
    },
  };
});
