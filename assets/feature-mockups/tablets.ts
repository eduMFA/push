export const tabletDevices = [
  "ipad",
  "android-tablet-7",
  "android-tablet-10",
] as const;
export type TabletDevice = (typeof tabletDevices)[number];

export function isTablet(device: string): device is TabletDevice {
  return tabletDevices.some((name) => name === device);
}

export function tabletSize(
  device: TabletDevice,
  width: number,
  height: number,
) {
  const short = Math.min(width, height);
  const long = Math.max(width, height);
  if (device === "ipad") {
    if (
      (short === 2064 && long === 2752) ||
      (short === 2048 && long === 2732)
    ) {
      return { width, height };
    }
    throw new Error(
      "Use a native 13-inch iPad capture (2064 × 2752 or 2048 × 2732, either orientation)",
    );
  }
  if (short < 800 || long / short < 1.25 || long / short > 16 / 9 + 1 / short) {
    throw new Error(
      "Expected an Android tablet capture from 5:4 to 16:9 with a short side of at least 800 px",
    );
  }
  // Fit the entire UI inside a 16:9 or 9:16 Play canvas.
  const unit = Math.max(120, Math.min(240, Math.ceil(short / 9)));
  return width > height
    ? { width: 16 * unit, height: 9 * unit }
    : { width: 9 * unit, height: 16 * unit };
}
