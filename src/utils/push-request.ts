import {
  type PushRequest,
  type PushRequestData,
  PushRequestStatus,
} from "@/types/push-request";

export const PUSH_REQUEST_MAX_AGE_MS = 2 * 60 * 1000;

export function getPushRequestDeadline(
  sentAt: number,
  maxAgeMs = PUSH_REQUEST_MAX_AGE_MS,
) {
  return Number.isFinite(sentAt) ? sentAt + maxAgeMs : -Infinity;
}

export function isPushRequestExpired(sentAt: number, now = Date.now()) {
  return now >= getPushRequestDeadline(sentAt);
}

export function validatePushRequestData(
  data: unknown,
): data is PushRequestData {
  if (!data || typeof data !== "object") return false;
  const fields = data as Record<string, unknown>;
  return (
    typeof fields.nonce === "string" &&
    typeof fields.question === "string" &&
    typeof fields.serial === "string" &&
    typeof fields.signature === "string" &&
    typeof fields.sslverify === "string" &&
    typeof fields.title === "string" &&
    typeof fields.url === "string"
  );
}

export function createPendingPushRequest(
  data: PushRequestData,
  id: string,
  sentAt: number,
): PushRequest {
  // Only persist protocol fields. Delivery metadata and status are local.
  return {
    id,
    status: PushRequestStatus.Pending,
    sentAt,
    nonce: data.nonce,
    question: data.question,
    serial: data.serial,
    signature: data.signature,
    sslverify: data.sslverify,
    title: data.title,
    url: data.url,
  };
}

type PushRequestSignaturePayload = Omit<
  PushRequestData,
  "signature" | "sslverify"
> & {
  sslverify: string | boolean;
};

export function buildPushRequestSignedData(
  payload: PushRequestSignaturePayload,
) {
  const { nonce, url, serial, question, title, sslverify } = payload;
  const verify = sslverify === true || sslverify === "1" ? 1 : 0;
  return `${nonce}|${url}|${serial}|${question}|${title}|${verify}`;
}
