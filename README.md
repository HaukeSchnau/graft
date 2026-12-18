# Graft

Graft is a working name for using Effect UI (`effect/ui`) on mobile together with React Native and Expo,
instead of choosing one of them. Read [docs/design.html](docs/design.html) for the design: three tracks
(compose, bridge, converge) and the plan.

This repository holds the P0 prototypes on the `prototype/p0` bookmark. They are throwaway code that
answers two questions:

- **P0a, bake-off.** The same three-screen app is built twice: on Effect UI's own Fabric host
  (`@effect/ui-native`, no React) and on React through `effect-ui-react`, both in one Expo dev client.
- **P0b, islands.** A shim lets React and Effect UI's NativeHost render inside each other's trees on one
  Fabric surface. The aim is to need no changes to React Native's C++. So far that holds in Node only.

`decisions.tsv` records each decision, its reason, its evidence and its result.

## Results so far

Sizes are in KB of 1,000 bytes, except the per-package figure, which is KiB from the source map.

| Check | Result |
| --- | --- |
| Release JS, Effect UI Fabric host | 398 KB (133 KB gzip), no React. Effect is pre-bundled and tree-shaken by Vite (`NativeMetro.withEffectUi`) |
| Release JS, React host (with expo-router, Reanimated, FlashList) | 3,924 KB (921 KB gzip), plain Metro. `effect` alone is 1,119 KiB because Metro doesn't tree-shake it |
| React island inside Effect UI, in Node on a fake Fabric | passes: one tree, disjoint tags, a React event re-renders React and reaches Effect UI as a Message, an Effect UI event, 1,000 React commits, island removal |
| Effect UI island inside React, in Node on a fake Fabric | passes: one tree, disjoint tags, an event on each tree, 1,000 Effect UI commits, island removal. No message crosses from the island to React yet |
| Startup, scroll, drag with the JS thread blocked | not measured: no device yet |

## Open risks on a real surface

A review found these by reading React Native's source. None is tested yet.

- **Reparenting.** When NativeHost recreates the view that holds a React island, it appends React's existing
  nodes to a new parent. `ShadowNodeFamily::setParent` asserts in debug builds and keeps the old parent in
  release builds.
- **Load order.** `graft.ts` must load before anything loads React's Fabric renderer. React caches the UI
  manager and registers its event handler once.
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
