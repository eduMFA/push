import {
  isPushResponseAccepted,
  postPushData,
  signPushMessage,
} from "@/services/push-api";
import { type PushRequest, PushRequestStatus } from "@/types/push-request";
import type { PushToken } from "@/types/token";
import { toError } from "@/utils/errors";
import {
  playNotificationSuccessHaptic,
  playNotificationWarningHaptic,
} from "@/utils/haptics";
import { isPushRequestExpired } from "@/utils/push-request";

const responding = new Set<string>();
const PUSH_RESPONSE_TIMEOUT_MS = 10_000;

export interface PushAuthResponse {
  success: boolean;
  error?: Error;
}

export async function handlePushAuthRequest(
  request: PushRequest,
  token: PushToken,
): Promise<PushAuthResponse> {
  if (isPushRequestExpired(request.sentAt)) {
    return { success: false, error: new Error("Push request expired.") };
  }
  const isDeclined = request.status === PushRequestStatus.Declined;
  const responseId = `${token.id}|${request.nonce}`;
  if (request.serial !== token.id || responding.has(responseId)) {
    return {
      success: false,
      error: new Error("Invalid or duplicate response."),
    };
  }
  responding.add(responseId);

  const controller = new AbortController();
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const message = `${request.nonce}|${request.serial}${isDeclined ? "|decline" : ""}`;
    const signature = await signPushMessage(message, token.id);
    if (isPushRequestExpired(request.sentAt)) {
      return { success: false, error: new Error("Push request expired.") };
    }

    timeout = setTimeout(() => controller.abort(), PUSH_RESPONSE_TIMEOUT_MS);
    const response = await postPushData(
      token.callbackUrl,
      {
        nonce: request.nonce,
        serial: token.id,
        signature,
        decline: isDeclined ? 1 : 0,
      },
      controller.signal,
    );

    if (response.status !== 200) {
      return {
        success: false,
        error: new Error(`Server returned ${response.status}`),
      };
    }

    if (!(await isPushResponseAccepted(response))) {
      return {
        success: false,
        error: new Error("The server did not accept this response."),
      };
    }

    if (isDeclined) {
      playNotificationWarningHaptic();
    } else {
      playNotificationSuccessHaptic();
    }

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: controller.signal.aborted
        ? new Error("The server did not respond in time.")
        : toError(error),
    };
  } finally {
    clearTimeout(timeout);
    responding.delete(responseId);
  }
}

/**
 * Find the token associated with a push request
 */
export function findTokenForPushRequest(
  request: PushRequest,
  tokens: PushToken[],
): PushToken | undefined {
  return tokens.find((t) => t.id === request.serial);
}
