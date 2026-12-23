import {
  isPushResponseAccepted,
  postPushData,
  signPushMessage,
} from "@/services/push-api";
import { type PushToken, PushTokenRolloutState } from "@/types/token";
import type { RolloutStateUpdater, TokenGetter } from "@/types/token-rollout";

// Serialize updates per token so an older FCM destination cannot win a race.
const registrations = new Map<string, Promise<void>>();

async function register(
  token: PushToken,
  fcmToken: string | null,
  isCurrent: () => boolean,
): Promise<boolean> {
  const timestamp = new Date().toISOString();
  // eduMFA signs the Python representation of the JSON value.
  const signedToken = fcmToken ?? "None";
  const signature = await signPushMessage(
    `${signedToken}|${token.id}|${timestamp}`,
    token.id,
  );
  if (!isCurrent()) return false;
  const response = await postPushData(token.callbackUrl, {
    serial: token.id,
    new_fb_token: fcmToken,
    timestamp,
    signature,
  });
  if (!response.ok) throw new Error(`FCM update failed: ${response.status}`);
  if (!(await isPushResponseAccepted(response))) {
    throw new Error("The server did not accept the FCM update.");
  }
  return true;
}

export async function syncFcmRegistration(
  getTokens: TokenGetter,
  fcmToken: string | null | undefined,
  updateState: RolloutStateUpdater,
  isCurrent: () => boolean = () => true,
): Promise<void> {
  if (fcmToken === undefined) return;
  await Promise.all(
    getTokens().map(async ({ id }) => {
      const previous = registrations.get(id) ?? Promise.resolve();
      const pending = previous
        .catch(() => {})
        .then(async () => {
          const token = getTokens().find((candidate) => candidate.id === id);
          if (
            !isCurrent() ||
            !token ||
            token.rolloutState !== PushTokenRolloutState.Completed ||
            token.registeredFcmToken === fcmToken
          )
            return;
          const registered = await register(token, fcmToken, isCurrent);
          if (
            registered &&
            getTokens().some((candidate) => candidate.id === id)
          ) {
            updateState(id, { registeredFcmToken: fcmToken });
          }
        });
      registrations.set(id, pending);
      try {
        await pending;
      } catch (error) {
        console.warn(
          "Could not update Firebase registration. Will retry on refresh.",
          error,
        );
      } finally {
        if (registrations.get(id) === pending) registrations.delete(id);
      }
    }),
  );
}
