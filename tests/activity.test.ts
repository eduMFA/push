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

test("records receipt once and records only confirmed response transitions", () => {
  const store = usePushRequestStore.getState();
  store.addPushRequest(request);
  store.addPushRequest(request);
  store.updatePushRequestStatus(request.id, PushRequestStatus.Accepted);
  store.updatePushRequestStatus(request.id, PushRequestStatus.Declined);
  expect(
    useActivityStore.getState().activities.map((entry) => entry.type),
  ).toEqual([ActivityType.PushApproved, ActivityType.PushReceived]);
});

test("a failed response does not appear as an approval or denial", () => {
  const store = usePushRequestStore.getState();
  store.addPushRequest(request);
  store.updatePushRequestStatus(request.id, PushRequestStatus.Dismissed);
  expect(
    useActivityStore.getState().activities.map((entry) => entry.type),
  ).toEqual([ActivityType.PushReceived]);
});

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
