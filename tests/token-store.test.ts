import {
  ChallengePollingNetworkError,
  ChallengePollingServerError,
} from "@/errors/challenge-polling";
import { useTokenStore } from "@/stores/token";
import { useActivityStore } from "@/stores/activity";
import { ActivityType } from "@/types/activity";
import {
  PushTokenRefreshErrorType,
  PushTokenRefreshStatus,
  PushTokenRolloutState,
} from "@/types/token";
import { usePushRequestStore } from "@/stores/push-request";
import { PushRequestStatus } from "@/types/push-request";
import {
  deleteTokenPrivateKey,
  isTokenRollingOut,
  performTokenRollout,
  startPendingRollouts,
} from "@/services/token-rollout";
import { parseTokenFromUri } from "@/utils/token";
import { request, token } from "./fixtures";

jest.mock("@/services/token-rollout", () => ({
  deleteTokenPrivateKey: jest.fn(),
  isTokenRollingOut: jest.fn(),
  performTokenRollout: jest.fn(),
  startPendingRollouts: jest.fn(),
}));
beforeEach(async () => {
  jest.useFakeTimers();
  await useTokenStore.persist.rehydrate();
  jest.runOnlyPendingTimers();
  jest.clearAllMocks();
  useTokenStore.setState({ tokens: [] });
  jest.mocked(performTokenRollout).mockResolvedValue({ success: true });
});
afterEach(() => jest.useRealTimers());

test("enrollment starts once even if the same URI is delivered twice", () => {
  const { enrollToken } = useTokenStore.getState();
  const uri = `edumfa-push://token/Account?${new URLSearchParams({
    v: "1",
    serial: token.id,
    url: token.callbackUrl,
    enrollment_credential: token.enrollmentCredential,
  })}`;
  enrollToken(uri);
  enrollToken(uri);
  expect(useTokenStore.getState().tokens).toHaveLength(1);
  expect(performTokenRollout).toHaveBeenCalledTimes(1);
});

test("retry uses the latest rollout state and leaves completed tokens alone", () => {
  const { addToken, updateToken, retryRollout } = useTokenStore.getState();
  addToken({
    ...token,
    rolloutState: PushTokenRolloutState.SendRSAPublicKeyFailed,
  });
  retryRollout(token.id);
  expect(performTokenRollout).toHaveBeenCalledWith(token, updateToken);
  updateToken(token.id, { rolloutState: PushTokenRolloutState.Completed });
  retryRollout(token.id);
  expect(performTokenRollout).toHaveBeenCalledTimes(1);
});

test("deletion clears the local record even if native key cleanup fails", async () => {
  const { addToken, deleteToken } = useTokenStore.getState();
  addToken({ ...token, publicKey: "key" });
  jest.mocked(deleteTokenPrivateKey).mockRejectedValueOnce(new Error("gone"));
  await deleteToken(token.id);
  expect(deleteTokenPrivateKey).toHaveBeenCalledWith(token.id);
  expect(useTokenStore.getState().tokens).toEqual([]);
  await expect(deleteToken("missing")).rejects.toThrow("Token not found");
});

test("records enrollment state changes including retries and clears history on deletion", () => {
  useActivityStore.setState({ activities: [] });
  const store = useTokenStore.getState();
  store.addToken({ ...token, rolloutState: PushTokenRolloutState.Pending });
  store.updateToken(token.id, {
    rolloutState: PushTokenRolloutState.RSAKeyGeneration,
  });
  store.updateToken(token.id, {
    rolloutState: PushTokenRolloutState.RSAKeyGenerationFailed,
  });
  store.updateToken(token.id, { rolloutState: PushTokenRolloutState.Pending });
  store.updateToken(token.id, {
    rolloutState: PushTokenRolloutState.Completed,
  });
  store.updateToken(token.id, {
    rolloutState: PushTokenRolloutState.Completed,
  });
  expect(
    useActivityStore.getState().activities.map((entry) => entry.type),
  ).toEqual([
    ActivityType.EnrollmentCompleted,
    ActivityType.EnrollmentStarted,
    ActivityType.EnrollmentFailed,
    ActivityType.EnrollmentStarted,
  ]);
  store.removeToken(token.id);
  expect(useActivityStore.getState().activities).toEqual([]);
});

test("adds unique tokens, updates only matching token, and removes tokens", () => {
  const store = useTokenStore.getState();
  store.addToken(token);
  store.addToken({ ...token, label: "duplicate" });
  store.addToken({ ...token, id: "other" });
  expect(useTokenStore.getState().tokens).toHaveLength(2);
  store.updateToken(token.id, { label: "updated" });
  expect(useTokenStore.getState().tokens.map((entry) => entry.label)).toEqual([
    "updated",
    token.label,
  ]);
  expect(() => store.updateToken("missing", {})).toThrow("Token not found");
  store.removeToken(token.id);
  expect(useTokenStore.getState().tokens.map((entry) => entry.id)).toEqual([
    "other",
  ]);
});

test("applies a poll in one update while preserving edits and ignoring removed tokens", () => {
  const { addToken, applyPollingResults, updateToken, removeToken } =
    useTokenStore.getState();
  const enrolled = { ...token, rolloutState: PushTokenRolloutState.Completed };
  addToken(enrolled);
  addToken({ ...enrolled, id: "removed" });
  addToken({ ...enrolled, id: "offline" });
  const untouched = { ...token, id: "pending" };
  addToken(untouched);
  updateToken(token.id, { label: "Edited" });
  removeToken("removed");
  const imageUrl = "https://example.org/logo.png";
  const onChange = jest.fn();
  const unsubscribe = useTokenStore.subscribe(onChange);
  try {
    applyPollingResults([]);
    applyPollingResults([
      { tokenId: token.id, success: true, imageUrl },
      { tokenId: "removed", success: true },
      {
        tokenId: "offline",
        success: false,
        error: new ChallengePollingNetworkError(new Error("offline")),
      },
    ]);
  } finally {
    unsubscribe();
  }
  expect(onChange).toHaveBeenCalledTimes(1);
  const { tokens } = useTokenStore.getState();
  expect(tokens).toMatchObject([
    {
      label: "Edited",
      imageUrl,
      appearance: { type: "image" },
      lastRefreshResult: {
        status: PushTokenRefreshStatus.Success,
        timestamp: Date.now(),
      },
    },
    {
      id: "offline",
      lastRefreshResult: {
        status: PushTokenRefreshStatus.Failed,
        timestamp: Date.now(),
        error: "offline",
        errorType: PushTokenRefreshErrorType.Network,
      },
    },
    untouched,
  ]);
  expect(tokens[2]).toBe(untouched);
});

test.each([
  [
    new ChallengePollingServerError(500, "failed"),
    PushTokenRefreshErrorType.Server,
  ],
  [new Error("signing"), PushTokenRefreshErrorType.Unknown],
] as const)("classifies polling failure %p", (error, errorType) => {
  const { addToken, applyPollingResults } = useTokenStore.getState();
  addToken({ ...token, rolloutState: PushTokenRolloutState.Completed });
  applyPollingResults([{ tokenId: token.id, success: false, error }]);
  expect(useTokenStore.getState().tokens[0].lastRefreshResult).toMatchObject({
    error: error.message,
    errorType,
  });
});

test.each([undefined, null])(
  "selects and persists a newly supplied logo when the previous URL is %s",
  async (previousImageUrl) => {
    const { addToken, updateToken } = useTokenStore.getState();
    const appearance = { type: "icon", color: "mint", icon: "work" } as const;
    const imageUrl = "https://example.org/token.png";
    addToken({ ...token, appearance, imageUrl: previousImageUrl });
    updateToken(token.id, { imageUrl });

    const stored = await useTokenStore.persist
      .getOptions()
      .storage?.getItem("token-storage");
    expect(stored?.state.tokens[0]).toMatchObject({
      appearance: { ...appearance, type: "image" },
      imageUrl,
    });
  },
);
test("keeps a custom appearance when the logo URL is refreshed", () => {
  const { addToken, updateToken } = useTokenStore.getState();
  const appearance = { type: "icon", color: "mint", icon: "work" } as const;
  const imageUrl = "https://example.org/token.png";
  addToken({ ...token, imageUrl });
  updateToken(token.id, { appearance });
  updateToken(token.id, { imageUrl });
  expect(useTokenStore.getState().tokens[0].appearance).toEqual(appearance);

  const replacementUrl = "https://example.org/replacement.png";
  updateToken(token.id, { imageUrl: replacementUrl });
  expect(useTokenStore.getState().tokens[0]).toMatchObject({
    appearance,
    imageUrl: replacementUrl,
  });
});
test("removing a token deletes its stored push requests of every status", async () => {
  jest.spyOn(Date, "now").mockReturnValue(request.sentAt);
  const { addToken, removeToken } = useTokenStore.getState();
  const { addPushRequest, clearPushRequests } = usePushRequestStore.getState();
  clearPushRequests();
  addToken(token);
  addToken({ ...token, id: "other" });

  for (const status of Object.values(PushRequestStatus)) {
    addPushRequest({ ...request, id: status, nonce: status, status });
  }
  const otherRequest = { ...request, serial: "other" };
  addPushRequest(otherRequest);

  removeToken(token.id);

  expect(usePushRequestStore.getState().pushRequests).toEqual([otherRequest]);
  await usePushRequestStore.persist.rehydrate();
  expect(usePushRequestStore.getState().pushRequests).toEqual([otherRequest]);
});
test("delegates rollout and propagates errors", async () => {
  const store = useTokenStore.getState();
  await expect(store.rolloutToken("missing")).rejects.toThrow(
    "Token not found",
  );
  store.addToken(token);
  await expect(store.rolloutToken(token.id)).resolves.toBeUndefined();
  expect(performTokenRollout).toHaveBeenCalledWith(token, store.updateToken);
  jest
    .mocked(performTokenRollout)
    .mockResolvedValue({ success: false, error: new Error("offline") });
  await expect(store.rolloutToken(token.id)).rejects.toThrow("offline");
  jest.mocked(performTokenRollout).mockResolvedValue({ success: false });
  await expect(store.rolloutToken(token.id)).resolves.toBeUndefined();
});
test("delegates pending rollout using current state", () => {
  const store = useTokenStore.getState();
  store.startPendingRollouts();
  const [getTokens, updateToken] =
    jest.mocked(startPendingRollouts).mock.calls[0];
  store.addToken(token);
  expect(getTokens()).toEqual([token]);
  expect(updateToken).toBe(store.updateToken);
  jest.mocked(isTokenRollingOut).mockReturnValue(true);
  expect(store.isRollingOut(token.id)).toBe(true);
  expect(isTokenRollingOut).toHaveBeenCalledWith(token.id);
});
test("starts pending rollouts after rehydration", async () => {
  await useTokenStore.persist.rehydrate();
  expect(startPendingRollouts).not.toHaveBeenCalled();
  jest.advanceTimersByTime(100);
  expect(startPendingRollouts).toHaveBeenCalledTimes(1);
  const snapshot = await useTokenStore.persist
    .getOptions()
    .storage?.getItem("token-storage");
  expect(Object.keys(snapshot?.state ?? {})).toEqual(["tokens"]);
});

test("persists the version from each enrollment URI", async () => {
  const { addToken } = useTokenStore.getState();

  for (const version of [1, 2]) {
    const params = new URLSearchParams({
      v: String(version),
      serial: `serial-${version}`,
      url: token.callbackUrl,
      enrollment_credential: token.enrollmentCredential,
      enrollmentCredential: token.enrollmentCredential,
    });
    addToken(parseTokenFromUri(`edumfa-push://token/Account?${params}`));
  }

  await useTokenStore.persist.rehydrate();
  expect(useTokenStore.getState().tokens.map(({ version }) => version)).toEqual(
    [1, 2],
  );
});
