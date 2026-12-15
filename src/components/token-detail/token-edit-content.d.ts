import type { PushToken } from "@/types/token";
import type { EditableTokenFields } from "@/types/token-detail";

export type TokenEditContentProps = {
  token: PushToken;
  fields: EditableTokenFields;
  onChange: (changes: Partial<EditableTokenFields>) => void;
};

export declare function TokenEditContent(
  props: TokenEditContentProps,
): React.JSX.Element;
