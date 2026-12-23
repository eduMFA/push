import {
  ChallengePollingNetworkError,
  ChallengePollingServerError,
} from "@/errors/challenge-polling";
import { signPushMessage, verifyPushRequest } from "@/services/push-api";
import type {
  AllChallengesPollingResult,
  ChallengePollingResult,
} from "@/types/challenge-polling";
import type { PushRequest } from "@/types/push-request";
import { type PushToken, PushTokenRolloutState } from "@/types/token";
import { toError } from "@/utils/errors";
import {
  createPendingPushRequest,
  validatePushRequestData,
} from "@/utils/push-request";

function getPolledImageUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return;

  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password) {
      return url.href;
    }
  } catch {
    // Image metadata is optional and should never interrupt challenge polling.
  }
}

async function parseChallengeResponse(
  data: unknown,
  token: PushToken,
): Promise<PushRequest | null> {
  // Unlike FCM string values, JSON can carry a boolean SSL flag.
  if (
    data &&
    typeof data === "object" &&
    "sslverify" in data &&
    typeof data.sslverify === "boolean"
  ) {
    data = { ...data, sslverify: data.sslverify ? "1" : "0" };
  }
  if (!validatePushRequestData(data)) return null;
  if (
    token.serverPublicKey &&
    !(await verifyPushRequest(data, token.serverPublicKey))
  ) {
    return null;
  }
  const now = Date.now();
  return createPendingPushRequest(data, `poll-${data.nonce}-${now}`, now);
}

export async function pollChallengesForToken(
  token: PushToken,
): Promise<ChallengePollingResult> {
  try {
    const timestamp = new Date().toISOString();
    const signature = await signPushMessage(
      `${token.id}|${timestamp}`,
      token.id,
    );
    const url = new URL(token.callbackUrl);
    url.searchParams.set("serial", token.id);
    url.searchParams.set("timestamp", timestamp);
    url.searchParams.set("signature", signature);

    let response: Response;
    try {
      response = await fetch(url.toString(), {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      });
    } catch (error) {
      throw new ChallengePollingNetworkError(toError(error));
    }

    if (response.status === 204 || response.status === 404) {
      // No challenges available
      return { success: true, challenges: [] };
    }

    if (!response.ok) {
      throw new ChallengePollingServerError(
        response.status,
        await response.text(),
      );
    }

    const data: {
      result?: { value?: unknown };
      detail?: { image?: unknown };
    } | null = await response.json();
    const imageUrl = getPolledImageUrl(data?.detail?.image);

    const entries = data?.result?.value ?? [];
    if (!Array.isArray(entries)) throw new Error("Invalid challenge list.");

    const challenges: PushRequest[] = [];
    for (const challengeData of entries) {
      const pushRequest = await parseChallengeResponse(challengeData, token);
      if (pushRequest) {
        challenges.push(pushRequest);
      }
    }

    return { success: true, challenges, ...(imageUrl && { imageUrl }) };
  } catch (error) {
    return { success: false, challenges: [], error: toError(error) };
  }
}

export async function pollAllChallenges(
  tokens: PushToken[],
): Promise<AllChallengesPollingResult> {
  const completed = tokens.filter(
    (token) => token.rolloutState === PushTokenRolloutState.Completed,
  );

  // Each poll returns its own failure so other tokens can still deliver requests.
  const results = await Promise.all(completed.map(pollChallengesForToken));
  const tokenResults = results.map(({ success, error, imageUrl }, index) => ({
    tokenId: completed[index].id,
    success,
    error,
    ...(imageUrl && { imageUrl }),
  }));
  const failures = tokenResults.filter((result) => !result.success).length;

  return {
    success: failures === 0,
    challenges: results.flatMap((result) => result.challenges),
    tokenResults,
    error: failures
      ? new Error(`${failures} token(s) failed to poll`)
      : undefined,
  };
}
