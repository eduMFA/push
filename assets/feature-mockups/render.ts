/// <reference types="node" />

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { argv, env } from "node:process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const temp = mkdtempSync(join(tmpdir(), "edumfa-mockups-"));
const brand = "#246FEE";
const ink = "#161D2C";

const features = [
  {
    name: "review-sign-ins",
    title: ["Review", "sign-ins"],
    description: ["See who’s asking, then approve or deny."],
    background: "#0A1B3C",
    glow: "#1649A3",
    accent: "#ADCEFF",
  },
  {
    name: "pair-a-token",
    title: ["Pair with", "a QR code"],
    description: ["Scan a code or upload it from your device."],
    background: "#0A2936",
    glow: "#0B5E6D",
    accent: "#8FE8E2",
  },
  {
    name: "manage-tokens",
    title: ["All your tokens,", "one place"],
    description: ["Find the right token for work, school, or campus."],
    background: "#201947",
    glow: "#463585",
    accent: "#CCBBFF",
  },
  {
    name: "view-activity",
    title: ["See your", "token activity"],
    description: ["Look back at approvals, denials, and enrollment."],
    background: "#101D3B",
    glow: "#314E80",
    accent: "#AFCFFF",
  },
] as const;

type Feature = (typeof features)[number];
type Anchor = "start" | "middle" | "end";
type Weight = "Medium" | "SemiBold" | "Bold";

function escape(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
}

function label(
  x: number,
  y: number,
  value: string,
  size: number,
  fill = ink,
  weight: Weight = "Medium",
  anchor: Anchor = "start",
) {
  return `<text x="${x}" y="${y}" fill="${fill}" font-family="Inter${weight}" font-size="${size}" text-anchor="${anchor}">${escape(value)}</text>`;
}

function rect(
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  radius = 0,
  stroke = "none",
  sw = 1,
) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
}

function circle(
  x: number,
  y: number,
  radius: number,
  fill: string,
  stroke = "none",
  sw = 1,
) {
  return `<circle cx="${x}" cy="${y}" r="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
}

function path(d: string, stroke: string, sw = 2, fill = "none") {
  return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function move(x: number, y: number, content: string, scale = 1) {
  return `<g transform="translate(${x},${y}) scale(${scale})">${content}</g>`;
}

function gradient(
  id: string,
  x2: number,
  y2: number,
  start: string,
  end: string,
) {
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0%" stop-color="${start}"/><stop offset="100%" stop-color="${end}"/></linearGradient>`;
}

const iconPath = {
  search: "M20 20l-4.1-4.1 M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0z",
  settings:
    "M12 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z M10 3h4l.7 2.4 2 .9 2.2-.9 2 3.4-1.6 1.8v2.8l1.6 1.8-2 3.4-2.2-.9-2 .9L14 21h-4l-.7-2.4-2-.9-2.2.9-2-3.4 1.6-1.8v-2.8L3.1 8.8l2-3.4 2.2.9 2-.9z",
  back: "M20 12H4m7-7-7 7 7 7",
  plus: "M12 5v14M5 12h14",
  check: "m5 12 4 4L19 6",
  close: "m6 6 12 12M18 6 6 18",
  image: "M3 5h18v14H3z M4 17l5-5 4 4 3-3 4 4 M15 9h.1",
  delete: "M4 6h16M9 6V3h6v3m3 0-1 15H7L6 6m4 4v7m4-7v7",
  school: "m2 9 10-5 10 5-10 5z M6 11v5c3 3 9 3 12 0v-5m4-2v6",
  case: "M3 7h18v13H3zM8 7V4h8v3M3 12c6 4 12 4 18 0",
  library: "m2 8 10-5 10 5H2zm1 13h18M5 11v7m7-7v7m7-7v7",
  shield: "M12 22c5-2 8-6 8-12V5l-8-3-8 3v5c0 6 3 10 8 12z M8 12l3 3 5-6",
} as const;

function icon(
  name: keyof typeof iconPath,
  x: number,
  y: number,
  size = 24,
  color = ink,
) {
  return move(x, y, path(iconPath[name], color, 1.8), size / 24);
}

function scannerCorners(
  x: number,
  y: number,
  size: number,
  color: string,
  sw = 4,
) {
  const end = size - 26;
  return move(
    x,
    y,
    path(
      `M0 26V9Q0 0 9 0H26 M${end} 0h17q9 0 9 9v17 M0 ${end}v17q0 9 9 9h17 M${end} ${size}h17q9 0 9-9v-17`,
      color,
      sw,
    ),
  );
}

// A decorative QR pattern intentionally contains no enrollment payload.
function qr(x: number, y: number, unit: number) {
  const finder = (left: number, top: number) =>
    rect(left, top, 7, 7, "#172740") +
    rect(left + 1, top + 1, 5, 5, "#FFFFFF") +
    rect(left + 2, top + 2, 3, 3, "#172740");
  const noise = Array.from({ length: 441 }, (_, index) => {
    const row = Math.floor(index / 21);
    const column = index % 21;
    const corner =
      (row < 8 && (column < 8 || column > 12)) || (row > 12 && column < 8);
    const filled = (Math.imul(index + 11, index * 109 + 3631) >>> 5) % 7 < 3;
    return !corner && filled ? `M${column} ${row}h1v1h-1z` : "";
  }).join("");
  return move(
    x,
    y,
    rect(-2, -2, 25, 25, "#FFFFFF", 1.4) +
      finder(0, 0) +
      finder(14, 0) +
      finder(0, 14) +
      path(noise, "none", 0, "#172740"),
    unit,
  );
}

function orbit(x: number, y: number, rings: number[], stroke: string) {
  return rings
    .map((radius) => circle(x, y, radius, "none", stroke, 1))
    .join("");
}

function poster(feature: Feature) {
  return [
    `<defs>${gradient("backdrop", 300, 960, feature.background, feature.glow)}</defs>`,
    rect(0, 0, 540, 960, "url(#backdrop)"),
    orbit(270, 697, [224, 252, 280, 308, 336, 364, 392, 420], "#FFFFFF25"),
    circle(45, 547, 4, feature.accent),
    circle(495, 499, 5, feature.accent),
    circle(472, 781, 3, "#FFFFFF"),
    circle(61, 805, 2.5, "#FFFFFF"),
    icon("shield", 42, 41, 22, feature.accent),
    label(73, 58, "eduMFA Push", 17, "#FFFFFF", "SemiBold"),
    label(42, 132, feature.title[0], 53, "#FFFFFF", "Bold"),
    label(42, 183, feature.title[1], 53, feature.accent, "Bold"),
    label(45, 224, feature.description[0], 17, "#EFF5FF"),
  ].join("");
}

function inApp(feature: Feature) {
  const colors = {
    "review-sign-ins": {
      field: "#DBE9FF",
      edge: "#6796E7",
      solid: brand,
      shadow: "#AFCDFB",
    },
    "pair-a-token": {
      field: "#D4F1F1",
      edge: "#59A9AB",
      solid: "#087F8C",
      shadow: "#B1DCDF",
    },
    "manage-tokens": {
      field: "#EDE5FF",
      edge: "#927CDD",
      solid: "#6952C7",
      shadow: "#D5C4F3",
    },
    "view-activity": {
      field: "#DFECFF",
      edge: "#6A94D9",
      solid: "#2F62BA",
      shadow: "#C2D9FA",
    },
  }[feature.name];
  const tinyLine = (x: number, y: number, w: number, fill: string) =>
    rect(x, y, w, 7, fill, 3.5);
  const art = {
    "review-sign-ins": [
      rect(182, 65, 200, 247, colors.shadow, 27),
      rect(168, 53, 200, 247, "#F7FAFF", 27, colors.edge, 2),
      tinyLine(245, 70, 46, colors.shadow),
      rect(138, 108, 254, 140, "#FFFFFF", 23, colors.edge, 2),
      rect(155, 124, 54, 54, colors.field, 15),
      icon("shield", 167, 136, 30, colors.solid),
      tinyLine(226, 138, 132, colors.solid),
      tinyLine(226, 156, 92, colors.shadow),
      rect(155, 195, 99, 34, colors.field, 9),
      icon("close", 194, 201, 22, colors.solid),
      rect(263, 195, 112, 34, colors.solid, 9),
      icon("check", 308, 201, 22, "#FFFFFF"),
    ],
    "pair-a-token": [
      rect(173, 66, 210, 241, colors.shadow, 27),
      rect(158, 53, 210, 241, "#F5FFFF", 27, colors.edge, 2),
      rect(172, 67, 182, 213, "#E9FAFA", 17),
      qr(213, 124, 4.7),
      scannerCorners(195, 105, 136, colors.solid, 4),
      path("M201 174h124", colors.edge, 2),
    ],
    "manage-tokens": [
      rect(148, 79, 235, 216, colors.shadow, 25),
      rect(135, 66, 235, 216, "#FCFAFF", 25, colors.edge, 2),
      rect(151, 81, 202, 32, colors.field, 16),
      icon("search", 164, 87, 19, colors.solid),
      tinyLine(195, 94, 77, colors.shadow),
      ...(["school", "case", "library"] as const).map((tokenIcon, index) => {
        const y = 121 + index * 49;
        return (
          rect(153, y, 197, 40, "#F2ECFF", 9) +
          rect(162, y + 7, 27, 26, colors.shadow, 7) +
          icon(tokenIcon, 167, y + 12, 17, colors.solid) +
          tinyLine(202, y + 10, [104, 78, 93][index], colors.solid) +
          tinyLine(202, y + 24, 58, colors.shadow)
        );
      }),
      circle(365, 259, 24, colors.solid),
      icon("plus", 352, 246, 26, "#FFFFFF"),
    ],
    "view-activity": [
      rect(156, 76, 232, 230, colors.shadow, 23),
      rect(143, 63, 232, 230, "#F8FBFF", 23, colors.edge, 2),
      icon("back", 161, 85, 20, colors.solid),
      tinyLine(193, 91, 108, colors.solid),
      path("M168 127h182", colors.shadow, 2),
      path("M184 153v101", colors.shadow, 3),
      ...["#187C58", colors.solid, "#B83350"].map((color, index) => {
        const y = 159 + index * 41;
        return (
          circle(184, y + 8, 5, color) +
          tinyLine(202, y, [128, 104, 102][index], color) +
          tinyLine(202, y + 14, 68, colors.shadow)
        );
      }),
    ],
  }[feature.name];

  return [
    circle(262, 178, 146, colors.field),
    orbit(262, 178, [152, 165], colors.shadow),
    circle(111, 104, 5, colors.solid),
    circle(417, 207, 7, colors.edge),
    circle(132, 269, 4, colors.edge),
    circle(401, 87, 3, colors.solid),
    path("M388 118h18m-9-9v18", colors.solid, 2),
    ...art,
  ].join("");
}

function twoStepArtwork() {
  return [
    rect(538, 153, 222, 157, "#31275E", 18, "#8D7ACD", 2),
    rect(550, 165, 198, 128, "#211A48", 11),
    rect(570, 181, 38, 38, "#DCD0FF", 10),
    icon("school", 578, 189, 22, "#583AA6"),
    rect(618, 187, 100, 8, "#C9B6FC", 4),
    rect(618, 205, 72, 6, "#7967AC", 3),
    rect(570, 237, 130, 32, "#44376E", 8),
    circle(590, 253, 3, "#DCD0FF"),
    circle(604, 253, 3, "#DCD0FF"),
    circle(618, 253, 3, "#DCD0FF"),
    circle(632, 253, 3, "#DCD0FF"),
    path("M603 328h92m-46-18v18", "#8D7ACD", 5),
    path("M773 231h38m-9-9 9 9-9 9", "#B6A1FF", 4),
    rect(825, 133, 108, 205, "#25204C", 21, "#AC95F3", 2),
    rect(862, 144, 34, 4, "#9E8ED5", 2),
    circle(879, 230, 34, "#D6C8FF"),
    icon("check", 859, 210, 40, "#543AA4"),
    rect(857, 314, 44, 4, "#9E8ED5", 2),
  ].join("");
}

function renderPlayFeatureGraphic(play: string) {
  render(
    join(play, "feature-graphic.png"),
    1024,
    500,
    1024,
    500,
    [
      `<defs>${gradient("feature", 1024, 500, "#171331", "#493781")}</defs>`,
      rect(0, 0, 1024, 500, "url(#feature)"),
      path(
        "M431 381 816 0 M466 435 902 0 M491 500 991 0 M581 500 1024 57 M670 500 1024 145",
        "#C9B6FC30",
        1.5,
      ),
      label(89, 221, "Two-step", 68, "#FFFFFF", "Bold"),
      label(89, 299, "sign-in", 68, "#D7C6FF", "Bold"),
      label(94, 355, "Confirm from your phone.", 23, "#EEE7FF"),
      twoStepArtwork(),
    ].join(""),
  );
}

function magick(args: string[]) {
  const result = spawnSync("magick", args, {
    env: { ...env, MAGICK_CONFIGURE_PATH: temp },
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error("ImageMagick could not render the asset");
}

function renderAndroidPhone(feature: Feature, output: string, screen: string) {
  const sdk = env.ANDROID_HOME ?? join(homedir(), "Library/Android/sdk");
  const skin = join(sdk, "skins/pixel_8");
  const bezel = join(temp, "phone.png");
  const backdrop = join(temp, "poster.png");
  magick([
    join(skin, "back.webp"),
    "(",
    screen,
    "-resize",
    "1080x2400!",
    join(skin, "mask.webp"),
    "-compose",
    "Over",
    "-composite",
    ")",
    "-geometry",
    "+49+55",
    "-compose",
    "Over",
    "-composite",
    "-resize",
    "612x",
    bezel,
  ]);
  render(backdrop, 1080, 1920, 540, 960, poster(feature));
  magick([
    backdrop,
    bezel,
    "-geometry",
    "+234+550",
    "-compose",
    "Over",
    "-composite",
    "-strip",
    `PNG24:${output}`,
  ]);
}

const appStoreHeadlines = {
  "review-sign-ins": ["Approve or deny", "each sign-in"],
  "pair-a-token": ["Scan a code", "to get started"],
  "manage-tokens": ["Find the right", "token fast"],
  "view-activity": ["Look back at", "past sign-ins"],
} satisfies Record<Feature["name"], [string, string]>;

function renderIPhone(feature: Feature, output: string, screen: string) {
  const [headline, emphasis] = appStoreHeadlines[feature.name];
  const backdrop = join(temp, "iphone-backdrop.png");
  const croppedScreen = join(temp, "iphone-screen.png");
  const mask = join(temp, "iphone-mask.png");
  const bezel = join(root, "app-store/iphone-captures/device-hub-bezel.png");
  render(
    backdrop,
    1206,
    2622,
    603,
    1311,
    [
      `<defs>${gradient("apple", 360, 1311, feature.background, feature.glow)}</defs>`,
      rect(0, 0, 603, 1311, "url(#apple)"),
      // Broad bands frame the phone without competing with its screen.
      circle(302, 984, 688, "#FFFFFF0D"),
      circle(302, 984, 602, "#FFFFFF12"),
      circle(302, 984, 510, "#FFFFFF18"),
      label(301.5, 65, "eduMFA Push", 21, feature.accent, "SemiBold", "middle"),
      label(301.5, 151, headline, 60, "#FFFFFF", "Bold", "middle"),
      label(301.5, 218, emphasis, 60, feature.accent, "Bold", "middle"),
    ].join(""),
  );
  // Device Hub source coordinates: 324 × 648 bezel with a 283 × 615 opening.
  const scale = 3;
  const screenWidth = 283 * scale;
  const screenHeight = 615 * scale;
  render(
    mask,
    screenWidth,
    screenHeight,
    283,
    615,
    rect(0, 0, 283, 615, "#FFFFFF", 44),
    true,
  );
  magick([
    screen,
    "-resize",
    `${screenWidth}x${screenHeight}!`,
    mask,
    "-alpha",
    "set",
    "-compose",
    "DstIn",
    "-composite",
    croppedScreen,
  ]);
  magick([
    backdrop,
    "(",
    bezel,
    "-resize",
    `${324 * scale}x${648 * scale}!`,
    croppedScreen,
    "-geometry",
    `+${21 * scale}+${17 * scale}`,
    "-compose",
    "Over",
    "-composite",
    ")",
    "-geometry",
    "+117+566",
    "-compose",
    "Over",
    "-composite",
    "-strip",
    `PNG24:${output}`,
  ]);
}

const appleConcepts = [
  {
    file: "ipad-pro-13",
    device: "iPad Pro",
    subtitle: "13-inch display",
    width: 2064,
    height: 2752,
    split: true,
    feature: features[2],
  },
  {
    file: "iphone-duo-inner",
    device: "iPhone Duo",
    subtitle: "Inner display",
    width: 2007,
    height: 2853,
    split: true,
    feature: features[3],
  },
  {
    file: "iphone-duo-outer",
    device: "iPhone Duo",
    subtitle: "Outer display",
    width: 1398,
    height: 2034,
    split: false,
    feature: features[0],
  },
] as const;

function renderAppleConcept(
  folder: string,
  concept: (typeof appleConcepts)[number],
) {
  const { feature, split } = concept;
  const width = 540;
  const height = (width * concept.height) / concept.width;
  const screenWidth = split ? 460 : 310;
  const screenHeight = Math.round(
    screenWidth *
      (split ? (concept.file === "ipad-pro-13" ? 0.75 : 0.9) : 2034 / 1398),
  );
  const left = (width - screenWidth) / 2;
  const top = 198;
  const white = "#F5F7FF";
  const secondary = "#BBC3D6";
  const tile = "#252B3A";

  const tokenRows = ["Campus Portal", "Staff Access", "Library Account"].map(
    (name, index) => {
      const y = 116 + 52 * index;
      const badge = ["#BAD4FF", "#B6E9DA", "#E0D0FF"][index];
      return [
        rect(14, y, 147, 42, index === 0 ? "#303C58" : tile, 9),
        rect(21, y + 8, 25, 25, badge, 7),
        label(
          33.5,
          y + 25,
          ["CP", "SA", "LA"][index],
          9,
          "#16213D",
          "Bold",
          "middle",
        ),
        label(53, y + 25, name, 12, white, "SemiBold"),
      ].join("");
    },
  );

  const signIn = [
    rect(28, 99, 254, 245, tile, 17, "#485470"),
    icon("shield", 140, 120, 30, feature.accent),
    label(155, 176, "Review sign-in", 22, white, "Bold", "middle"),
    label(155, 202, "Campus Portal", 13, secondary, "Medium", "middle"),
    rect(44, 221, 222, 42, "#372D25", 8),
    label(
      155,
      246,
      "Only approve sign-ins you started.",
      10,
      "#F7DBB6",
      "Medium",
      "middle",
    ),
    rect(44, 280, 105, 36, "#3C455A", 8),
    rect(160, 280, 106, 36, "#246FEE", 8),
    label(96, 303, "Deny", 12, white, "SemiBold", "middle"),
    label(213, 303, "Approve", 12, white, "SemiBold", "middle"),
  ];

  const activity = [
    path(`M175 22v${screenHeight - 44}`, "#3C4458", 1),
    label(17, 74, "Tokens", 24, white, "Bold"),
    label(194, 75, "Campus Portal", 25, white, "Bold"),
    label(195, 106, "Activity Log", 13, secondary, "SemiBold"),
    ...tokenRows,
    ...[
      "Push request approved",
      "Push request received",
      "Enrollment completed",
    ].map((event, index) => {
      const y = 129 + 49 * index;
      return (
        rect(194, y, 250, 40, tile, 9) +
        circle(209, y + 20, 3.5, index === 1 ? "#83B5FF" : "#71E2B1") +
        label(223, y + 25, event, 12, white, "SemiBold")
      );
    }),
  ];

  render(
    join(folder, `${concept.file}.png`),
    concept.width,
    concept.height,
    width,
    height,
    [
      `<defs>${gradient("concept", 330, height, feature.background, feature.glow)}</defs>`,
      rect(0, 0, width, height, "url(#concept)"),
      orbit(
        270,
        top + screenHeight / 2,
        [193, 221, 249, 277, 305, 333],
        "#FFFFFF23",
      ),
      label(35, 44, "eduMFA Push", 17, white, "SemiBold"),
      label(34, 111, concept.device, 51, white, "Bold"),
      label(35, 151, concept.subtitle, 21, feature.accent, "SemiBold"),
      move(
        left,
        top,
        [
          rect(
            -6,
            -6,
            screenWidth + 12,
            screenHeight + 12,
            "#101320",
            28,
            "#91A3CE",
            2,
          ),
          rect(0, 0, screenWidth, screenHeight, "#161A25", 22),
          label(19, 28, "9:41", 10, secondary, "SemiBold"),
          ...(split ? activity : signIn),
          rect(screenWidth / 2 - 33, screenHeight - 13, 66, 3, "#ABB5CA", 1.5),
        ].join(""),
      ),
      label(
        270,
        height - 31,
        "Layout concept · Placeholder artwork",
        13,
        white,
        "SemiBold",
        "middle",
      ),
    ].join(""),
  );
}

function render(
  output: string,
  width: number,
  height: number,
  logicalWidth: number,
  logicalHeight: number,
  body: string,
  transparent = false,
) {
  const source = join(temp, "render.svg");
  writeFileSync(
    source,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${logicalWidth} ${logicalHeight}">${body}</svg>`,
  );
  magick([
    "-background",
    "none",
    source,
    "-colorspace",
    "sRGB",
    "-strip",
    `${transparent ? "PNG32" : "PNG24"}:${output}`,
  ]);
}

try {
  const fonts = join(root, "../../node_modules/@expo-google-fonts/inter");
  writeFileSync(
    join(temp, "type.xml"),
    `<typemap>${[
      ["Medium", "500Medium"],
      ["SemiBold", "600SemiBold"],
      ["Bold", "700Bold"],
    ]
      .map(
        ([name, file]) =>
          `<type name="Inter${name}" fullname="Inter ${name}" family="Inter${name}" style="normal" stretch="normal" weight="400" glyphs="${escape(join(fonts, file, `Inter_${file}.ttf`))}"/>`,
      )
      .join("")}</typemap>`,
  );

  const store = join(root, "play-store");
  const app = join(root, "in-app");
  const apple = join(root, "app-store");
  const concepts = join(root, "apple-concepts");
  const appStoreOnly = argv.includes("--app-store");
  const playGraphicOnly = argv.includes("--store-art");
  if (!playGraphicOnly) {
    mkdirSync(apple, { recursive: true });
    features.forEach((feature, index) => {
      renderIPhone(
        feature,
        join(apple, `0${index + 1}-${feature.name}.png`),
        join(apple, "iphone-captures", `${feature.name}.png`),
      );
    });
  }
  if (!appStoreOnly) mkdirSync(store, { recursive: true });
  if (!appStoreOnly && !playGraphicOnly) {
    mkdirSync(app, { recursive: true });
    mkdirSync(concepts, { recursive: true });
    features.forEach((feature, index) => {
      renderAndroidPhone(
        feature,
        join(store, `0${index + 1}-${feature.name}.png`),
        join(store, "phone-captures", `phone-${feature.name}.png`),
      );
      render(
        join(app, `${feature.name}.png`),
        1040,
        720,
        520,
        360,
        inApp(feature),
        true,
      );
    });
    appleConcepts.forEach((concept) => renderAppleConcept(concepts, concept));
  }
  if (!appStoreOnly) renderPlayFeatureGraphic(store);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
