// PROTOTYPE. One native binary, three JS variants. Only the variants that
// run Effect UI's Fabric host get its Metro wrapper, which installs its own
// Fast Refresh runtime in place of React's.
import { NativeMetro } from "@effect/ui-native/node"
import ExpoMetro from "expo/metro-config"

const variant = process.env.EXPO_PUBLIC_VARIANT ?? "fabric"
const base = ExpoMetro.getDefaultConfig(import.meta.dirname)

export default variant === "react" ? base : NativeMetro.withEffectUi(base)
