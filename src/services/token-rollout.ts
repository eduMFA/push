import { KEY_SIZE } from "@/constants/auth";
import { postPushData } from "@/services/push-api";
import { useNotificationStore } from "@/stores/notification";
import { type PushToken, PushTokenRolloutState } from "@/types/token";
import type {
  RolloutResult,
  RolloutStateUpdater,
  TokenGetter,
} from "@/types/token-rollout";
import { stripPemArmor } from "@/utils/crypto";
import { toError } from "@/utils/errors";
import { deleteRsaKeyPair, generateRsaKeyPair } from "@/utils/rsa";
import { parseTokenResponse } from "@/utils/token";
import { i18n } from "@lingui/core";
import { msg } from "@lingui/core/macro";

// Map rollout states to their corresponding failed states
const ROLLOUT_STATE_TO_FAILED_STATE: Partial<
  Record<PushTokenRolloutState, PushTokenRolloutState>
> = {
  [PushTokenRolloutState.RSAKeyGeneration]:
    PushTokenRolloutState.RSAKeyGenerationFailed,
  [PushTokenRolloutState.SendRSAPublicKey]:
    PushTokenRolloutState.SendRSAPublicKeyFailed,
  [PushTokenRolloutState.ParsingResponse]:
    PushTokenRolloutState.ParsingResponseFailed,
};

const rollingOutTokens = new Set<string>();

/**
 * Check if a token is currently being rolled out
 */
export function isTokenRollingOut(id: string): boolean {
  return rollingOutTokens.has(id);
}

export async function performTokenRollout(
  token: PushToken,
  updateState: RolloutStateUpdater,
): Promise<RolloutResult> {
  const { id } = token;

  if (rollingOutTokens.has(id)) {
    return { success: false, error: new Error("Already rolling out") };
  }

  if (PushTokenRolloutState.isFinished(token.rolloutState)) {
    return { success: false, error: new Error("Token already processed") };
  }

  rollingOutTokens.add(id);

  // Track current step for proper error state mapping
  let currentStep: PushTokenRolloutState = PushTokenRolloutState.Pending;

  try {
    const enrollmentStartedAt = token.enrollmentStartedAt ?? Date.now();
    if (token.enrollmentStartedAt === undefined) {
      updateState(id, { enrollmentStartedAt });
    }
    const checkEnrollmentExpiry = () => {
      if (Date.now() >= enrollmentStartedAt + token.ttl * 60_000) {
        currentStep = PushTokenRolloutState.SendRSAPublicKey;
        throw new Error(
          i18n._(msg`Enrollment expired. Scan a new enrollment QR code.`),
        );
      }
    };
    checkEnrollmentExpiry();

    currentStep = PushTokenRolloutState.RSAKeyGeneration;
    updateState(id, { rolloutState: currentStep });
    const { publicKey } = await generateRsaKeyPair(id, KEY_SIZE);
    checkEnrollmentExpiry();
    // The backend requires the field, but accepts an empty Firebase token.
    const fbToken = (await useNotificationStore.getState().getFcmToken()) ?? "";
    checkEnrollmentExpiry();

    currentStep = PushTokenRolloutState.SendRSAPublicKey;
    updateState(id, { rolloutState: currentStep, publicKey });
    const response = await postPushData(token.callbackUrl, {
      enrollment_credential: token.enrollmentCredential,
      serial: id,
      fbtoken: fbToken,
      pubkey: stripPemArmor(publicKey),
    });

    if (!response.ok) {
      updateState(id, {
        rolloutState: PushTokenRolloutState.SendRSAPublicKeyFailed,
      });
      return {
        success: false,
        failedState: PushTokenRolloutState.SendRSAPublicKeyFailed,
      };
    }

    currentStep = PushTokenRolloutState.ParsingResponse;
    updateState(id, { rolloutState: currentStep });

    const serverPublicKey = await parseTokenResponse(response);
    updateState(id, {
      rolloutState: PushTokenRolloutState.Completed,
      serverPublicKey,
      registeredFcmToken: fbToken,
    });

    return { success: true, serverPublicKey };
  } catch (error) {
    const failedState = ROLLOUT_STATE_TO_FAILED_STATE[currentStep];

    if (failedState) {
      updateState(id, { rolloutState: failedState });
    }

    return {
      success: false,
      error: toError(error),
      failedState,
    };
  } finally {
    rollingOutTokens.delete(id);
  }
}

/**
 * Start rollout for all tokens that need it
 */
export function startPendingRollouts(
  getTokens: TokenGetter,
  updateState: RolloutStateUpdater,
): void {
  for (const token of getTokens()) {
    if (
      !PushTokenRolloutState.needsRollout(token.rolloutState) ||
      isTokenRollingOut(token.id)
    ) {
      continue;
    }
    performTokenRollout(token, updateState).catch((error) => {
      console.error("Automatic token enrollment failed.", error);
    });
  }
}

/**
 * Delete the private key associated with a token
 */
export async function deleteTokenPrivateKey(tokenId: string): Promise<void> {
  await deleteRsaKeyPair(tokenId);
}
