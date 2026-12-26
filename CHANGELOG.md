# Changelog

## [v0.1.0](https://tangled.schnau.dev/schnau.dev/graft/tags/v0.1.0), 2026-12-21

First MVP release of Graft: Effect UI apps on React Native and Expo, in two shapes.

- **Effect UI template** (`graft-template-effect-0.1.0.tgz`), the default: an app on Effect UI's own Fabric host with typed routes and deep links, a kit stack with swipe-back, a React island (Gesture Handler and Reanimated), a sign-in flow on Expo services, and Effect UI DevTools in development builds.
- **Expo Router template** (`graft-template-router-0.1.0.tgz`), the fallback: Effect UI screens rendered by effect-ui-react inside Expo Router's native stack, with the same sign-in flow and DevTools.

Each archive bundles the Graft packages it needs (`@graft/islands`, `@graft/expo`, `@graft/router`), so no npm packages are published yet. Checked on an Android 37 emulator and an iOS 27 simulator. Effect UI is experimental, and so is this.
