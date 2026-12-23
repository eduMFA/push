import { SIGN_ALGORITHM } from "@/constants/auth";
import type { PushRequestData } from "@/types/push-request";
import { base32ToBase64, base64ToBase32 } from "@/utils/crypto";
import { buildPushRequestSignedData } from "@/utils/push-request";
import { signMessage, verifyMessage } from "@/utils/rsa";

// The native module uses Base64. The eduMFA API exchanges Base32 signatures.
export async function signPushMessage(message: string, tokenId: string) {
  return base64ToBase32(await signMessage(message, tokenId, SIGN_ALGORITHM));
}

export async function verifyPushRequest(
  request: PushRequestData,
  serverPublicKey: string,
): Promise<boolean> {
  try {
    return await verifyMessage(
      buildPushRequestSignedData(request),
      base32ToBase64(request.signature),
      serverPublicKey,
    );
  } catch {
    console.warn("Could not verify push request signature.");
    return false;
  }
}

export function postPushData(
  callbackUrl: string,
  body: Record<string, string | number | null>,
  signal?: AbortSignal,
) {
  return fetch(callbackUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
}

export async function isPushResponseAccepted(response: Response) {
  const body: { result?: { status?: unknown; value?: unknown } } | null =
    await response.json();
  return body?.result?.status === true && body.result.value === true;
}
