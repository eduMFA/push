import { ActivityType, type Activity } from "@/types/activity";
import { PushRequestStatus, type PushRequest } from "@/types/push-request";
import type { PushToken } from "@/types/token";

const sampleRequestTitle = "Sample sign-in request";

export function createSamplePushRequest(token: PushToken): PushRequest {
  const sentAt = Date.now();
  const id = `sample-push-request-${sentAt}`;

  return {
    id,
    status: PushRequestStatus.Pending,
    sentAt,
    nonce: `${id}-nonce`,
    question: "Do you want to approve this sample sign-in?",
    serial: token.id,
    signature: "sample-signature",
    sslverify: token.sslVerify.toString(),
    title: sampleRequestTitle,
    url: token.callbackUrl,
  };
}

export function createSampleActivities(tokenId: string): Activity[] {
  const batchId = Date.now();
  const activities = [
    { type: ActivityType.EnrollmentStarted, daysAgo: 14, minutesAgo: 30 },
    { type: ActivityType.EnrollmentFailed, daysAgo: 14, minutesAgo: 28 },
    { type: ActivityType.EnrollmentStarted, daysAgo: 7, minutesAgo: 60 },
    { type: ActivityType.EnrollmentCompleted, daysAgo: 7, minutesAgo: 58 },
    { type: ActivityType.PushReceived, daysAgo: 1, minutesAgo: 15 },
    { type: ActivityType.PushDenied, daysAgo: 1, minutesAgo: 14 },
    { type: ActivityType.PushReceived, daysAgo: 0, minutesAgo: 10 },
    { type: ActivityType.PushExpired, daysAgo: 0, minutesAgo: 8 },
    { type: ActivityType.PushReceived, daysAgo: 0, minutesAgo: 2 },
    { type: ActivityType.PushApproved, daysAgo: 0, minutesAgo: 1 },
  ] as const;

  return activities.map(({ type, daysAgo, minutesAgo }, index) => {
    const timestamp = new Date(batchId);
    timestamp.setDate(timestamp.getDate() - daysAgo);
    timestamp.setMinutes(timestamp.getMinutes() - minutesAgo);

    return {
      id: `sample-activity-${batchId}-${index}`,
      tokenId,
      type,
      timestamp: timestamp.getTime(),
      title: type.startsWith("push_") ? sampleRequestTitle : undefined,
    };
  });
}
