import * as NativeApp from "@effect/ui-native/NativeApp";
import * as NativeRouter from "@effect/ui-native/NativeRouter";
import * as Layer from "effect/Layer";
import * as RouterStack from "effect/ui/RouterStack";
import { App } from "#/App.ts";
import { devTools } from "#/dev-tools.ts";
import { Routes } from "#/Routes.ts";

NativeApp.register(
  NativeApp.mount(App.Root, RouterStack.props(Routes.AppRoute)).pipe(
    Layer.provide(NativeRouter.layer({ routes: Routes.AppRoute })),
    Layer.provide(devTools),
  ),
);
