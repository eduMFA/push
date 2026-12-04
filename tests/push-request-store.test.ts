import { usePushRequestStore } from "@/stores/push-request";
import { PushRequestStatus as Status } from "@/types/push-request";
import { request } from "./fixtures";

const DAY_MS = 24 * 60 * 60 * 1000;

beforeEach(async () => {
  jest.spyOn(Date, "now").mockReturnValue(request.sentAt);
  await usePushRequestStore.persist.rehydrate();
  usePushRequestStore.getState().clearPushRequests();
});

test("adds requests once by id or nonce and looks them up", () => {
  const store = usePushRequestStore.getState();
  expect(store.addPushRequest(request)).toBe(true);
  expect(store.addPushRequest({ ...request, nonce: "other" })).toBe(false);
  expect(store.addPushRequest({ ...request, id: "other" })).toBe(false);
  expect(
    store.addPushRequest({ ...request, id: "second", nonce: "second" }),
  ).toBe(true);
  expect(store.getPushRequestById(request.id)).toEqual(request);
  expect(store.getPushRequestByNonce(request.nonce)).toEqual(request);
  expect(store.getPushRequestById("missing")).toBeUndefined();
  expect(store.getPushRequestByNonce("missing")).toBeUndefined();
});
test("updates only matching request and returns pending requests", () => {
  const store = usePushRequestStore.getState();
  store.addPushRequest(request);
  store.addPushRequest({ ...request, id: "second", nonce: "second" });
  store.updatePushRequestStatus(request.id, Status.Accepted);
  store.updatePushRequestStatus("missing", Status.Declined);
  expect(store.getPushRequestById(request.id)?.status).toBe(Status.Accepted);
  expect(store.getPendingPushRequests().map((entry) => entry.id)).toEqual([
    "second",
  ]);
  store.removePushRequest(request.id);
  expect(store.getPushRequestById(request.id)).toBeUndefined();
  expect(store.getPendingPushRequests()).toHaveLength(1);
  store.clearPushRequests();
  expect(store.getPendingPushRequests()).toEqual([]);
});
test("expires pending requests at age boundary while preserving recent and handled requests", () => {
  const store = usePushRequestStore.getState();
  store.addPushRequest(request);
  store.addPushRequest({
    ...request,
    id: "recent",
    nonce: "recent",
    sentAt: 1001,
  });
  store.addPushRequest({
    ...request,
    id: "accepted",
    nonce: "accepted",
    status: Status.Accepted,
  });
  jest.mocked(Date.now).mockReturnValue(121000);
  expect(store.getPendingPushRequests().map((entry) => entry.id)).toEqual([
    "recent",
  ]);
  store.clearExpiredPushRequests();
  expect(store.getPushRequestById(request.id)?.status).toBe(Status.Expired);
  expect(store.getPushRequestById("recent")?.status).toBe(Status.Pending);
  expect(store.getPushRequestById("accepted")?.status).toBe(Status.Accepted);
  store.clearExpiredPushRequests(1);
  expect(store.getPendingPushRequests()).toEqual([]);
  expect(usePushRequestStore.getState().pushRequests).toHaveLength(3);
});
test("keeps a response in progress pending so its server result can be recorded", () => {
  const store = usePushRequestStore.getState();
  store.addPushRequest(request);
  jest.mocked(Date.now).mockReturnValue(121000);
  store.clearExpiredPushRequests(undefined, new Set([request.id]));
  expect(store.getPushRequestById(request.id)?.status).toBe(Status.Pending);
  store.updatePushRequestStatus(request.id, Status.Accepted);
  expect(store.getPushRequestById(request.id)?.status).toBe(Status.Accepted);
});
test("stores a late arrival as expired and deduplicates later deliveries", () => {
  const store = usePushRequestStore.getState();
  jest.mocked(Date.now).mockReturnValue(121000);

  expect(store.addPushRequest(request)).toBe(true);
  expect(store.getPushRequestById(request.id)?.status).toBe(Status.Expired);
  expect(
    store.addPushRequest({ ...request, id: "polled", sentAt: Date.now() }),
  ).toBe(false);
});
test("keeps dismissed requests out of the popup queue when received again", () => {
  const store = usePushRequestStore.getState();
  store.addPushRequest(request);
  store.addPushRequest({ ...request, id: "next", nonce: "next" });

  store.updatePushRequestStatus(request.id, Status.Dismissed);

  expect(store.addPushRequest({ ...request, id: "polled" })).toBe(false);
  expect(store.getPendingPushRequests().map((entry) => entry.id)).toEqual([
    "next",
  ]);
});
test("persists requests and restores them on hydration", async () => {
  usePushRequestStore.getState().addPushRequest(request);
  // Bypass the action to simulate loss of in-memory state without writing storage.
  const persisted = usePushRequestStore.persist.getOptions().storage;
  const snapshot = await persisted?.getItem("push-request-storage");
  expect(snapshot?.state.pushRequests).toEqual([request]);
  usePushRequestStore.setState({ pushRequests: [] });
  await persisted?.setItem("push-request-storage", snapshot!);
  await usePushRequestStore.persist.rehydrate();
  expect(usePushRequestStore.getState().pushRequests).toEqual([request]);
});
test("expires a persisted pending request on hydration", async () => {
  usePushRequestStore.getState().addPushRequest(request);
  jest.mocked(Date.now).mockReturnValue(121000);

  await usePushRequestStore.persist.rehydrate();

  expect(
    usePushRequestStore.getState().getPushRequestById(request.id)?.status,
  ).toBe(Status.Expired);
});

test("keeps handled requests for deduplication until 24 hours after handling", () => {
  const store = usePushRequestStore.getState();
  store.addPushRequest(request);
  const handledAt = request.sentAt + 10_000;
  jest.mocked(Date.now).mockReturnValue(handledAt);
  store.updatePushRequestStatus(request.id, Status.Accepted);

  jest.mocked(Date.now).mockReturnValue(handledAt + DAY_MS - 1);
  expect(store.clearExpiredPushRequests()).toBe(handledAt + DAY_MS);
  expect(store.addPushRequest({ ...request, id: "redelivered" })).toBe(false);

  jest.mocked(Date.now).mockReturnValue(handledAt + DAY_MS);
  expect(store.clearExpiredPushRequests()).toBe(Infinity);
  expect(store.getPushRequestById(request.id)).toBeUndefined();
});

test("caps handled requests without counting pending requests against the limit", () => {
  const store = usePushRequestStore.getState();
  store.addPushRequest(request);
  for (let index = 0; index <= 500; index++) {
    const id = `handled-${index}`;
    store.addPushRequest({
      ...request,
      id,
      nonce: id,
      status: Status.Declined,
    });
  }

  expect(usePushRequestStore.getState().pushRequests).toHaveLength(501);
  expect(store.getPushRequestById("handled-0")).toBeUndefined();
  expect(store.getPushRequestById("handled-500")?.status).toBe(Status.Declined);
  expect(store.getPendingPushRequests()).toEqual([request]);
});

test("prunes old handled records from storage written before retention was tracked", async () => {
  const storage = usePushRequestStore.persist.getOptions().storage;
  const old = { ...request, status: Status.Dismissed };
  const now = request.sentAt + DAY_MS;
  const recent = { ...old, id: "recent", nonce: "recent", sentAt: now - 1 };
  await storage?.setItem("push-request-storage", {
    state: { ...usePushRequestStore.getState(), pushRequests: [old, recent] },
    version: 0,
  });
  jest.mocked(Date.now).mockReturnValue(now);

  await usePushRequestStore.persist.rehydrate();

  expect(usePushRequestStore.getState().pushRequests).toEqual([recent]);
  const snapshot = await storage?.getItem("push-request-storage");
  expect(snapshot?.state.pushRequests).toEqual([recent]);
});
