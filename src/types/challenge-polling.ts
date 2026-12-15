import type { PushRequest } from "@/types/push-request";

export type ChallengePollingResult = {
  success: boolean;
  challenges: PushRequest[];
  imageUrl?: string;
  tokenResults?: TokenChallengePollingResult[];
  error?: Error;
};

export type TokenChallengePollingResult = {
  tokenId: string;
  success: boolean;
  imageUrl?: string;
  error?: Error;
};
