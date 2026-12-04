import type { PushRequest } from "@/types/push-request";
import { useActivityStore } from "@/stores/activity";
import { ActivityType } from "@/types/activity";
import { PushRequestStatus } from "@/types/push-request";
import {
  getPushRequestDeadline,
  isPushRequestExpired,
} from "@/utils/push-request";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

const MAX_HANDLED_REQUESTS = 500;
const HANDLED_REQUEST_RETENTION_MS = 24 * 60 * 60 * 1000;

type StoredPushRequest = PushRequest & { handledAt?: number };

type PushRequestState = {
  pushRequests: StoredPushRequest[];
  clearPushRequests: () => void;
  addPushRequest: (request: PushRequest) => boolean;
  updatePushRequestStatus: (id: string, status: PushRequestStatus) => void;
  removePushRequest: (id: string) => void;
  removePushRequestsForToken: (tokenId: string) => void;
  getPushRequestById: (id: string) => PushRequest | undefined;
  getPushRequestByNonce: (nonce: string) => PushRequest | undefined;
  getPendingPushRequests: () => PushRequest[];
  /** Expires pending requests, prunes handled requests, and returns the next deadline. */
  clearExpiredPushRequests: (
    maxAgeMs?: number,
    responding?: ReadonlySet<string>,
  ) => number;
};

function getHandledRetentionDeadline(request: StoredPushRequest) {
  return getPushRequestDeadline(
    request.handledAt ?? request.sentAt,
    HANDLED_REQUEST_RETENTION_MS,
  );
}

function pruneHandledRequests(requests: StoredPushRequest[], now: number) {
  const retainedHandled = requests.filter(
    (request) =>
      request.status !== PushRequestStatus.Pending &&
      now < getHandledRetentionDeadline(request),
  );
  if (retainedHandled.length > MAX_HANDLED_REQUESTS) {
    retainedHandled.sort(
      (a, b) => getHandledRetentionDeadline(a) - getHandledRetentionDeadline(b),
    );
  }
  const retained = new Set(retainedHandled.slice(-MAX_HANDLED_REQUESTS));
  return requests.filter(
    (request) =>
      request.status === PushRequestStatus.Pending || retained.has(request),
  );
}

function recordPushExpiry(request: PushRequest, timestamp: number) {
  useActivityStore.getState().addActivity({
    id: `expired-${request.serial}-${request.id}`,
    tokenId: request.serial,
    type: ActivityType.PushExpired,
    timestamp,
    pushRequestId: request.id,
    title: request.title || undefined,
  });
}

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
          const now = Date.now();
          const status =
            request.status === PushRequestStatus.Pending &&
            isPushRequestExpired(request.sentAt, now)
              ? PushRequestStatus.Expired
              : request.status;
          const storedRequest =
            status === PushRequestStatus.Pending
              ? request
              : { ...request, status, handledAt: now };
          set({
            pushRequests: pruneHandledRequests(
              [...existingRequests, storedRequest],
              now,
            ),
          });
          useActivityStore.getState().addActivity({
            id: `received-${request.serial}-${request.id}`,
            tokenId: request.serial,
            type: ActivityType.PushReceived,
            timestamp: now,
            pushRequestId: request.id,
            title: request.title || undefined,
          });
          if (storedRequest.status === PushRequestStatus.Expired) {
            recordPushExpiry(storedRequest, now);
          }
          return true;
        }

        return false;
      },

      updatePushRequestStatus: (id: string, status: PushRequestStatus) => {
        const existingRequests = get().pushRequests;
        const request = existingRequests.find((item) => item.id === id);
        if (!request || request.status !== PushRequestStatus.Pending) return;
        const now = Date.now();
        const updatedRequests = existingRequests.map((r) =>
          r.id === id && status !== PushRequestStatus.Pending
            ? { ...r, status, handledAt: now }
            : r,
        );
        set({ pushRequests: pruneHandledRequests(updatedRequests, now) });
        if (status === PushRequestStatus.Expired) {
          recordPushExpiry(request, now);
        } else if (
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
            timestamp: now,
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
        const now = Date.now();
        return get().pushRequests.filter(
          (r) =>
            r.status === PushRequestStatus.Pending &&
            !isPushRequestExpired(r.sentAt, now),
        );
      },

      clearExpiredPushRequests: (maxAgeMs, responding) => {
        const now = Date.now();
        const existingRequests = get().pushRequests;
        const expiredRequests: PushRequest[] = [];
        const updatedRequests = existingRequests.map((r) => {
          if (
            r.status === PushRequestStatus.Pending &&
            !responding?.has(r.id) &&
            now >= getPushRequestDeadline(r.sentAt, maxAgeMs)
          ) {
            expiredRequests.push(r);
            return { ...r, status: PushRequestStatus.Expired, handledAt: now };
          }
          return r;
        });
        const retainedRequests = pruneHandledRequests(updatedRequests, now);
        if (
          expiredRequests.length > 0 ||
          retainedRequests.length !== existingRequests.length
        ) {
          set({ pushRequests: retainedRequests });
          for (const request of expiredRequests) {
            recordPushExpiry(request, now);
          }
        }
        return retainedRequests.reduce((nextDeadline, request) => {
          if (request.status !== PushRequestStatus.Pending) {
            return Math.min(nextDeadline, getHandledRetentionDeadline(request));
          }
          return responding?.has(request.id)
            ? nextDeadline
            : Math.min(
                nextDeadline,
                getPushRequestDeadline(request.sentAt, maxAgeMs),
              );
        }, Infinity);
      },
    }),
    {
      name: "push-request-storage",
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => state?.clearExpiredPushRequests(),
    },
  ),
);
