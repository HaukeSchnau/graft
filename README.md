# Graft

Graft is a working name for using Effect UI (`effect/ui`) on mobile together with React Native and Expo,
instead of choosing one of them. Read [docs/design.html](docs/design.html) for the design: three tracks
(compose, bridge, converge) and the plan, and [docs/mvp.md](docs/mvp.md) for the MVP: both app shapes, with
Effect UI's own host plus React islands as the default and an Expo Router app as the fallback.

## Quick start

Download a template from the [v0.1.0 release](https://tangled.schnau.dev/schnau.dev/graft/tags/v0.1.0) and
create an app from it. `create-expo-app` takes a local archive, not a URL.

```sh
curl -Lo graft-template-effect-0.1.0.tgz https://tangled.schnau.dev/schnau.dev/graft/artifacts/3n5l6lz7ce7bl
bunx create-expo-app my-app --template ./graft-template-effect-0.1.0.tgz
```

That's the default shape. For the Expo Router fallback, use
[`graft-template-router-0.1.0.tgz`](https://tangled.schnau.dev/schnau.dev/graft/artifacts/3n5l6mannntbl).
Each archive bundles the Graft packages it needs. The template's README says how to run it on a device and
connect Effect UI's DevTools.

## What's here

The [Expo services package](packages/expo/README.md) provides secure storage, haptics, and deep links for both app shapes.
The package includes an Effect UI sign-in example and tests that run without a device.

The [Effect UI template](templates/effect/README.md) is the default shape: an app on Effect UI's own
Fabric host with typed routes, a kit stack with swipe-back, a React island, and the shared sign-in.

The [Expo Router template](templates/router/README.md) mounts Effect UI screens in a native stack.
Create an app from a local archive, open a typed deep link, and inspect its messages over MCP.

The [islands package](packages/islands/README.md) renders React inside Effect UI and Effect UI inside React on
one Fabric surface. It fixes three of the open risks below: view tags, closed islands, and C++ Native Animated.

This repository holds the P0 prototypes on the `prototype/p0` bookmark. They are throwaway code that
answers two questions:

- **P0a, bake-off.** The same three-screen app is built twice: on Effect UI's own Fabric host
  (`@effect/ui-native`, no React) and on React through `effect-ui-react`, both in one Expo dev client.
- **P0b, islands.** A shim lets React and Effect UI's NativeHost render inside each other's trees on one
  Fabric surface without changes to React Native's C++. That holds in Node in both directions, and on an
  Android emulator and an iOS simulator for a React island inside Effect UI.

`decisions.tsv` records each decision, its reason, its evidence and its result.

## Results so far

Sizes are in KB of 1,000 bytes, except the per-package figure, which is KiB from the source map. "First render"
is a zero-delay timer that the home screen's first view schedules; it runs after that render, not at a
confirmed native commit. Both hosts are timed the same way.

| Check | Result |
| --- | --- |
| Release JS, Effect UI Fabric host | 398 KB (133 KB gzip), no React. Effect is pre-bundled and tree-shaken by Vite (`NativeMetro.withEffectUi`) |
| Release JS, React host (with expo-router, Reanimated, FlashList) | 3,924 KB (921 KB gzip), plain Metro. `effect` alone is 1,119 KiB because Metro doesn't tree-shake it |
| React island inside Effect UI, in Node on a fake Fabric | passes: one tree, disjoint tags, a React event re-renders React and reaches Effect UI as a Message, an Effect UI event, 1,000 React commits, island removal |
| Effect UI island inside React, in Node on a fake Fabric | passes: one tree, disjoint tags, an event on each tree, 1,000 Effect UI commits, island removal. No message crosses from the island to React yet |
| Cold start to first render, Android (Pixel 9 emulator on x86_64, Android 37, release, 11 launches each, from process creation) | Fabric host median 717 ms (634 to 894). React host median 959 ms (824 to 1,382). JS starts at 534 ms vs 645 ms |
| Cold start to first render, iOS (iPhone 17 simulator on an M1, iOS 27.0, release, 10 launches each, from the process's first log line) | Fabric host median 361 ms (347 to 380). React host median 425 ms (413 to 517). JS starts at 332 ms vs 376 ms |
| Scrolling the 1,000-row list on Android, 6 flings, twice per host | no measurable difference: gfxinfo marked 4.7 to 7.6% of frames janky on both. The app's JS frame meter read 12 or 13 of 25 expected callbacks per fling on both hosts; why it reads about half is not established |
| Dragging a card while JS is blocked for about 6 s, Android and iOS | React host (Reanimated, Gesture Handler): the card had moved before JS was free. Fabric host (kit `Pan`): the card moved only after JS was free. A screenshot about 2 to 4 s into the block shows this; continuous tracking during the block wasn't recorded |
| React island inside Effect UI, Android and iOS | passes on both: renders, taps on each side, a React message reaches Effect UI, 1,000 React commits without an error, and the island's Reanimated card had moved before Effect UI's JS block ended |
| Effect UI inside React on a device, and scrolling on iOS | not run yet |

## Open risks on a real surface

A review found most of these by reading React Native's source. None is tested yet.

- **Reparenting.** When NativeHost recreates the view that holds a React island, it appends React's existing
  nodes to a new parent. `ShadowNodeFamily::setParent` asserts in debug builds and keeps the old parent in
  release builds.
- **Load order.** React's renderer caches the UI manager and registers its event handler once, as its
  module loads, and a release pre-bundle loads React Native before any app code. The shim's proxy therefore
  lives in `src/islands/prelude.js`, which Metro runs as a polyfill before every module. An app that uses
  the shim needs that polyfill, and `react` marked external in `NativeMetro.withEffectUi`.
- **Native Animated in C++.** With React Native's `cxxNativeAnimatedEnabled` flag on (off by default, on in
  Android Canary), loading Native Animated looks up the UI manager binding while the proxy is still on the
  global, which fails (`NativeAnimatedNodesManagerProvider.cpp:51`).
- **Closed islands are never freed.** The shim keeps each closed island's entry so late commits are dropped,
  which also keeps its nodes and state alive.
- **A border that doesn't draw.** The island's root is a `GestureHandlerRootView` with a border. Its padding
  and gap apply on both platforms, but the border draws on iOS only. It is not yet known whether Gesture
  Handler or the shim drops it.
- **View tags as resource IDs.** Android reads view IDs of `0x01000000` and up as resource IDs. Effect UI's
  tags start at 2^28, so tools that dump the view tree log "Invalid resource ID" for each of its views.
- **Made-up root tags.** React islands render into root tags 900,011 and up. React Native's DOM APIs
  (`ownerDocument`, `getElementById`) see no such root.
- **Touches across the boundary.** Each event goes to one renderer only, so touch and responder state does
  not cross between React and Effect UI. React DevTools' inspector throws on an Effect UI node.

## Run it

```sh
cd app
npm install --legacy-peer-deps --include=dev   # postinstall patches @effect/ui-native
npm test                                       # both island tests
npm run typecheck
scripts/export-size.sh fabric                  # or react, islands
```

`EXPO_PUBLIC_VARIANT` (`fabric`, `react` or `islands`) picks the variant that Metro bundles. For device
measurements, `scripts/build-release.sh <variant>` builds a release APK (run `npx expo prebuild --platform
android` once), and `scripts/build-ios-release.sh <variant>` builds a Release simulator app on a Mac. iOS
leaves out the Expo dev client, because `expo-dev-launcher` 58.1.1 doesn't compile with Xcode 27.0.
`scripts/cold-start.sh`, `scroll.sh` and `drag.sh` drive a leased device through agent-device.

`scripts/patch-effect-ui.sh` changes `node_modules/@effect/ui-native` in four places. The header of the
script describes each change.
