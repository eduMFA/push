import { deferred } from "./fixtures";
import {
  getFcmRegistrationTarget,
  useNotificationStore,
} from "@/stores/notification";
import { useSettingsStore } from "@/stores/settings";
import { setupNotificationCategories } from "@/utils/notification";
import { getUtils, type Utils } from "@react-native-firebase/app";
import { deleteInstallations } from "@react-native-firebase/installations";
import {
  deleteToken,
  getAPNSToken,
  getMessaging,
  getToken,
  onTokenRefresh,
  registerDeviceForRemoteMessages,
  setAPNSToken,
  unregisterDeviceForRemoteMessages,
} from "@react-native-firebase/messaging";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import { Platform } from "react-native";

jest.mock("@/utils/sentry", () => ({ setSentryTrackingEnabled: jest.fn() }));
jest.mock("react-native-pulsar", () => ({
  Settings: { enableHaptics: jest.fn() },
}));
jest.mock("@/utils/notification", () => ({
  setupNotificationCategories: jest.fn(),
}));
jest.mock("@react-native-firebase/app", () => ({
  getUtils: jest.fn(() => ({
    getPlayServicesStatus: mockGetPlayServicesStatus,
  })),
}));
jest.mock("@react-native-firebase/installations", () => ({
  deleteInstallations: jest.fn(),
  getInstallations: jest.fn(),
}));
jest.mock("@react-native-firebase/messaging", () => ({
  deleteToken: jest.fn(),
  getAPNSToken: jest.fn(),
  getMessaging: jest.fn(() => "messaging"),
  getToken: jest.fn(),
  isDeviceRegisteredForRemoteMessages: jest.fn(() => false),
  onTokenRefresh: jest.fn(),
  registerDeviceForRemoteMessages: jest.fn(),
  setAPNSToken: jest.fn(),
  unregisterDeviceForRemoteMessages: jest.fn(),
}));
const mockGetPlayServicesStatus = jest.fn<
  Promise<Utils.PlayServicesAvailability>,
  []
>();
function availability(
  status: Utils.PlayServicesAvailabilityStatusCodes,
): Utils.PlayServicesAvailability {
  return {
    status,
    isAvailable: status === 0,
    hasResolution: false,
    isUserResolvableError: false,
    error: undefined,
  };
}
const permission: Notifications.NotificationPermissionsStatus = {
  status: Notifications.PermissionStatus.GRANTED,
  granted: true,
  expires: "never",
  canAskAgain: true,
};
const unsubscribe = jest.fn();
beforeEach(async () => {
  await useSettingsStore.persist.rehydrate();
  useSettingsStore.setState({ hasRequestedNotificationPermissions: true });
  useNotificationStore.getState().reset();
  jest.replaceProperty(Platform, "OS", "android");
  jest.replaceProperty(Device, "isDevice", true);
  jest.mocked(getToken).mockReset().mockResolvedValue("fcm");
  jest.mocked(getAPNSToken).mockReset().mockResolvedValue("abcd");
  jest.mocked(setAPNSToken).mockResolvedValue(undefined);
  jest.mocked(deleteToken).mockReset().mockResolvedValue(undefined);
  jest.mocked(deleteInstallations).mockReset().mockResolvedValue(undefined);
  jest.mocked(unregisterDeviceForRemoteMessages).mockResolvedValue(undefined);
  jest.mocked(setupNotificationCategories).mockResolvedValue(undefined);
  mockGetPlayServicesStatus.mockReset().mockResolvedValue(availability(0));
  jest.mocked(onTokenRefresh).mockReturnValue(unsubscribe);
  jest
    .spyOn(Notifications, "getPermissionsAsync")
    .mockResolvedValue(permission);
  jest
    .spyOn(Notifications, "requestPermissionsAsync")
    .mockResolvedValue(permission);
});
afterEach(() => useNotificationStore.getState().reset());

test("turning off push discards an in-flight registration until the user turns it back on", async () => {
  const pendingToken = deferred<string>();
  const registrationStarted = deferred<void>();
  jest.mocked(getToken).mockImplementationOnce(() => {
    registrationStarted.resolve();
    return pendingToken.promise;
  });
  const store = useNotificationStore.getState();
  const settings = useSettingsStore.getState();
  const initialization = store.initialize();
  await registrationStarted.promise;

  settings.setPushNotificationsEnabled(false);
  expect(deleteToken).not.toHaveBeenCalled();
  expect(deleteInstallations).not.toHaveBeenCalled();
  pendingToken.resolve("old");
  expect(await initialization).toBeNull();
  expect(await store.checkPermissions()).toBeNull();
  expect(deleteToken).toHaveBeenCalledTimes(1);
  expect(deleteInstallations).toHaveBeenCalledTimes(1);
  expect(unregisterDeviceForRemoteMessages).not.toHaveBeenCalled();
  expect(await store.requestPermissions()).toBeNull();
  expect(await store.getFcmToken()).toBeNull();
  expect(getFcmRegistrationTarget()).toBeNull();
  expect(onTokenRefresh).not.toHaveBeenCalled();
  expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();

  settings.setPushNotificationsEnabled(true);
  expect(await store.getFcmToken()).toBe("fcm");
  expect(getFcmRegistrationTarget()).toBe("fcm");
});

test("iOS re-enabling waits for deletion and supplies the APNs token before fetching a fresh FCM token", async () => {
  jest.replaceProperty(Platform, "OS", "ios");
  const deletion = deferred<void>();
  const deletionStarted = deferred<void>();
  const apnsToken = deferred<Notifications.DevicePushToken>();
  const apnsRequestStarted = deferred<void>();
  jest
    .mocked(getAPNSToken)
    .mockResolvedValueOnce("abcd")
    .mockResolvedValueOnce(null);
  jest
    .mocked(Notifications.getDevicePushTokenAsync)
    .mockImplementationOnce(() => {
      apnsRequestStarted.resolve();
      return apnsToken.promise;
    });
  jest
    .mocked(getToken)
    .mockResolvedValueOnce("fcm")
    .mockImplementationOnce(async () => {
      expect(setAPNSToken).toHaveBeenCalledWith(getMessaging(), "1234");
      return "new-fcm";
    });
  jest.mocked(deleteInstallations).mockImplementationOnce(() => {
    deletionStarted.resolve();
    return deletion.promise;
  });
  const store = useNotificationStore.getState();
  const settings = useSettingsStore.getState();
  await store.initialize();

  settings.setPushNotificationsEnabled(false);
  await deletionStarted.promise;
  expect(unregisterDeviceForRemoteMessages).toHaveBeenCalledTimes(1);
  expect(deleteToken).toHaveBeenCalledTimes(1);
  settings.setPushNotificationsEnabled(true);
  const newRegistration = store.getFcmToken();
  expect(getToken).toHaveBeenCalledTimes(1);

  deletion.resolve();
  await apnsRequestStarted.promise;
  expect(getToken).toHaveBeenCalledTimes(1);
  expect(useNotificationStore.getState().registrationStatus).toBe("pending");
  apnsToken.resolve({ type: "ios", data: "1234" });
  expect(await newRegistration).toBe("new-fcm");
  expect(registerDeviceForRemoteMessages).toHaveBeenCalledTimes(2);
  expect(getToken).toHaveBeenCalledTimes(2);
});

test("iOS times out waiting for APNs and retries without requesting FCM prematurely", async () => {
  jest.useFakeTimers();
  try {
    jest.replaceProperty(Platform, "OS", "ios");
    const apnsRequestStarted = deferred<void>();
    jest.mocked(getAPNSToken).mockResolvedValueOnce(null);
    jest
      .mocked(Notifications.getDevicePushTokenAsync)
      .mockImplementationOnce(() => {
        apnsRequestStarted.resolve();
        return deferred<Notifications.DevicePushToken>().promise;
      });
    const store = useNotificationStore.getState();
    const initialization = store.initialize();
    await apnsRequestStarted.promise;
    await jest.advanceTimersByTimeAsync(10_000);
    expect(await initialization).toBeNull();
    expect(useNotificationStore.getState().registrationStatus).toBe("failed");
    expect(getToken).not.toHaveBeenCalled();
    expect(await store.getFcmToken()).toBe("fcm");
  } finally {
    jest.useRealTimers();
  }
});

test("turning off push while waiting for APNs prevents stale registration", async () => {
  jest.replaceProperty(Platform, "OS", "ios");
  const started = deferred<void>();
  const apns = deferred<Notifications.DevicePushToken>();
  jest.mocked(getAPNSToken).mockResolvedValueOnce(null);
  jest
    .mocked(Notifications.getDevicePushTokenAsync)
    .mockImplementationOnce(() => {
      started.resolve();
      return apns.promise;
    });
  const store = useNotificationStore.getState();
  const settings = useSettingsStore.getState();
  const initialization = store.initialize();
  await started.promise;
  settings.setPushNotificationsEnabled(false);
  apns.resolve({ type: "ios", data: "stale" });
  expect(await initialization).toBeNull();
  await store.checkPermissions();
  expect(setAPNSToken).not.toHaveBeenCalled();
  expect(getToken).not.toHaveBeenCalled();
  expect(onTokenRefresh).not.toHaveBeenCalled();
  expect(unregisterDeviceForRemoteMessages).toHaveBeenCalledTimes(1);
  settings.setPushNotificationsEnabled(true);
  expect(await store.getFcmToken()).toBe("fcm");
});

test("rejects empty APNs data and retries on a later refresh", async () => {
  jest.replaceProperty(Platform, "OS", "ios");
  jest.mocked(getAPNSToken).mockResolvedValueOnce(null);
  jest.mocked(Notifications.getDevicePushTokenAsync).mockResolvedValueOnce({
    type: "ios",
    data: "",
  });
  const store = useNotificationStore.getState();
  expect(await store.initialize()).toBeNull();
  expect(useNotificationStore.getState().registrationStatus).toBe("failed");
  expect(setAPNSToken).not.toHaveBeenCalled();
  expect(getToken).not.toHaveBeenCalled();
  expect(await store.getFcmToken()).toBe("fcm");
});

test("a failed refresh subscription keeps the token and retries on the next check", async () => {
  jest.mocked(onTokenRefresh).mockImplementationOnce(() => {
    throw new Error("unavailable");
  });
  const store = useNotificationStore.getState();
  expect(await store.initialize()).toBe("fcm");
  await store.checkPermissions();
  expect(onTokenRefresh).toHaveBeenCalledTimes(2);
  expect(useNotificationStore.getState().registrationStatus).toBe("registered");
});

test.each([
  { deletion: "token", fail: deleteToken, installationAttempts: 1 },
  {
    deletion: "installation",
    fail: deleteInstallations,
    installationAttempts: 2,
  },
])(
  "a failed $deletion deletion is retried and completion is saved across launches",
  async ({ fail, installationAttempts }) => {
    jest.mocked(fail).mockRejectedValueOnce(new Error("offline"));
    const store = useNotificationStore.getState();
    useSettingsStore.getState().setPushNotificationsEnabled(false);
    await store.checkPermissions();
    expect(useSettingsStore.getState().hasDeregisteredPush).toBe(false);

    await store.checkPermissions();
    expect(useSettingsStore.getState().hasDeregisteredPush).toBe(true);
    store.reset();
    await useSettingsStore.persist.rehydrate();
    await store.initialize();
    await store.checkPermissions();
    expect(deleteToken).toHaveBeenCalledTimes(2);
    expect(deleteInstallations).toHaveBeenCalledTimes(installationAttempts);
    expect(getToken).not.toHaveBeenCalled();

    useSettingsStore.getState().setPushNotificationsEnabled(true);
    await store.getFcmToken();
  },
);

test("cleans up an existing Firebase installation after upgrading with push off", async () => {
  const store = useNotificationStore.getState();
  const { storage, name } = useSettingsStore.persist.getOptions();
  if (!storage || !name) throw new Error("Missing settings storage");
  const saved = await storage.getItem(name);
  if (!saved) throw new Error("Missing persisted settings");
  await storage.setItem(name, {
    version: 0,
    state: {
      ...saved.state,
      pushNotificationsEnabled: false,
      hasDeregisteredPush: true,
    },
  });

  await useSettingsStore.persist.rehydrate();
  await store.initialize();
  await store.checkPermissions();

  expect(deleteInstallations).toHaveBeenCalledTimes(1);
  expect(useSettingsStore.getState().pushNotificationsEnabled).toBe(false);
  expect(useSettingsStore.getState().hasDeregisteredPush).toBe(true);
  expect(getToken).not.toHaveBeenCalled();

  useSettingsStore.getState().setPushNotificationsEnabled(true);
  await store.getFcmToken();
});

test("startup, foreground checks, and enrollment leave FCM off before a permission request", async () => {
  useSettingsStore.setState({ hasRequestedNotificationPermissions: false });
  jest.replaceProperty(Platform, "OS", "ios");
  const undetermined = {
    ...permission,
    status: Notifications.PermissionStatus.UNDETERMINED,
    granted: false,
  };
  jest
    .mocked(Notifications.getPermissionsAsync)
    .mockResolvedValue(undetermined);
  const store = useNotificationStore.getState();
  expect(await store.initialize()).toBeNull();
  expect(await store.checkPermissions()).toEqual(undetermined);
  expect(await store.getFcmToken()).toBeNull();
  expect(useNotificationStore.getState().registrationStatus).toBe("idle");
  expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  expect(getMessaging).not.toHaveBeenCalled();
  expect(setupNotificationCategories).not.toHaveBeenCalled();
});

test("a denied first request unlocks FCM and is remembered across launches", async () => {
  useSettingsStore.setState({ hasRequestedNotificationPermissions: false });
  jest.replaceProperty(Platform, "OS", "ios");
  const denied = {
    ...permission,
    status: Notifications.PermissionStatus.DENIED,
    granted: false,
  };
  const pendingPermission =
    deferred<Notifications.NotificationPermissionsStatus>();
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({
    ...denied,
    status: Notifications.PermissionStatus.UNDETERMINED,
  });
  jest
    .mocked(Notifications.requestPermissionsAsync)
    .mockReturnValue(pendingPermission.promise);
  const store = useNotificationStore.getState();
  const request = store.requestPermissions();
  expect(store.requestPermissions()).toBe(request);
  expect(await store.checkPermissions()).not.toEqual(denied);
  expect(getMessaging).not.toHaveBeenCalled();
  pendingPermission.resolve(denied);
  expect(await request).toEqual(denied);
  expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(registerDeviceForRemoteMessages).toHaveBeenCalledTimes(1);
  expect(getToken).toHaveBeenCalledTimes(1);
  store.reset();
  await useSettingsStore.persist.rehydrate();
  expect(await store.initialize()).toBe("fcm");
});

test("the default notification grant on older Android versions leaves FCM off", async () => {
  useSettingsStore.setState({ hasRequestedNotificationPermissions: false });
  jest.spyOn(Platform, "Version", "get").mockReturnValue(32);
  expect(await useNotificationStore.getState().initialize()).toBeNull();
  expect(getMessaging).not.toHaveBeenCalled();
});

test("Android reports notifications as denied before the first prompt", async () => {
  useSettingsStore.setState({ hasRequestedNotificationPermissions: false });
  jest.spyOn(Platform, "Version", "get").mockReturnValue(33);
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({
    ...permission,
    status: Notifications.PermissionStatus.DENIED,
    granted: false,
  });
  expect(await useNotificationStore.getState().initialize()).toBeNull();
  expect(getMessaging).not.toHaveBeenCalled();
});

test("preserves registration for an existing iOS permission decision", async () => {
  useSettingsStore.setState({ hasRequestedNotificationPermissions: false });
  jest.replaceProperty(Platform, "OS", "ios");
  expect(await useNotificationStore.getState().initialize()).toBe("fcm");
  expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
});

test("initializes once, caches token, and handles refresh and reset", async () => {
  const store = useNotificationStore.getState();
  expect(await store.getFcmToken()).toBe("fcm");
  expect(await store.initialize()).toBe("fcm");
  expect(await store.getFcmToken()).toBe("fcm");
  expect(getToken).toHaveBeenCalledTimes(1);
  expect(setupNotificationCategories).toHaveBeenCalledTimes(1);
  expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  const refresh = jest.mocked(onTokenRefresh).mock.calls[0][1];
  refresh("refreshed");
  expect(useNotificationStore.getState().fcmToken).toBe("refreshed");
  store.reset();
  expect(unsubscribe).toHaveBeenCalled();
  expect(useNotificationStore.getState()).toMatchObject({
    fcmToken: null,
    isInitialized: false,
    isInitializing: false,
    permissionStatus: null,
    pushCapability: null,
    registrationStatus: "idle",
  });
});
test("startup, foreground checks, and enrollment share in-flight registration", async () => {
  const pendingToken = deferred<string>();
  const registrationStarted = deferred<void>();
  jest.mocked(getToken).mockImplementation(() => {
    registrationStarted.resolve();
    return pendingToken.promise;
  });
  const first = useNotificationStore.getState().initialize();
  const second = useNotificationStore.getState().initialize();
  const permissions = useNotificationStore.getState().checkPermissions();
  const enrollment = useNotificationStore.getState().getFcmToken();
  await registrationStarted.promise;
  pendingToken.resolve("fcm");
  expect(await Promise.all([first, second, enrollment, permissions])).toEqual([
    "fcm",
    "fcm",
    "fcm",
    permission,
  ]);
  expect(getToken).toHaveBeenCalledTimes(1);
});
test.each(["ios-simulator", "google-play-services-unavailable"] as const)(
  "reports capability %s without registering",
  async (capability) => {
    if (capability === "ios-simulator") {
      jest.replaceProperty(Platform, "OS", "ios");
      jest.replaceProperty(Device, "isDevice", false);
    } else {
      mockGetPlayServicesStatus.mockResolvedValue(availability(1));
    }
    expect(await useNotificationStore.getState().initialize()).toBeNull();
    expect(useNotificationStore.getState().pushCapability).toBe(capability);
    expect(getToken).not.toHaveBeenCalled();
    expect(onTokenRefresh).not.toHaveBeenCalled();
  },
);
test("supports physical iOS devices", async () => {
  jest.replaceProperty(Platform, "OS", "ios");
  expect(await useNotificationStore.getState().initialize()).toBe("fcm");
  expect(getUtils).not.toHaveBeenCalled();
});
test("denied notification permission does not make an iPhone unsupported", async () => {
  jest.replaceProperty(Platform, "OS", "ios");
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({
    ...permission,
    granted: false,
    status: Notifications.PermissionStatus.DENIED,
  });
  expect(await useNotificationStore.getState().initialize()).toBe("fcm");
  expect(useNotificationStore.getState()).toMatchObject({
    pushCapability: "supported",
    registrationStatus: "registered",
    permissionStatus: { granted: false },
  });
});
test("a notification category setup failure does not make the device unsupported", async () => {
  jest
    .mocked(setupNotificationCategories)
    .mockRejectedValueOnce(new Error("category setup failed"));
  expect(await useNotificationStore.getState().initialize()).toBe("fcm");
  expect(useNotificationStore.getState()).toMatchObject({
    pushCapability: "supported",
    registrationStatus: "registered",
  });
});
test.each([1, 3, 9] as const)(
  "uses polling without opening Firebase Messaging for Play Services status %s",
  async (status) => {
    mockGetPlayServicesStatus.mockResolvedValue(availability(status));
    expect(await useNotificationStore.getState().initialize()).toBeNull();
    expect(await useNotificationStore.getState().getFcmToken()).toBeNull();
    expect(useNotificationStore.getState()).toMatchObject({
      pushCapability: "google-play-services-unavailable",
      registrationStatus: "unavailable",
    });
    expect(getMessaging).not.toHaveBeenCalled();
  },
);
test("returns to push automatically when Google Play services become available", async () => {
  mockGetPlayServicesStatus.mockResolvedValueOnce(availability(3));
  expect(await useNotificationStore.getState().initialize()).toBeNull();
  expect(await useNotificationStore.getState().getFcmToken()).toBe("fcm");
  expect(useNotificationStore.getState().pushCapability).toBe("supported");
  expect(onTokenRefresh).toHaveBeenCalled();
});
test.each(["ios", "android"] as const)(
  "%s remains push-capable after a temporary registration failure",
  async (platform) => {
    jest.replaceProperty(Platform, "OS", platform);
    jest.mocked(getToken).mockRejectedValue(new Error("registration failed"));
    expect(await useNotificationStore.getState().initialize()).toBeNull();
    expect(useNotificationStore.getState()).toMatchObject({
      pushCapability: "supported",
      registrationStatus: "failed",
    });
    const refresh = jest.mocked(onTokenRefresh).mock.calls[0][1];
    refresh("recovered");
    expect(useNotificationStore.getState()).toMatchObject({
      fcmToken: "recovered",
      registrationStatus: "registered",
    });
  },
);
test.each([2, 18] as const)(
  "keeps push registration retryable for Play Services status %s",
  async (status) => {
    mockGetPlayServicesStatus.mockResolvedValue(availability(status));
    expect(await useNotificationStore.getState().initialize()).toBeNull();
    expect(useNotificationStore.getState()).toMatchObject({
      pushCapability: "supported",
      registrationStatus: "failed",
    });
    expect(getToken).not.toHaveBeenCalled();
  },
);
test("a failed Android capability check remains unknown and can be retried", async () => {
  mockGetPlayServicesStatus.mockRejectedValueOnce(
    new Error("native check failed"),
  );
  expect(await useNotificationStore.getState().initialize()).toBeNull();
  expect(useNotificationStore.getState()).toMatchObject({
    pushCapability: null,
    registrationStatus: "failed",
  });
  expect(await useNotificationStore.getState().getFcmToken()).toBe("fcm");
  expect(useNotificationStore.getState()).toMatchObject({
    pushCapability: "supported",
    registrationStatus: "registered",
  });
});
test("retries registration when initialized without a token", async () => {
  jest.mocked(getToken).mockResolvedValueOnce("");
  expect(await useNotificationStore.getState().initialize()).toBeNull();
  expect(useNotificationStore.getState()).toMatchObject({
    pushCapability: "supported",
    registrationStatus: "failed",
  });
  expect(await useNotificationStore.getState().getFcmToken()).toBe("fcm");
  expect(getToken).toHaveBeenCalledTimes(2);
});
test("refreshes permissions and requests display permission explicitly", async () => {
  expect(await useNotificationStore.getState().checkPermissions()).toEqual(
    permission,
  );
  expect(useNotificationStore.getState().fcmToken).toBe("fcm");
  expect(await useNotificationStore.getState().requestPermissions()).toEqual(
    permission,
  );
  expect(Notifications.requestPermissionsAsync).toHaveBeenCalledWith({
    ios: {
      allowAlert: true,
      allowBadge: true,
      allowSound: true,
      provideAppNotificationSettings: true,
    },
  });
});
test("refreshing registration subscribes to subsequent FCM token changes", async () => {
  await useNotificationStore.getState().checkPermissions();
  expect(onTokenRefresh).toHaveBeenCalledTimes(1);
  const refresh = jest.mocked(onTokenRefresh).mock.calls[0][1];
  refresh("refreshed-after-registration");
  expect(useNotificationStore.getState().fcmToken).toBe(
    "refreshed-after-registration",
  );
});
test("permission lookup errors do not change device capability or prevent registration", async () => {
  jest
    .mocked(Notifications.getPermissionsAsync)
    .mockRejectedValue(new Error("unavailable"));
  expect(await useNotificationStore.getState().initialize()).toBe("fcm");
  expect(useNotificationStore.getState()).toMatchObject({
    isInitialized: true,
    isInitializing: false,
    pushCapability: "supported",
    registrationStatus: "registered",
  });
  expect(await useNotificationStore.getState().checkPermissions()).toBeNull();
});
