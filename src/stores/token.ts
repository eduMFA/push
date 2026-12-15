import {
  isTokenRollingOut,
  performTokenRollout,
  startPendingRollouts as startPendingRolloutsService,
} from "@/services/token-rollout";
import { usePushRequestStore } from "@/stores/push-request";
import { useActivityStore } from "@/stores/activity";
import { ActivityType } from "@/types/activity";
import { PushTokenRolloutState } from "@/types/token";
import type { PushToken } from "@/types/token";
import { getTokenAppearance } from "@/types/token-appearance";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type TokenState = {
  tokens: PushToken[];
  addToken: (token: PushToken) => void;
  updateToken: (id: string, newState: Partial<PushToken>) => void;
  removeToken: (id: string) => void;
  rolloutToken: (id: string) => Promise<void>;
  startPendingRollouts: () => void;
  isRollingOut: (id: string) => boolean;
};

type PersistedTokens = Pick<TokenState, "tokens">;

export const useTokenStore = create<TokenState>()(
  persist<TokenState, [], [], PersistedTokens>(
    (set, get) => ({
      tokens: [],

      addToken: (token: PushToken) => {
        console.log("Adding token:", token);
        const existingTokens = get().tokens;
        const tokenExists = existingTokens.some((t) => t.id === token.id);
        if (!tokenExists) {
          set({ tokens: [...existingTokens, token] });
          if (token.rolloutState !== PushTokenRolloutState.Completed) {
            useActivityStore.getState().addActivity({
              tokenId: token.id,
              type: ActivityType.EnrollmentStarted,
              timestamp: Date.now(),
            });
          }
        }
      },

      updateToken: (id: string, newState: Partial<PushToken>) => {
        const existingTokens = get().tokens;
        const previous = existingTokens.find((token) => token.id === id);
        if (!previous) {
          throw new Error("Token not found");
        }
        const updatedToken = { ...previous, ...newState };
        if (!previous.imageUrl && updatedToken.imageUrl) {
          updatedToken.appearance = {
            ...getTokenAppearance(
              updatedToken.appearance,
              updatedToken.imageUrl,
            ),
            type: "image",
          };
        }
        const updatedTokens = existingTokens.map((t) =>
          t.id === id ? updatedToken : t,
        );
        set({ tokens: updatedTokens });
        const next = newState.rolloutState;
        if (next !== undefined && next !== previous.rolloutState) {
          const type =
            next === PushTokenRolloutState.Completed
              ? ActivityType.EnrollmentCompleted
              : PushTokenRolloutState.isFailed(next)
                ? ActivityType.EnrollmentFailed
                : next === PushTokenRolloutState.Pending
                  ? ActivityType.EnrollmentStarted
                  : undefined;
          if (type)
            useActivityStore
              .getState()
              .addActivity({ tokenId: id, type, timestamp: Date.now() });
        }
      },

      removeToken: (id: string) => {
        const existingTokens = get().tokens;
        const updatedTokens = existingTokens.filter((t) => t.id !== id);
        set({ tokens: updatedTokens });
        usePushRequestStore.getState().removePushRequestsForToken(id);
        useActivityStore.getState().clearTokenActivities(id);
      },

      isRollingOut: (id: string) => {
        return isTokenRollingOut(id);
      },

      rolloutToken: async (id: string) => {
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
        const { updateToken } = get();

        startPendingRolloutsService(() => get().tokens, updateToken);
      },
    }),
    {
      name: "token-storage",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ tokens: state.tokens }),
      onRehydrateStorage: () => {
        return (state) => {
          // Start pending rollouts after the store has been rehydrated
          if (state) {
            console.log("Token store rehydrated, starting pending rollouts...");
            // Use setTimeout to ensure the store is fully ready
            setTimeout(() => {
              state.startPendingRollouts();
            }, 100);
          }
        };
      },
    },
  ),
);
