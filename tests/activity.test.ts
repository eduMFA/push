import { useActivityStore } from "@/stores/activity";
import { usePushRequestStore } from "@/stores/push-request";
import { ActivityType } from "@/types/activity";
import { PushRequestStatus } from "@/types/push-request";
import { request } from "./fixtures";

beforeEach(async () => {
  jest.spyOn(Date, "now").mockReturnValue(request.sentAt);
  await useActivityStore.persist.rehydrate();
  useActivityStore.setState({ activities: [] });
  usePushRequestStore.getState().clearPushRequests();
});

test.each([
  [
    PushRequestStatus.Accepted,
    ActivityType.PushApproved,
    PushRequestStatus.Declined,
  ],
  [
    PushRequestStatus.Declined,
    ActivityType.PushDenied,
    PushRequestStatus.Accepted,
  ],
] as const)(
  "records receipt once and keeps the first confirmed %s response",
  (status, type, laterStatus) => {
    const store = usePushRequestStore.getState();
    store.addPushRequest(request);
    store.addPushRequest(request);
    store.updatePushRequestStatus(request.id, status);
    store.updatePushRequestStatus(request.id, laterStatus);
    expect(useActivityStore.getState().activities).toMatchObject([
      { type, id: `response-${request.serial}-${request.id}` },
      {
        type: ActivityType.PushReceived,
        id: `received-${request.serial}-${request.id}`,
      },
    ]);
  },
);

test("a failed response does not appear as an approval or denial", () => {
  const store = usePushRequestStore.getState();
  store.addPushRequest(request);
  store.updatePushRequestStatus(request.id, PushRequestStatus.Dismissed);
  expect(
    useActivityStore.getState().activities.map((entry) => entry.type),
  ).toEqual([ActivityType.PushReceived]);
});

test.each(["timer", "response", "hydration", "late delivery"] as const)(
  "records a single token expiry after %s",
  async (source) => {
    const store = usePushRequestStore.getState();
    if (source !== "late delivery") store.addPushRequest(request);
    const expiredAt = request.sentAt + 120_000;
    jest.mocked(Date.now).mockReturnValue(expiredAt);

    switch (source) {
      case "timer":
        store.clearExpiredPushRequests();
        break;
      case "response":
        store.updatePushRequestStatus(request.id, PushRequestStatus.Expired);
        break;
      case "hydration":
        await usePushRequestStore.persist.rehydrate();
        break;
      case "late delivery":
        store.addPushRequest(request);
        break;
    }

    store.clearExpiredPushRequests();
    store.addPushRequest(request);
    jest.mocked(Date.now).mockReturnValue(expiredAt + 24 * 60 * 60 * 1000);
    store.clearExpiredPushRequests();
    expect(store.getPushRequestById(request.id)).toBeUndefined();
    await useActivityStore.persist.rehydrate();
    const { activities } = useActivityStore.getState();
    expect(activities).toHaveLength(2);
    expect(
      activities.filter((entry) => entry.type === ActivityType.PushExpired),
    ).toEqual([
      {
        id: `expired-${request.serial}-${request.id}`,
        tokenId: request.serial,
        type: ActivityType.PushExpired,
        timestamp: expiredAt,
        pushRequestId: request.id,
        title: request.title,
      },
    ]);
  },
);

test("merges persisted history with events received during startup", () => {
  const merge = useActivityStore.persist.getOptions().merge!;
  const saved = {
    id: "old",
    tokenId: "first",
    type: ActivityType.EnrollmentStarted,
    timestamp: 1,
  };
  const received = { ...saved, id: "new", timestamp: 2 };
  const state = merge(
    { activities: [saved] },
    { ...useActivityStore.getState(), activities: [received] },
  );
  expect(state.activities).toEqual([received, saved]);
});

test("bounds history, deduplicates entries and persists per-token clearing", async () => {
  const store = useActivityStore.getState();
  for (let index = 0; index < 510; index++) {
    store.addActivity({
      id: String(index),
      tokenId: index % 2 ? "first" : "second",
      type: ActivityType.EnrollmentStarted,
      timestamp: index,
    });
  }
  expect(useActivityStore.getState().activities).toHaveLength(500);
  store.addActivity({
    id: "509",
    tokenId: "first",
    type: ActivityType.EnrollmentStarted,
    timestamp: 509,
  });
  expect(useActivityStore.getState().activities).toHaveLength(500);
  store.clearTokenActivities("first");
  await useActivityStore.persist.rehydrate();
  expect(useActivityStore.getState().activities).toHaveLength(250);
  expect(
    useActivityStore
      .getState()
      .activities.every((entry) => entry.tokenId === "second"),
  ).toBe(true);
});
