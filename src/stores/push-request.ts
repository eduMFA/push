import type { PushRequest } from "@/types/push-request";
import { useActivityStore } from "@/stores/activity";
import { ActivityType } from "@/types/activity";
import { PushRequestStatus } from "@/types/push-request";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type PushRequestState = {
  pushRequests: PushRequest[];
  clearPushRequests: () => void;
  addPushRequest: (request: PushRequest) => boolean;
  updatePushRequestStatus: (id: string, status: PushRequestStatus) => void;
  removePushRequest: (id: string) => void;
  removePushRequestsForToken: (tokenId: string) => void;
  getPushRequestById: (id: string) => PushRequest | undefined;
  getPushRequestByNonce: (nonce: string) => PushRequest | undefined;
  getPendingPushRequests: () => PushRequest[];
  clearExpiredPushRequests: (maxAgeMs?: number) => void;
};

const DEFAULT_MAX_AGE_MS = 2 * 60 * 1000; // 2 minutes

export const usePushRequestStore = create(
  persist<PushRequestState>(
    (set, get) => ({
      pushRequests: [],

      clearPushRequests: () => set({ pushRequests: [] }),

      addPushRequest: (request: PushRequest) => {
        const existingRequests = get().pushRequests;
        // Check if request with same id or nonce already exists
        const requestExists = existingRequests.some(
          (r) => r.id === request.id || r.nonce === request.nonce,
        );
        if (!requestExists) {
          set({ pushRequests: [...existingRequests, request] });
          useActivityStore.getState().addActivity({
            id: `received-${request.serial}-${request.id}`,
            tokenId: request.serial,
            type: ActivityType.PushReceived,
            timestamp: Date.now(),
            pushRequestId: request.id,
            title: request.title || undefined,
          });
          return true;
        }

        return false;
      },

      updatePushRequestStatus: (id: string, status: PushRequestStatus) => {
        const existingRequests = get().pushRequests;
        const request = existingRequests.find((item) => item.id === id);
        if (!request || request.status !== PushRequestStatus.Pending) return;
        const updatedRequests = existingRequests.map((r) =>
          r.id === id ? { ...r, status } : r,
        );
        set({ pushRequests: updatedRequests });
        if (
          status === PushRequestStatus.Accepted ||
          status === PushRequestStatus.Declined
        ) {
          useActivityStore.getState().addActivity({
            id: `response-${request.serial}-${request.id}`,
            tokenId: request.serial,
            type:
              status === PushRequestStatus.Accepted
                ? ActivityType.PushApproved
                : ActivityType.PushDenied,
            timestamp: Date.now(),
            pushRequestId: request.id,
            title: request.title || undefined,
          });
        }
      },

      removePushRequest: (id: string) => {
        const existingRequests = get().pushRequests;
        const updatedRequests = existingRequests.filter((r) => r.id !== id);
        set({ pushRequests: updatedRequests });
      },

      removePushRequestsForToken: (tokenId: string) => {
        set(({ pushRequests }) => ({
          pushRequests: pushRequests.filter(
            (request) => request.serial !== tokenId,
          ),
        }));
      },

      getPushRequestById: (id: string) => {
        return get().pushRequests.find((r) => r.id === id);
      },

      getPushRequestByNonce: (nonce: string) => {
        return get().pushRequests.find((r) => r.nonce === nonce);
      },

      getPendingPushRequests: () => {
        return get().pushRequests.filter(
          (r) => r.status === PushRequestStatus.Pending,
        );
      },

      clearExpiredPushRequests: (maxAgeMs: number = DEFAULT_MAX_AGE_MS) => {
        const now = Date.now();
        const existingRequests = get().pushRequests;
        // Mark expired pending requests as expired instead of removing
        const updatedRequests = existingRequests.map((r) => {
          const age = now - r.sentAt;
          if (age >= maxAgeMs && r.status === PushRequestStatus.Pending) {
            return { ...r, status: PushRequestStatus.Expired };
          }
          return r;
        });
        set({ pushRequests: updatedRequests });
      },
    }),
    {
      name: "push-request-storage",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
