import { useActivityStore } from "@/stores/activity";
import { usePushRequestStore } from "@/stores/push-request";
import { useScreenshotMode } from "@/stores/screenshot-mode";
import { ActivityType } from "@/types/activity";
import { PushRequestStatus } from "@/types/push-request";
import { requireOptionalNativeModule } from "expo";

jest.mock("expo", () => ({ requireOptionalNativeModule: jest.fn() }));

beforeEach(() => {
  jest.mocked(requireOptionalNativeModule).mockReset();
});

afterEach(async () => {
  await useScreenshotMode.getState().stop();
});

test("provides a sample activity log in Screenshot Mode without changing saved history", async () => {
  const savedActivities = useActivityStore.getState().activities;
  await useScreenshotMode.getState().start();

  const { tokens, activities, request } = useScreenshotMode.getState();
  expect(tokens).toHaveLength(3);
  expect(activities.length).toBeGreaterThan(0);
  expect(activities.every(({ tokenId }) => tokenId === tokens?.[0].id)).toBe(
    true,
  );
  expect(activities.map(({ type }) => type)).toEqual(
    expect.arrayContaining([
      ActivityType.PushApproved,
      ActivityType.PushDenied,
    ]),
  );
  expect(activities[0]?.type).toBe(ActivityType.PushApproved);
  expect(request).toBeNull();
  expect(useActivityStore.getState().activities).toBe(savedActivities);

  await useScreenshotMode.getState().stop();
  expect(useScreenshotMode.getState()).toMatchObject({
    tokens: null,
    activities: [],
    request: null,
  });
});

test("dismisses a sample sign-in locally and keeps Screenshot Mode active", async () => {
  const savedRequests = usePushRequestStore.getState().pushRequests;
  const setToolsButtonVisible = jest.fn().mockResolvedValue(undefined);
  const hideMenu = jest.fn().mockResolvedValue(undefined);
  const menu = { setToolsButtonVisible, hideMenu };
  const preferences = {
    getPreferencesAsync: async () => ({ showFloatingActionButton: true }),
  };
  jest.mocked(requireOptionalNativeModule).mockImplementation((name) => {
    return name === "ExpoDevMenu" ? menu : preferences;
  });

  await useScreenshotMode.getState().start("sign-in");
  const { request, tokens, dismissRequest, stop } =
    useScreenshotMode.getState();
  expect(hideMenu).toHaveBeenCalledTimes(1);
  expect(setToolsButtonVisible).toHaveBeenLastCalledWith(false);
  expect(request).toMatchObject({
    status: PushRequestStatus.Pending,
    serial: tokens?.[0].id,
  });

  dismissRequest();
  expect(useScreenshotMode.getState().request).toBeNull();
  expect(useScreenshotMode.getState().tokens).toBe(tokens);
  expect(usePushRequestStore.getState().pushRequests).toBe(savedRequests);

  await stop();
  expect(setToolsButtonVisible).toHaveBeenLastCalledWith(true);
});

test.each([0, 9, 18])(
  "keeps the preview history in order at %i:00",
  async (hour) => {
    const now = new Date(2026, 0, 1, hour);
    jest.useFakeTimers().setSystemTime(now);
    try {
      await useScreenshotMode.getState().start("sign-in");
      const { request, activities } = useScreenshotMode.getState();
      expect(request?.question).toContain("Campus Portal");
      expect(activities[0].title).toBe(request?.title);
      expect(activities[0].timestamp).toBeLessThanOrEqual(now.getTime());
      expect(activities).toEqual(
        [...activities].sort((a, b) => b.timestamp - a.timestamp),
      );
    } finally {
      jest.useRealTimers();
    }
  },
);
