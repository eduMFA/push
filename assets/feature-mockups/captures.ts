import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";

import { isTablet, tabletDevices, tabletSize } from "./tablets";

export function dimensions(file: string) {
  const size = execFileSync(
    "magick",
    ["identify", "-ping", "-format", "%w %h\\n", file],
    { encoding: "utf8" },
  ).trim();
  if (!/^\d+ \d+$/.test(size))
    throw new Error("Expected one still image: " + file);
  const [width, height] = size.split(" ").map(Number);
  return { width, height };
}

export function captureSlot(file: string, slots: readonly string[]) {
  const name = file.replace(/\.[^.]+$/, "").toLowerCase();
  return slots.find((slot) => slot === name || slot.replace("/", "-") === name);
}

// Keys describe a screen, never a capture timestamp or directory listing position.
export function readCaptures(folder: string, names: readonly string[]) {
  const root = resolve(folder);
  const files = readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(png|jpe?g)$/i.test(entry.name))
    .map((entry) => relative(root, join(entry.parentPath, entry.name)))
    .sort();
  const manifest = join(root, "captures.json");
  const mapping: unknown = existsSync(manifest)
    ? JSON.parse(readFileSync(manifest, "utf8"))
    : {};
  if (!mapping || typeof mapping !== "object" || Array.isArray(mapping))
    throw new Error("Expected an object in captures.json");
  const slots = ["ios", "android", ...tabletDevices].flatMap((platform) =>
    names.map((name) => platform + "/" + name),
  );
  const errors: string[] = [];
  const selected = new Map<string, string>();
  for (const [slot, file] of Object.entries(mapping)) {
    if (
      !slots.includes(slot) ||
      typeof file !== "string" ||
      !files.includes(file)
    ) {
      errors.push("Unknown screen or file: " + slot + " → " + String(file));
    } else if ([...selected.values()].includes(file)) {
      errors.push("Reused capture: " + file);
    } else selected.set(slot, file);
  }
  for (const file of files) {
    if ([...selected.values()].includes(file)) continue;
    const slot = captureSlot(file, slots);
    if (!slot) {
      console.log("Unmapped:", file);
    } else if (selected.has(slot)) errors.push("Duplicate screen: " + slot);
    else selected.set(slot, file);
  }
  const includesDevice = (device: string) =>
    [...selected.keys()].some((key) => key.startsWith(device + "/"));
  const tablets = tabletDevices.filter(includesDevice);
  const hasPhones =
    includesDevice("ios") || includesDevice("android") || !tablets.length;
  const required = new Set<string>(tablets);
  if (hasPhones) {
    required.add("ios");
    required.add("android");
  }
  for (const slot of slots) {
    const file = selected.get(slot);
    const [platform] = slot.split("/");
    if (!file) {
      if (required.has(platform)) errors.push("Missing " + slot);
      continue;
    }
    const { width, height } = dimensions(join(root, file));
    console.log(slot, width + "×" + height, file);
    if (isTablet(platform)) {
      try {
        tabletSize(platform, width, height);
      } catch (error) {
        errors.push(file + ": " + String(error));
      }
      continue;
    }
    const target = platform === "ios" ? 283 / 615 : 1080 / 2400;
    const tolerance = target * 0.01;
    if (Math.abs(width / height - target) > tolerance)
      errors.push("Wrong aspect ratio for " + slot);
    if (width < (platform === "ios" ? 936 : 612))
      errors.push("Capture too small: " + file);
  }
  if (errors.length) throw new Error(errors.join("\n"));
  return {
    hasPhones,
    tablets,
    get(slot: string) {
      const file = selected.get(slot);
      if (!file) throw new Error("Missing " + slot);
      return join(root, file);
    },
  };
}
