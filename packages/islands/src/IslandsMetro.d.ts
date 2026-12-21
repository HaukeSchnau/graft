import type { NativeMetro } from "@effect/ui-native/node";

/**
 * `NativeMetro.withEffectUi`, with the island prelude run before every module
 * and React, Gesture Handler, Reanimated and Worklets added to `external`.
 */
export declare const withIslands: <Config extends NativeMetro.MetroConfig>(
  config: Config | Promise<Config>,
  options?: NativeMetro.Options,
) => Promise<Config>;

// oxlint-disable-next-line schnau/module-shape -- this is the module's own self-export; the rule only recognizes .ts files
export * as IslandsMetro from "./IslandsMetro.js";
