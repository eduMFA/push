const {
  withAppDelegate,
  withInfoPlist,
  withMainActivity,
} = require("expo/config-plugins");
const {
  mergeContents,
} = require("@expo/config-plugins/build/utils/generateCode");

// Expo's portrait default covers phones, and supportsTablet supplies the iPad mask.
// Set the exceptions before React mounts so they also apply during onboarding.
module.exports = function withDeviceOrientation(config) {
  // Expo also includes upside-down portrait on older iPhones with a Home button.
  config = withInfoPlist(config, (config) => {
    config.modResults.UISupportedInterfaceOrientations = [
      "UIInterfaceOrientationPortrait",
    ];
    return config;
  });

  config = withAppDelegate(config, (config) => {
    const delegate = config.modResults;
    delegate.contents = mergeContents({
      src: delegate.contents,
      tag: "edumfa-device-orientation",
      anchor: /^@main$/,
      offset: 0,
      comment: "//",
      newSrc: `internal import ExpoDevice
import UIKit

@available(iOS 27.0, *)
extension SceneDelegate {
  @objc(supportedInterfaceOrientationsForWindowScene:)
  func supportedInterfaceOrientations(for windowScene: UIWindowScene) -> UIInterfaceOrientationMask {
    // The Duo stays a phone in both poses. Simulator uname reports the host architecture.
    let model = ProcessInfo.processInfo.environment["SIMULATOR_MODEL_IDENTIFIER"] ?? UIDevice.modelIdentifier
    let isDuo = model == "iPhone19,4"
    return UIDevice.current.userInterfaceIdiom == .pad || isDuo ? .all : .portrait
  }
}`,
    }).contents;
    return config;
  });

  return withMainActivity(config, (config) => {
    const activity = config.modResults;
    activity.contents = mergeContents({
      src: activity.contents,
      tag: "edumfa-device-orientation",
      anchor: /super\.onCreate\(/,
      offset: 1,
      comment: "    //",
      newSrc: `    if (resources.configuration.smallestScreenWidthDp >= 600) {
      requestedOrientation = android.content.pm.ActivityInfo.SCREEN_ORIENTATION_FULL_USER
    }`,
    }).contents;
    return config;
  });
};
