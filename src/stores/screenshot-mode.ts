import {
  createSampleActivities,
  createSamplePushRequest,
} from "@/dev/sample-data";
import type { Activity } from "@/types/activity";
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
          activities: createSampleActivities(firstToken.id).reverse(),
          request:
            screen === "sign-in" ? createSamplePushRequest(firstToken) : null,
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
