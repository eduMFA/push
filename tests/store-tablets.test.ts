import { captureSlot } from "../assets/feature-mockups/captures";
import { tabletSize } from "../assets/feature-mockups/tablets";

test.each([
  [2064, 2752],
  [2732, 2048],
])("preserves native iPad dimensions %i × %i", (width, height) => {
  expect(tabletSize("ipad", width, height)).toEqual({ width, height });
});

test("rejects phone images and incompatible iPad resolutions", () => {
  expect(() => tabletSize("ipad", 1206, 2622)).toThrow();
  expect(() => tabletSize("ipad", 1536, 2048)).toThrow();
  expect(() => tabletSize("android-tablet-7", 1080, 2400)).toThrow();
  expect(() => tabletSize("android-tablet-10", 640, 1024)).toThrow();
});

test.each([
  [800, 1280],
  [2560, 1600],
  [2160, 3840],
  [4096, 3072],
])("fits %i × %i to the matching Play orientation", (width, height) => {
  const output = tabletSize("android-tablet-10", width, height);
  expect(output.width > output.height).toBe(width > height);
  const short = Math.min(output.width, output.height);
  const long = Math.max(output.width, output.height);
  expect(long * 9).toBe(short * 16);
  expect(short).toBeGreaterThanOrEqual(1080);
  expect(long).toBeLessThanOrEqual(3840);
});

test.each(["android-tablet-7", "android-tablet-10", "ipad"])(
  "matches both folder and flat input names for %s",
  (device) => {
    const slot = device + "/review-sign-ins";
    const slots = ["android/review-sign-ins", slot];
    expect(captureSlot(slot + ".PNG", slots)).toBe(slot);
    expect(captureSlot(device + "-review-sign-ins.jpg", slots)).toBe(slot);
  },
);
