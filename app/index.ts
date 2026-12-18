// PROTOTYPE entry for development. EXPO_PUBLIC_VARIANT is inlined at bundle
// time, and Metro runs a module only when it is first required, so one variant
// runs per bundle. Release builds point `main` at a variant's main directly.
const variant = process.env.EXPO_PUBLIC_VARIANT ?? "fabric"
if (variant === "fabric") require("./src/fabric/main")
else if (variant === "react") require("./src/react/main")
else require("./src/islands/main")
