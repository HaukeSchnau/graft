// PROTOTYPE. One native binary, three JS variants. Only the variants that
// run Effect UI's Fabric host get its Metro wrapper, which installs its own
// Fast Refresh runtime in place of React's. The islands variant also runs
// the Graft prelude before every module.
import { NativeMetro } from "@effect/ui-native/node"
import ExpoMetro from "expo/metro-config"
import * as Path from "node:path"

const variant = process.env.EXPO_PUBLIC_VARIANT ?? "fabric"
const base = ExpoMetro.getDefaultConfig(import.meta.dirname)
const prelude = Path.join(import.meta.dirname, "src/islands/prelude.js")
const config = variant !== "islands" ? base : {
  ...base,
  serializer: {
    ...base.serializer,
    getPolyfills: (options: { platform: string | null }) => [...(base.serializer?.getPolyfills?.(options) ?? []), prelude]
  }
}

// The islands variant runs React too: one copy of it, and of the packages with
// native code its React side uses, must come from Metro, not the pre-bundle.
const external = variant === "islands"
  ? ["react", "react-native-gesture-handler", "react-native-reanimated", "react-native-worklets"]
  : []

export default variant === "react" ? base : NativeMetro.withEffectUi(config, { external })
