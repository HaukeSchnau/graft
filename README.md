# Graft

Graft is a working name for using Effect UI (`effect/ui`) on mobile together with React Native and Expo,
instead of choosing one of them. Read [docs/design.html](docs/design.html) for the design: three tracks
(compose, bridge, converge) and the plan.

This repository holds the P0 prototypes on the `prototype/p0` bookmark. They are throwaway code that
answers two questions:

- **P0a, bake-off.** The same three-screen app is built twice: on Effect UI's own Fabric host
  (`@effect/ui-native`, no React) and on React through `effect-ui-react`, both in one Expo dev client.
- **P0b, islands.** A shim lets React and Effect UI's NativeHost render inside each other's trees on one
  Fabric surface without changes to React Native's C++. That holds in Node in both directions, and on an
  Android emulator for a React island inside Effect UI.

`decisions.tsv` records each decision, its reason, its evidence and its result.

## Results so far

Sizes are in KB of 1,000 bytes, except the per-package figure, which is KiB from the source map.

| Check | Result |
| --- | --- |
| Release JS, Effect UI Fabric host | 398 KB (133 KB gzip), no React. Effect is pre-bundled and tree-shaken by Vite (`NativeMetro.withEffectUi`) |
| Release JS, React host (with expo-router, Reanimated, FlashList) | 3,924 KB (921 KB gzip), plain Metro. `effect` alone is 1,119 KiB because Metro doesn't tree-shake it |
| React island inside Effect UI, in Node on a fake Fabric | passes: one tree, disjoint tags, a React event re-renders React and reaches Effect UI as a Message, an Effect UI event, 1,000 React commits, island removal |
| Effect UI island inside React, in Node on a fake Fabric | passes: one tree, disjoint tags, an event on each tree, 1,000 Effect UI commits, island removal. No message crosses from the island to React yet |
| Cold start, process start to first commit (Pixel 9 emulator on x86_64, Android 37, release, 11 launches each) | Fabric host median 717 ms (634 to 894). React host median 959 ms (824 to 1,382). JS starts at 534 ms vs 645 ms |
| Scrolling the 1,000-row list, 6 flings, twice per host | no measurable difference: 4.7 to 7.6% of native frames dropped on both. The app's JS frame meter read 12 of 25 frames per fling on both hosts, so it measured an emulator limit, not the hosts |
| Dragging a card while JS is blocked for about 6 s | React host (Reanimated, Gesture Handler): the card follows the finger. Fabric host (kit `Pan`): the card waits for JS |
| React island inside Effect UI on the emulator | passes: renders, taps on each side, a React message reaches Effect UI, 1,000 React commits without an error, and the island's Reanimated card moves while Effect UI blocks JS |
| iOS, and Effect UI inside React on a device | not run yet |

## Open risks on a real surface

A review found most of these by reading React Native's source. None is tested yet.

- **Reparenting.** When NativeHost recreates the view that holds a React island, it appends React's existing
  nodes to a new parent. `ShadowNodeFamily::setParent` asserts in debug builds and keeps the old parent in
  release builds.
- **Load order.** React's renderer caches the UI manager and registers its event handler once, as its
  module loads, and a release pre-bundle loads React Native before any app code. The shim's proxy therefore
  lives in `src/islands/prelude.js`, which Metro runs as a polyfill before every module. An app that uses
  the shim needs that polyfill, and `react` marked external in `NativeMetro.withEffectUi`.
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

`EXPO_PUBLIC_VARIANT` (`fabric`, `react` or `islands`) picks the variant that Metro bundles. For an x86_64
emulator build, run `npx expo prebuild --platform android`, then build with
`ORG_GRADLE_PROJECT_reactNativeArchitectures=x86_64`.

`scripts/patch-effect-ui.sh` changes `node_modules/@effect/ui-native` in four places. The header of the
script describes each change.
