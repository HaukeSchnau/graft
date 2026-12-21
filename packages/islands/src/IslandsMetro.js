/**
 * Metro configuration for an Effect UI app with React islands. It's plain
 * JavaScript because Node loads Metro configs and won't strip types from
 * files under node_modules.
 *
 * ```ts
 * // metro.config.ts
 * import { IslandsMetro } from "@graft/islands/IslandsMetro";
 * import ExpoMetro from "expo/metro-config";
 *
 * export default IslandsMetro.withIslands(ExpoMetro.getDefaultConfig(import.meta.dirname));
 * ```
 */
import { NativeMetro } from "@effect/ui-native/node";
import * as Path from "node:path";

// The packages an island's React side needs one copy of, from Metro rather
// than the pre-bundle.
const external = [
  "react",
  "react-native-gesture-handler",
  "react-native-reanimated",
  "react-native-worklets",
];

const prelude = Path.join(import.meta.dirname, "prelude.js");

export const withIslands = (config, options) =>
  NativeMetro.withEffectUi(
    Promise.resolve(config).then((resolved) => {
      const before = resolved.serializer?.getPolyfills;

      return {
        ...resolved,
        serializer: {
          ...resolved.serializer,
          getPolyfills: (polyfill) => [...(before?.(polyfill) ?? []), prelude],
        },
      };
    }),
    { ...options, external: [...external, ...(options?.external ?? [])] },
  );

// oxlint-disable-next-line schnau/module-shape -- this is the module's own self-export; the rule only recognizes .ts files
export * as IslandsMetro from "./IslandsMetro.js";
