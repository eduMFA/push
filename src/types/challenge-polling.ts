import type { PushRequest } from "@/types/push-request";

export type ChallengePollingResult = {
  success: boolean;
  challenges: PushRequest[];
  imageUrl?: string;
  error?: Error;
};

export type TokenChallengePollingResult = Omit<
  ChallengePollingResult,
  "challenges"
> & {
  tokenId: string;
};

export type AllChallengesPollingResult = Omit<
  ChallengePollingResult,
  "imageUrl"
> & {
  tokenResults: TokenChallengePollingResult[];
};
