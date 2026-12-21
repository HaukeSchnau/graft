# React islands for Effect UI

`@graft/islands` lets React and Effect UI's own Fabric host (`@effect/ui-native`) render on one
surface. `ReactIsland` runs React content, such as a Reanimated card, inside an Effect UI view, and
`EffectIsland` runs an Effect UI app inside a React tree. The workspace targets Expo SDK 58, React
Native 0.88 and Effect 4.2.1.

## Set up an app

1. Add `@graft/islands` as a `workspace:*` dependency, with `@effect/ui-native`, `effect`, `react`,
   `react-native`, `react-native-gesture-handler`, `react-native-reanimated` and
   `react-native-worklets`, and `vite` 8 as a dev dependency: Effect UI's release builds pre-bundle the
   app with it.
2. Apply the `@effect/ui-native` patch. This workspace lists it under `patchedDependencies` in the
   root `package.json`, and Bun applies it on every install. An app outside the workspace copies
   `patches/@effect%2Fui-native@4.2.1.patch` and adds the same entry. The patch needs exactly
   `@effect/ui-native` 4.2.1.
3. Wrap the Metro config:

   ```ts
   // metro.config.ts
   import { IslandsMetro } from "@graft/islands/IslandsMetro";
   import ExpoMetro from "expo/metro-config";

   export default IslandsMetro.withIslands(ExpoMetro.getDefaultConfig(import.meta.dirname));
   ```

   `withIslands` is `NativeMetro.withEffectUi` with two additions. It runs `src/prelude.js` before
   every module, and it keeps React, Gesture Handler, Reanimated and Worklets out of the release
   pre-bundle, so that the app has one copy of each.
4. Import `@graft/islands` from the entry module, before `NativeApp.register` runs.

## Use a React island

```ts
import { ReactIsland } from "@graft/islands";
import * as Mount from "effect/ui/Mount";

const Card = ReactIsland.make("Card", {}, (_, emit: (event: Swiped) => void) =>
  createElement(SwipeCard, { onSwipe: emit }),
);

// In an Effect UI view:
h.view.prop("collapsable", false).onMount(Card().pipe(Mount.map((event) => Msg.Swiped(event))));
```

Pass `{ args: { ... } }` to `make` to give the React root data from the Model. New args re-render
the root.

## Use an Effect UI island

```tsx
<EffectIsland app={NativeApp.mount(Counter, {})} style={{ flex: 1 }} />
```

`app` takes what `NativeApp.register` takes. The island runs the `app` it mounted with, so a new
Layer on each render doesn't restart it.

## The patch

The patch changes `@effect/ui-native` 4.2.1 in three files:

- `NativeHost.js` takes its view tags from the prelude, and appends the shadow nodes a React island
  commits after a node's own children.
- `NativeApp.js` takes the shim's UI manager from the prelude, because the global must stay Fabric's
  host object.
- `node/internal/vitest.js`, for tests only, compiles React Native with Babel and `flow-parser`, as
  Expo's Metro does. React Native 0.88 uses Flow syntax that `flow-remove-types` can't parse.

## Limits

- React and Effect UI share the even view tags below `0x01000000`, because Android reads larger view
  IDs as resource IDs. React counts up from 2, and Effect UI counts down. The app stops with an
  error once they have created 8,388,607 native views between them, and a reload starts the count
  again.
- React Native's `cxxNativeAnimatedEnabled` flag must stay off. The prelude stops the app at startup
  if it is on.
- Kit components in an `EffectIsland` get `Native.Device`'s default value, not the device that
  `NativeApp.register` provides.
