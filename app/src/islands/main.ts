// PROTOTYPE: Effect UI owns the surface; React renders an island inside it.
// The shim must load before anything that touches Fabric.
import "./graft"
import * as NativeApp from "@effect/ui-native/NativeApp"
import { mark } from "../shared/marks"
import { App } from "./App"

mark("islands-main")
NativeApp.register(NativeApp.mount(App, {}))
