// Copied from the Expo example of Effect's @effect/ui-native (MIT, Effect-TS/effect at 85b93c0).
// See THIRD_PARTY_NOTICES.md. Renamed to kebab-case.
// Enable W3C pointer events before the first surface starts.
// Both platforms disable them by default.
const { withAppDelegate, withMainApplication } = require("expo/config-plugins");
const insertAfter = require("./insert-after.cjs");

module.exports = (config) =>
  withMainApplication(
    withAppDelegate(config, (config) => {
      config.modResults.contents = insertAfter(
        config.modResults.contents,
        /didFinishLaunchingWithOptions[^{]*\{/,
        "    RCTSetDispatchW3CPointerEvents(true)",
        "AppDelegate",
      );
      return config;
    }),
    (config) => {
      config.modResults.contents = insertAfter(
        config.modResults.contents,
        /super\.onCreate\(\)/,
        "    com.facebook.react.config.ReactFeatureFlags.dispatchPointerEvents = true",
        "MainApplication",
      );
      return config;
    },
  );
