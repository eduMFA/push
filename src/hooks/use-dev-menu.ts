import { useToken } from "@/hooks/use-token";
import { useActivityStore } from "@/stores/activity";
import { usePushRequestStore } from "@/stores/push-request";
import { useSettingsStore } from "@/stores/settings";
import { ActivityType } from "@/types/activity";
import { PushRequestStatus, type PushRequest } from "@/types/push-request";
import { PushTokenRolloutState, type PushToken } from "@/types/token";
import { Alert } from "react-native";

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

export function useDevMenu() {
  const { tokens, addToken, deleteToken, updateToken, rolloutToken } =
    useToken();
  const { addPushRequest, clearPushRequests } = usePushRequestStore();
  const addActivity = useActivityStore((state) => state.addActivity);
  const token = tokens[0];
  const tokenActionDisabled = !token;
  const resetOnboarding = useSettingsStore((state) => state.resetOnboarding);

  const updateTokenRolloutState = (
    tokenId: string,
    rolloutState: PushTokenRolloutState,
  ) => {
    updateToken(tokenId, { rolloutState });
  };

  const demoRolloutFailure = () => {
    if (!token) {
      return;
    }

    updateTokenRolloutState(token.id, PushTokenRolloutState.Pending);
    setTimeout(() => {
      updateTokenRolloutState(token.id, PushTokenRolloutState.RSAKeyGeneration);
    }, 1000);
    setTimeout(() => {
      updateTokenRolloutState(token.id, PushTokenRolloutState.SendRSAPublicKey);
    }, 2000);
    setTimeout(() => {
      updateTokenRolloutState(
        token.id,
        PushTokenRolloutState.SendRSAPublicKeyFailed,
      );
    }, 4000);
  };

  const demoRolloutSuccess = () => {
    if (!token) {
      return;
    }

    updateTokenRolloutState(token.id, PushTokenRolloutState.Pending);
    setTimeout(() => {
      updateTokenRolloutState(token.id, PushTokenRolloutState.RSAKeyGeneration);
    }, 1000);
    setTimeout(() => {
      updateTokenRolloutState(token.id, PushTokenRolloutState.SendRSAPublicKey);
    }, 2000);
    setTimeout(() => {
      updateTokenRolloutState(token.id, PushTokenRolloutState.ParsingResponse);
    }, 4000);
    setTimeout(() => {
      updateTokenRolloutState(token.id, PushTokenRolloutState.Completed);
    }, 5000);
  };

  const rolloutFirstToken = () => {
    if (token) {
      rolloutToken(token.id);
    }
  };

  const spawnSampleTokens = (amount: number) => {
    createSampleTokens(amount).forEach(addToken);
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

    const id = `sample-push-request-${Date.now()}`;
    const request: PushRequest = {
      id,
      status: PushRequestStatus.Pending,
      sentAt: Date.now(),
      nonce: `${id}-nonce`,
      question: "Do you want to approve this sample sign-in?",
      serial: token.id,
      signature: "sample-signature",
      sslverify: token.sslVerify.toString(),
      title: "Sample sign-in request",
      url: token.callbackUrl,
    };

    addPushRequest(request);
  };

  const spawnAllActivityTypes = () => {
    if (!token) {
      return;
    }

    const batchId = Date.now();
    const activities = [
      { type: ActivityType.EnrollmentStarted, daysAgo: 14, minutesAgo: 30 },
      { type: ActivityType.EnrollmentFailed, daysAgo: 14, minutesAgo: 28 },
      { type: ActivityType.EnrollmentStarted, daysAgo: 7, minutesAgo: 60 },
      { type: ActivityType.EnrollmentCompleted, daysAgo: 7, minutesAgo: 58 },
      { type: ActivityType.PushReceived, daysAgo: 1, minutesAgo: 15 },
      { type: ActivityType.PushDenied, daysAgo: 1, minutesAgo: 14 },
      { type: ActivityType.PushReceived, daysAgo: 0, minutesAgo: 2 },
      { type: ActivityType.PushApproved, daysAgo: 0, minutesAgo: 1 },
    ] as const;

    activities.forEach(({ type, daysAgo, minutesAgo }, index) => {
      const timestamp = new Date(batchId);
      timestamp.setDate(timestamp.getDate() - daysAgo);
      timestamp.setMinutes(timestamp.getMinutes() - minutesAgo);

      addActivity({
        id: `sample-activity-${batchId}-${index}`,
        tokenId: token.id,
        type,
        timestamp: timestamp.getTime(),
        title: type.startsWith("push_") ? "Sample sign-in request" : undefined,
      });
    });
  };

  return {
    clearAllTokens,
    clearPushRequests,
    demoRolloutFailure,
    demoRolloutSuccess,
    rolloutFirstToken,
    spawnAllActivityTypes,
    spawnSamplePushRequest,
    spawnSampleTokens,
    tokenActionDisabled,
    resetOnboarding,
  };
}
