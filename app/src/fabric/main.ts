// PROTOTYPE: mounts the bake-off app on Effect UI's Fabric host, without React.
import "../shared/marks"
import * as NativeApp from "@effect/ui-native/NativeApp"
import * as NativeRouter from "@effect/ui-native/NativeRouter"
import * as Layer from "effect/Layer"
import * as RouterStack from "effect/ui/RouterStack"
import { App, AppRoute } from "./App"

NativeApp.register(
  NativeApp.mount(App, RouterStack.props(AppRoute)).pipe(
    Layer.provide(NativeRouter.layer({ routes: AppRoute, prefixes: ["graftlab://"] }))
  )
)
