import {
  createSampleActivities,
  createSamplePushRequest,
} from "@/dev/sample-data";
import { useToken } from "@/hooks/use-token";
import { useActivityStore } from "@/stores/activity";
import { usePushRequestStore } from "@/stores/push-request";
import { useScreenshotMode } from "@/stores/screenshot-mode";
import { useSettingsStore } from "@/stores/settings";
import type { DevMenuSection } from "@/types/dev-menu";
import { PushTokenRolloutState, type PushToken } from "@/types/token";
import AddCircleSymbol from "@expo/material-symbols/add_circle.xml";
import CancelSymbol from "@expo/material-symbols/cancel.xml";
import CheckCircleSymbol from "@expo/material-symbols/check_circle.xml";
import ClearAllSymbol from "@expo/material-symbols/clear_all.xml";
import CodeSymbol from "@expo/material-symbols/code.xml";
import DeleteSymbol from "@expo/material-symbols/delete.xml";
import ImageSymbol from "@expo/material-symbols/image.xml";
import KeySymbol from "@expo/material-symbols/key.xml";
import NotificationAddSymbol from "@expo/material-symbols/notification_add.xml";
import NotificationsSymbol from "@expo/material-symbols/notifications.xml";
import PlayArrowSymbol from "@expo/material-symbols/play_arrow.xml";
import QrCodeScannerSymbol from "@expo/material-symbols/qr_code_scanner.xml";
import RestartAltSymbol from "@expo/material-symbols/restart_alt.xml";
import SyncSymbol from "@expo/material-symbols/sync.xml";
import { useRouter } from "expo-router";
import { Alert, Image, type ImageSourcePropType } from "react-native";

const sampleArtwork: ImageSourcePropType = require("../../assets/app-icons/icon-default.png");

function createSampleTokens(amount: number): PushToken[] {
  const batchId = Date.now();

  return Array.from({ length: amount }, (_, offset) => {
    const index = offset + 1;
    const id = `sample-university-${batchId}-${index}`;

    return {
      id,
      version: 1,
      label: `University ${index}`,
      issuer: "eduMFA",
      callbackUrl: `https://example.edu/edumfa/sample/${id}`,
      ttl: 10,
      enrollmentCredential: `sample-enrollment-credential-${id}`,
      sslVerify: true,
      rolloutState: PushTokenRolloutState.Completed,
    };
  });
}

export function useDevMenu(): DevMenuSection[] {
  const router = useRouter();
  const { tokens, addToken, deleteToken, updateToken, rolloutToken } =
    useToken();
  const addPushRequest = usePushRequestStore((state) => state.addPushRequest);
  const clearPushRequests = usePushRequestStore(
    (state) => state.clearPushRequests,
  );
  const addActivity = useActivityStore((state) => state.addActivity);
  const token = tokens[0];
  const tokenActionDisabled = !token;
  const resetOnboarding = useSettingsStore((state) => state.resetOnboarding);
  const startScreenshotMode = useScreenshotMode((state) => state.start);
  const openScreenshotMode = async (
    screen: "tokens" | "sign-in" | "activity" | "scanner",
  ) => {
    try {
      await startScreenshotMode(screen === "sign-in" ? "sign-in" : "tokens");
      const token = useScreenshotMode.getState().tokens?.[0];
      if (!token) return;
      if (screen === "scanner") router.push("/token/add");
      if (screen === "activity") {
        router.push({
          pathname: "/token/activity",
          params: { tokenId: token.id },
        });
      }
    } catch {
      Alert.alert("Could not start Screenshot Mode");
    }
  };

  const demoRollout = (succeeds: boolean) => {
    if (!token) {
      return;
    }

    updateToken(token.id, { rolloutState: PushTokenRolloutState.Pending });
    const steps = [
      [1000, PushTokenRolloutState.RSAKeyGeneration],
      [2000, PushTokenRolloutState.SendRSAPublicKey],
      [
        4000,
        succeeds
          ? PushTokenRolloutState.ParsingResponse
          : PushTokenRolloutState.SendRSAPublicKeyFailed,
      ],
    ] as const;
    for (const [delay, rolloutState] of steps) {
      setTimeout(() => updateToken(token.id, { rolloutState }), delay);
    }
    if (succeeds) {
      setTimeout(() => {
        updateToken(token.id, {
          rolloutState: PushTokenRolloutState.Completed,
        });
      }, 5000);
    }
  };

  const rolloutFirstToken = () => {
    if (token) {
      rolloutToken(token.id);
    }
  };

  const spawnSampleTokens = (amount: number) => {
    createSampleTokens(amount).forEach(addToken);
  };

  const spawnSampleImageToken = () => {
    const imageUrl = Image.resolveAssetSource(sampleArtwork)?.uri;
    if (!imageUrl) {
      Alert.alert("Could not load sample image");
      return;
    }

    const [sample] = createSampleTokens(1);
    addToken({
      ...sample,
      label: "Sample Logo",
      imageUrl,
    });
  };

  const clearAllTokens = () => {
    Alert.alert(
      "Clear all tokens?",
      "This permanently removes every token from this device.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
          style: "destructive",
          onPress: () => {
            void Promise.all(
              tokens.map((existingToken) => deleteToken(existingToken.id)),
            );
          },
        },
      ],
    );
  };

  const spawnSamplePushRequest = () => {
    if (!token) {
      return;
    }

    addPushRequest(createSamplePushRequest(token));
  };

  const spawnAllActivityTypes = () => {
    if (!token) {
      return;
    }

    createSampleActivities(token.id).forEach(addActivity);
  };

  return [
    {
      actions: [
        {
          androidIcon: PlayArrowSymbol,
          disabled: tokenActionDisabled,
          iosIcon: "play.fill",
          key: "rollout-start",
          label: "Start",
          onPress: rolloutFirstToken,
        },
        {
          androidIcon: CheckCircleSymbol,
          disabled: tokenActionDisabled,
          iosIcon: "checkmark.circle.fill",
          key: "rollout-success",
          label: "Demo Success",
          onPress: () => demoRollout(true),
        },
        {
          androidIcon: CancelSymbol,
          disabled: tokenActionDisabled,
          iosIcon: "xmark.circle.fill",
          key: "rollout-failure",
          label: "Demo Failure",
          onPress: () => demoRollout(false),
        },
      ],
      androidIcon: SyncSymbol,
      iosIcon: "arrow.trianglehead.2.clockwise.rotate.90",
      key: "rollout",
      title: "Rollout",
    },
    {
      actions: [
        {
          androidIcon: AddCircleSymbol,
          iosIcon: "plus.circle.fill",
          key: "tokens-spawn-3",
          label: "Spawn Sample 3",
          onPress: () => spawnSampleTokens(3),
        },
        {
          androidIcon: AddCircleSymbol,
          iosIcon: "plus.circle.fill",
          key: "tokens-spawn-10",
          label: "Spawn Sample 10",
          onPress: () => spawnSampleTokens(10),
        },
        {
          androidIcon: ImageSymbol,
          iosIcon: "photo",
          key: "tokens-spawn-image",
          label: "Spawn Sample With Logo",
          onPress: spawnSampleImageToken,
        },
        {
          androidIcon: CodeSymbol,
          disabled: tokenActionDisabled,
          iosIcon: "list.bullet.rectangle.fill",
          key: "tokens-spawn-activity",
          label: "Spawn Activity Log",
          onPress: spawnAllActivityTypes,
        },
        {
          androidIcon: DeleteSymbol,
          destructive: true,
          disabled: tokenActionDisabled,
          iosIcon: "trash.fill",
          key: "tokens-clear",
          label: "Clear",
          onPress: clearAllTokens,
        },
      ],
      androidIcon: KeySymbol,
      iosIcon: "key.fill",
      key: "tokens",
      title: "Tokens",
    },
    {
      actions: [
        {
          androidIcon: NotificationAddSymbol,
          disabled: tokenActionDisabled,
          iosIcon: "bell.badge.fill",
          key: "push-spawn",
          label: "Spawn Sample",
          onPress: spawnSamplePushRequest,
        },
        {
          androidIcon: ClearAllSymbol,
          destructive: true,
          iosIcon: "clear.fill",
          key: "push-clear",
          label: "Clear",
          onPress: clearPushRequests,
        },
      ],
      androidIcon: NotificationsSymbol,
      iosIcon: "bell.fill",
      key: "push-requests",
      title: "Push Requests",
    },
    {
      actions: [
        {
          androidIcon: ImageSymbol,
          iosIcon: "camera",
          key: "screenshot-mode",
          label: "Screenshot Mode",
          onPress: () => openScreenshotMode("tokens"),
        },
        {
          androidIcon: NotificationsSymbol,
          iosIcon: "bell",
          key: "screenshot-mode-sign-in",
          label: "Screenshot Mode: Sign-in",
          onPress: () => openScreenshotMode("sign-in"),
        },
        {
          androidIcon: QrCodeScannerSymbol,
          iosIcon: "qrcode.viewfinder",
          key: "screenshot-mode-scanner",
          label: "Screenshot Mode: QR Scanner",
          onPress: () => openScreenshotMode("scanner"),
        },
        {
          androidIcon: CodeSymbol,
          iosIcon: "list.bullet.rectangle",
          key: "screenshot-mode-activity",
          label: "Screenshot Mode: Activity Log",
          onPress: () => openScreenshotMode("activity"),
        },
        {
          androidIcon: RestartAltSymbol,
          iosIcon: "arrow.counterclockwise",
          key: "onboarding-reset",
          label: "Show Onboarding",
          onPress: resetOnboarding,
        },
      ],
      androidIcon: CodeSymbol,
      iosIcon: "hammer.fill",
      key: "app",
      title: "App",
    },
  ];
}
