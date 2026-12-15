export type TokenColor =
  "lavender" | "blue" | "mint" | "peach" | "rose" | "yellow";

export type TokenIcon =
  | "education"
  | "work"
  | "institution"
  | "shield"
  | "key"
  | "globe"
  | "mail"
  | "cloud";

export type TokenAppearance = {
  type: "monogram" | "icon" | "image";
  color: TokenColor;
  icon: TokenIcon;
};

const defaultAppearance: TokenAppearance = {
  type: "monogram",
  color: "lavender",
  icon: "education",
};

export function getTokenAppearance(
  appearance?: TokenAppearance,
  imageUrl?: string | null,
): TokenAppearance {
  if (!appearance) {
    return imageUrl
      ? { ...defaultAppearance, type: "image" }
      : defaultAppearance;
  }
  if (appearance.type === "image" && !imageUrl) {
    return { ...appearance, type: "monogram" };
  }
  return appearance;
}
