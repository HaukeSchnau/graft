// Runs before every module, as a Metro polyfill. React's Fabric renderer reads
// the UI manager's methods once, as it loads, and a release pre-bundle loads it
// before app code. So a proxy goes on the global first and sends each call to
// what the shim installs later; the shim then puts the host object back.
(function (global) {
  var real = global.nativeFabricUIManager;

  if (!real || global.__graft !== undefined) return;

  // Loading C++ Native Animated looks up Fabric's binding through the global,
  // and fails while the proxy is there (NativeAnimatedNodesManagerProvider.cpp).
  // Bridgeless apps expose native modules on nativeModuleProxy instead of __turboModuleProxy.
  var flags =
    (global.__turboModuleProxy && global.__turboModuleProxy("NativeReactNativeFeatureFlagsCxx")) ||
    (global.nativeModuleProxy && global.nativeModuleProxy.NativeReactNativeFeatureFlagsCxx);

  if (flags && flags.cxxNativeAnimatedEnabled && flags.cxxNativeAnimatedEnabled()) {
    // oxlint-disable-next-line schnau/no-throwing-errors -- a polyfill has no caller to return a failure to
    throw new Error(
      "@graft/islands: React Native's cxxNativeAnimatedEnabled feature flag is on, which islands don't support yet. " +
        "Turn it off in the app's native feature flag overrides.",
    );
  }

  // React counts its view tags up from 2, and NativeHost's even tags count down
  // from 0x01000000, from where Android reads view IDs as resource IDs.
  var graft = {
    real: real,
    overrides: {},
    handlers: [],
    route: undefined,
    lowestEffectTag: 0x01000000,
    highestReactTag: 0,
    nextEffectTag: function () {
      var tag = graft.lowestEffectTag - 2;

      // oxlint-disable-next-line schnau/no-throwing-errors -- NativeHost takes a tag and has no failure value to take
      if (tag <= graft.highestReactTag) throw tagsExhausted();

      return (graft.lowestEffectTag = tag);
    },
    tagsExhausted: tagsExhausted,
  };

  global.__graft = graft;
  real.registerEventHandler(function (handle, type, payload) {
    if (graft.route !== undefined) return graft.route(handle, type, payload);

    if (graft.handlers[0] !== undefined) graft.handlers[0](handle, type, payload);
  });

  var methods = {};

  graft.ui = new Proxy(real, {
    get: function (target, key) {
      if (key === "registerEventHandler") {
        return function (handler) {
          graft.handlers.push(handler);
        };
      }

      if (methods[key] !== undefined) return methods[key];

      var value = target[key];

      // oxlint-disable-next-line anti-slop/no-runtime-typeof -- the host object's members are its methods and plain values
      if (typeof value !== "function") return value;

      return (methods[key] = function () {
        var override = graft.overrides[key];

        return (override !== undefined ? override : value).apply(target, arguments);
      });
    },
  });
  global.nativeFabricUIManager = graft.ui;

  function tagsExhausted() {
    return new Error(
      "@graft/islands: React and Effect UI have created 8,388,607 native views between them, all the view tags below " +
        "0x01000000. Reload the app to start over.",
    );
  }
})(typeof globalThis !== "undefined" ? globalThis : global);
