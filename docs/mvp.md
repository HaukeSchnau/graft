# Graft MVP plan

Graft supports two app shapes. The default runs the app on Effect UI's own Fabric host (`@effect/ui-native`,
no React) and uses React islands for React libraries such as Reanimated. The fallback is an Expo Router app
whose screens are Effect UI components rendered by `effect-ui-react`. The P0 results that led here are in the
README.

## Status

Milestones 1 to 4 are merged and met "Done when" on an Android 37 emulator and an iOS 27 simulator. Both
templates shipped in the [v0.1.0 release](https://git.schnau.dev/schnau/graft/releases/tag/v0.1.0), and CI
runs the checks and tests on every pull request and on main. The MVP is done.

## Done when

On an Android emulator and an iOS simulator, for both shapes:

- `create-expo-app` with the shape's Graft template gives a working app.
- A deep link opens an Effect UI screen with Schema-typed route params, and swipe-back returns from it.
- A sign-in flow uses Expo modules through Effect services, and a test runs it against fake versions of
  those services.
- In a development build, Effect UI's DevTools receive the app's Messages, and an agent reads them through the
  DevTools MCP server.

## Milestones

Each milestone ends in a state someone can check: tests, a device run, or both.

1. **Islands package** (`packages/islands`). The prototype shim as a package: the prelude polyfill, a Metro
   wrapper that adds it and keeps `react` out of the pre-bundle, `ReactIsland` and `EffectIsland`, and the
   `@effect/ui-native` patches applied at install. Fix the risks a package can't ship with: a tag base Android
   doesn't read as resource IDs, closed islands that are never freed, and a clear error when React Native's
   C++ Native Animated flag is on. Check: the island tests pass in the package, and the islands app runs on a
   device.
2. **Expo services** (`packages/expo`). Secure storage, haptics and linking as Effect services, each with a
   live Layer and a fake. They don't depend on the shape. Check: a sign-in flow test passes on the fakes.
3. **Default template** (`templates/effect`). Effect UI Router with Schema-typed routes and deep links, the kit
   stack with swipe-back, one screen with a React island, the sign-in flow on the Expo services, and DevTools in
   development builds. Check: everything under "Done when" on both platforms.
4. **Fallback template** (`templates/router`). An `effectRoute(Screen)` helper that mounts an Effect UI screen
   as an Expo Router route with Schema-typed params, and the same sign-in flow and DevTools. Check: everything
   under "Done when" on both platforms, with native swipe-back from the Expo Router native stack.
5. **Release**. Both templates usable with `create-expo-app --template`, a quick start in the README, and CI
   running the tests and type checks.

Milestones 1 and 2 don't depend on each other. Milestones 3 and 4 need both.

## Open questions

- Native-thread swipe-back on the default shape needs `react-native-screens`' native stack driven from Effect
  UI. The MVP uses the kit's swipe-back, which runs on the JS thread. A spike can follow.
- Leased devices run on other machines, so the DevTools server's loopback port has to reach them through a
  tunnel.
- Publishing the packages to npm needs a scope name and an account.
- The four `@effect/ui-native` patches stay local until Effect accepts the upstream asks.
