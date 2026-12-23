import { useActivityStore } from "@/stores/activity";
import { ActivityType } from "@/types/activity";
import { type PushRequest, PushRequestStatus } from "@/types/push-request";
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

const activityIdPrefix = {
  [ActivityType.PushReceived]: "received",
  [ActivityType.PushExpired]: "expired",
  [ActivityType.PushApproved]: "response",
  [ActivityType.PushDenied]: "response",
};

function recordPushActivity(
  request: PushRequest,
  type: keyof typeof activityIdPrefix,
  timestamp: number,
) {
  useActivityStore.getState().addActivity({
    id: `${activityIdPrefix[type]}-${request.serial}-${request.id}`,
    tokenId: request.serial,
    type,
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

      addPushRequest: (request) => {
        const { pushRequests } = get();
        const duplicate = pushRequests.some(
          (item) => item.id === request.id || item.nonce === request.nonce,
        );
        if (duplicate) return false;

        const now = Date.now();
        const status =
          request.status === PushRequestStatus.Pending &&
          isPushRequestExpired(request.sentAt, now)
            ? PushRequestStatus.Expired
            : request.status;
        const stored =
          status === PushRequestStatus.Pending
            ? request
            : { ...request, status, handledAt: now };
        set({
          pushRequests: pruneHandledRequests([...pushRequests, stored], now),
        });

        recordPushActivity(request, ActivityType.PushReceived, now);
        if (status === PushRequestStatus.Expired) {
          recordPushActivity(request, ActivityType.PushExpired, now);
        }
        return true;
      },

      updatePushRequestStatus: (id, status) => {
        const { pushRequests, getPushRequestById } = get();
        const request = getPushRequestById(id);
        if (request?.status !== PushRequestStatus.Pending) return;

        const now = Date.now();
        const updated = pushRequests.map((item) =>
          item.id === id && status !== PushRequestStatus.Pending
            ? { ...item, status, handledAt: now }
            : item,
        );
        set({ pushRequests: pruneHandledRequests(updated, now) });

        switch (status) {
          case PushRequestStatus.Expired:
            recordPushActivity(request, ActivityType.PushExpired, now);
            break;
          case PushRequestStatus.Accepted:
            recordPushActivity(request, ActivityType.PushApproved, now);
            break;
          case PushRequestStatus.Declined:
            recordPushActivity(request, ActivityType.PushDenied, now);
            break;
        }
      },

      removePushRequest: (id) =>
        set(({ pushRequests }) => ({
          pushRequests: pushRequests.filter((request) => request.id !== id),
        })),

      removePushRequestsForToken: (tokenId) =>
        set(({ pushRequests }) => ({
          pushRequests: pushRequests.filter(
            (request) => request.serial !== tokenId,
          ),
        })),

      getPushRequestById: (id) =>
        get().pushRequests.find((request) => request.id === id),

      getPushRequestByNonce: (nonce) =>
        get().pushRequests.find((request) => request.nonce === nonce),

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
            recordPushActivity(request, ActivityType.PushExpired, now);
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
