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

type PushRequestSignaturePayload = {
  nonce: string;
  question: string;
  serial: string;
  sslverify: string | boolean;
  title: string;
  url: string;
};

function normalizeSslVerify(
  sslverify: PushRequestSignaturePayload["sslverify"],
) {
  if (typeof sslverify === "boolean") {
    return sslverify ? 1 : 0;
  }

  return sslverify === "1" ? 1 : 0;
}

export function buildPushRequestSignedData(
  payload: PushRequestSignaturePayload,
) {
  return `${payload.nonce}|${payload.url}|${payload.serial}|${payload.question}|${payload.title}|${normalizeSslVerify(payload.sslverify)}`;
}
