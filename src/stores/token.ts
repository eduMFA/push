import {
  ChallengePollingNetworkError,
  ChallengePollingServerError,
} from "@/errors/challenge-polling";
import {
  deleteTokenPrivateKey,
  isTokenRollingOut,
  performTokenRollout,
  startPendingRollouts as startPendingRolloutsService,
} from "@/services/token-rollout";
import { useActivityStore } from "@/stores/activity";
import { usePushRequestStore } from "@/stores/push-request";
import { ActivityType } from "@/types/activity";
import type { TokenChallengePollingResult } from "@/types/challenge-polling";
import {
  type PushToken,
  PushTokenRefreshErrorType,
  PushTokenRefreshStatus,
  PushTokenRolloutState,
} from "@/types/token";
import { getTokenAppearance } from "@/types/token-appearance";
import { parseTokenFromUri } from "@/utils/token";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type TokenState = {
  tokens: PushToken[];
  addToken: (token: PushToken) => boolean;
  enrollToken: (uri: string) => void;
  deleteToken: (id: string) => Promise<void>;
  retryRollout: (id: string) => void;
  applyPollingResults: (results: TokenChallengePollingResult[]) => void;
  updateToken: (id: string, newState: Partial<PushToken>) => void;
  removeToken: (id: string) => void;
  rolloutToken: (id: string) => Promise<void>;
  startPendingRollouts: () => void;
  isRollingOut: (id: string) => boolean;
};

type PersistedTokens = Pick<TokenState, "tokens">;

function reportEnrollmentFailure(error: unknown) {
  console.warn("Token enrollment failed.", error);
}

function getEnrollmentActivity(state: PushTokenRolloutState) {
  if (state === PushTokenRolloutState.Pending) {
    return ActivityType.EnrollmentStarted;
  }
  if (state === PushTokenRolloutState.Completed) {
    return ActivityType.EnrollmentCompleted;
  }
  if (PushTokenRolloutState.isFailed(state)) {
    return ActivityType.EnrollmentFailed;
  }
}

function recordEnrollment(tokenId: string, type: ActivityType) {
  useActivityStore
    .getState()
    .addActivity({ tokenId, type, timestamp: Date.now() });
}

function getRefreshErrorType(error: Error | undefined) {
  if (!error) return undefined;
  if (error instanceof ChallengePollingNetworkError) {
    return PushTokenRefreshErrorType.Network;
  }
  if (error instanceof ChallengePollingServerError) {
    return PushTokenRefreshErrorType.Server;
  }
  return PushTokenRefreshErrorType.Unknown;
}

function applyTokenUpdate(
  token: PushToken,
  changes: Partial<PushToken>,
): PushToken {
  const updated = { ...token, ...changes };
  if (!token.imageUrl && updated.imageUrl) {
    updated.appearance = {
      ...getTokenAppearance(updated.appearance, updated.imageUrl),
      type: "image",
    };
  }
  return updated;
}

export const useTokenStore = create<TokenState>()(
  persist<TokenState, [], [], PersistedTokens>(
    (set, get) => ({
      tokens: [],

      addToken: (token) => {
        const { tokens } = get();
        if (tokens.some((item) => item.id === token.id)) return false;
        set({ tokens: [...tokens, token] });
        if (token.rolloutState !== PushTokenRolloutState.Completed) {
          recordEnrollment(token.id, ActivityType.EnrollmentStarted);
        }
        return true;
      },

      enrollToken: (uri) => {
        const token = parseTokenFromUri(uri);
        const { addToken, rolloutToken } = get();
        if (!addToken(token)) return;
        void rolloutToken(token.id).catch(reportEnrollmentFailure);
      },

      updateToken: (id, newState) => {
        const existingTokens = get().tokens;
        const previous = existingTokens.find((token) => token.id === id);
        if (!previous) {
          throw new Error("Token not found");
        }
        const updatedToken = applyTokenUpdate(previous, newState);
        const updatedTokens = existingTokens.map((t) =>
          t.id === id ? updatedToken : t,
        );
        set({ tokens: updatedTokens });
        if (updatedToken.rolloutState !== previous.rolloutState) {
          const type = getEnrollmentActivity(updatedToken.rolloutState);
          if (type) recordEnrollment(id, type);
        }
      },

      applyPollingResults: (results) => {
        if (!results.length) return;
        const byId = new Map(results.map((result) => [result.tokenId, result]));
        const timestamp = Date.now();

        // Apply the entire poll to the latest snapshot in a single storage write.
        const tokens = get().tokens.map((token) => {
          const result = byId.get(token.id);
          if (!result) return token;
          return applyTokenUpdate(token, {
            ...(result.imageUrl && { imageUrl: result.imageUrl }),
            lastRefreshResult: {
              status: result.success
                ? PushTokenRefreshStatus.Success
                : PushTokenRefreshStatus.Failed,
              timestamp,
              error: result.error?.message,
              errorType: getRefreshErrorType(result.error),
            },
          });
        });
        set({ tokens });
      },

      deleteToken: async (id) => {
        const token = get().tokens.find((item) => item.id === id);
        if (!token) throw new Error("Token not found");

        if (token.publicKey) {
          try {
            await deleteTokenPrivateKey(id);
          } catch (error) {
            // The private key may already be gone. Still remove the local record.
            console.warn("Could not delete token private key.", error);
          }
        }
        get().removeToken(id);
      },

      removeToken: (id) => {
        set(({ tokens }) => ({
          tokens: tokens.filter((token) => token.id !== id),
        }));
        usePushRequestStore.getState().removePushRequestsForToken(id);
        useActivityStore.getState().clearTokenActivities(id);
      },

      isRollingOut: isTokenRollingOut,

      retryRollout: (id) => {
        const { tokens, updateToken, rolloutToken } = get();
        const token = tokens.find((item) => item.id === id);
        if (!token || token.rolloutState === PushTokenRolloutState.Completed) {
          return;
        }
        if (PushTokenRolloutState.isFailed(token.rolloutState)) {
          updateToken(id, { rolloutState: PushTokenRolloutState.Pending });
        }
        void rolloutToken(id).catch(reportEnrollmentFailure);
      },

      rolloutToken: async (id) => {
        const { tokens, updateToken } = get();
        const token = tokens.find((t) => t.id === id);

        if (!token) {
          throw new Error("Token not found");
        }

        const result = await performTokenRollout(token, updateToken);

        if (!result.success && result.error) {
          throw result.error;
        }
      },

      startPendingRollouts: () => {
        startPendingRolloutsService(() => get().tokens, get().updateToken);
      },
    }),
    {
      name: "token-storage",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ tokens: state.tokens }),
      onRehydrateStorage: () => (state) => {
        // Defer automatic enrollment until initialization is complete.
        if (state) setTimeout(state.startPendingRollouts, 100);
      },
    },
  ),
);
