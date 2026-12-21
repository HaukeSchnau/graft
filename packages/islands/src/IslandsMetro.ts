/**
 * Metro configuration for an Effect UI app with React islands.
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

/**
 * `NativeMetro.withEffectUi`, with the island prelude run before every module
 * and React, Gesture Handler, Reanimated and Worklets added to `external`.
 */
export const withIslands = <Config extends NativeMetro.MetroConfig>(
  config: Config | Promise<Config>,
  options?: NativeMetro.Options,
): Promise<Config> =>
  NativeMetro.withEffectUi(
    Promise.resolve(config).then((resolved) => {
      const before = resolved.serializer?.getPolyfills;

      return {
        ...resolved,
        serializer: {
          ...resolved.serializer,
          getPolyfills: (polyfill: { readonly platform: string | null }) => [
            ...(before?.(polyfill) ?? []),
            prelude,
          ],
        },
      };
    }),
    { ...options, external: [...external, ...(options?.external ?? [])] },
  );

export * as IslandsMetro from "./IslandsMetro.ts";
