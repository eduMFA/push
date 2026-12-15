import type { MessageDescriptor } from "@lingui/core";
import type { TokenAppearance } from "./token-appearance";

export type EditableTokenFields = {
  label: string;
  appearance: TokenAppearance;
};

export type RefreshErrorDetails = {
  message: string;
  serverMessage?: string;
};

export type RolloutFailureDetails = {
  title: MessageDescriptor;
  description: MessageDescriptor;
};
