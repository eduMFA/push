const { withInfoPlist, withMainActivity } = require("expo/config-plugins");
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
