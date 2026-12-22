# Store screenshot inbox

Drop original full-resolution PNG or JPEG files here, or share a separate directory.
Keep the original filenames if you like. Use raw portrait captures without a device
frame or an edited background. Use the same theme and language for a set.

| Capture once per device | Dev menu under App | Screen key |
| --- | --- | --- |
| Sign-in prompt | Screenshot Mode → Sign-in | review-sign-ins |
| Scanner | Screenshot Mode → QR Scanner | pair-a-token |
| Token list | Screenshot Mode | manage-tokens |
| Activity log | Screenshot Mode → Activity Log | view-activity |

Use an iPhone with a tall Dynamic Island display (for example 1206 × 2622)
and a 20:9 Android phone (for example 1080 × 2400). Return to the token list and
tap Settings to exit between previews. Include only demo data.
iPhone Duo concepts are excluded from exports.

## Tablets

Supply all four screen keys above for each supported tablet you want to include.
Use a separate capture from each device class. Do not resize a phone capture.
The app currently requests portrait orientation and has native iPad support
disabled. Wait for native support before collecting iPad screenshots.

| Input directory | Capture | Output directory |
| --- | --- | --- |
| ipad/ | 13-inch iPad, 2064 × 2752 or 2048 × 2732 | app-store/ipad/ |
| android-tablet-7/ | 7-inch emulator or device, e.g. 800 × 1280 | play-store/android-tablet-7/ |
| android-tablet-10/ | 10-inch emulator or device, e.g. 1600 × 2560 | play-store/android-tablet-10/ |

Both orientations are supported by the exporter. It preserves native iPad
dimensions. For Android it fits the full capture on a 9:16 or 16:9 canvas
with a subtle gradient in any spare space. No device frame or promotional
text is added. Use a short edge of at least 800 px and a long-to-short
ratio between 5:4 and 16:9. Prefer at least 1080 px on the short edge.

Examples include ipad/review-sign-ins.png and android-tablet-7-pair-a-token.png.
For a tablet-only batch pass a folder containing just the desired tablet
directories to both commands. The Pixel skin is only needed for phone sets.
Empty directories are ignored. A partially supplied set fails validation.

## Preparing a batch

For automatic matching use ios/ and android/ with the screen keys above as
filenames, or flat names like ios-review-sign-ins.png.

For native filenames the person preparing the export maps the files after
reviewing them. Add captures.json in the input folder with one entry per
unmatched screen. Paths are relative to that folder. For example,

    {
      "ios/review-sign-ins": "IMG_0123.PNG",
      "android/pair-a-token": "Pixel/Screenshot_20261222_112300.png"
    }

Run from the repository root with Bun, ImageMagick 7, installed project fonts
and the Android SDK Pixel 8 skin. Set ANDROID_HOME if the SDK is outside the
default macOS location. Both commands accept an optional directory path.

    bun run store:check
    bun run store:export

The check reads metadata only. Unmapped images are listed and skipped.
The exporter checks the inputs again, fits each phone capture to its frame
with at most 1% aspect difference, and writes a new store-exports/batch-*
directory. Use a batch only after the final verification message and visual
review. The original captures and earlier exports are never overwritten.
The inbox and outputs are ignored by Git except for this guide.

- App Store has four 1320 × 2868 iPhone posters.
- Google Play has four 1080 × 1920 phone posters and a 1024 × 500 feature graphic.

The legacy render.ts commands write to the tracked mockup folders. Use the
store commands above for new batches.
