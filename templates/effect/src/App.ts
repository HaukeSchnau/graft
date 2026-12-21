import { Linking, Stack, StackSwipe, StackTransition } from "@effect/ui-native/kit";
import * as Native from "@effect/ui-native/Native";
import type * as NativeApp from "@effect/ui-native/NativeApp";
import * as NativeRouter from "@effect/ui-native/NativeRouter";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Router from "effect/ui/Router";
import * as RouterStack from "effect/ui/RouterStack";
import * as Subscription from "effect/ui/Subscription";
import * as UiSchema from "effect/ui/UiSchema";
import { Counter } from "#/Counter.ts";
import { Home } from "#/Home.ts";
import { Island } from "#/Island.ts";
import { Routes } from "#/Routes.ts";

const Message = UiSchema.TaggedEnum({
  Navigated: { navigation: RouterStack.Navigation(Routes.AppRoute) },
});

const routed = (url: string) =>
  Option.filter(NativeRouter.pathOf(["graft://"], url), (path) =>
    Option.isSome(Routes.AppRoute.resolve(path)),
  );

// NativeRouter's `prefixes` would start the app at its launch link with no
// screen beneath, so Back would close the app. Pushing every link from the
// mounted root, the launch link too, keeps Home under it.
const deepLinks = Subscription.make(
  "deep-links",
  Stream.merge(
    Linking.urls,
    Stream.fromEffect(
      Linking.initialURL.pipe(Effect.orElseSucceed(() => Option.none<string>())),
    ).pipe(Stream.flatMap(Option.match({ onNone: () => Stream.empty, onSome: Stream.succeed }))),
  ).pipe(
    Stream.mapEffect((url) =>
      Option.match(routed(url), {
        onNone: () => Effect.void,
        onSome: (path) => Effect.flatMap(Router.Router, (router) => router.navigate(path)),
      }),
    ),
    Stream.drain,
  ),
);

export const Root = Native.component({
  name: "App",
  props: Schema.Struct({ stack: RouterStack.Stack(Routes.AppRoute) }),
  model: RouterStack.Stack(Routes.AppRoute),
  message: Message,
}).make({
  init: ($) => $.props.stack,
  update: {
    Navigated: ($, { navigation }) =>
      $.set(RouterStack.follow(Routes.AppRoute, $.model, navigation)),
  },
  subscriptions: ({ model }) => [
    RouterStack.subscription(Routes.AppRoute, model, (navigation) =>
      Message.Navigated({ navigation }),
    ),
    deepLinks,
  ],
  view: (h, stack) =>
    Stack(h, {
      entries: stack,
      screen: (s, { id, route }): Native.NoTextInput<never, Router.Services | NativeApp.Surface> =>
        Routes.AppRoute.match(route, {
          Home: () => Home.Screen(s, { key: "home" }),
          Counter: ({ params }) => Counter.Screen(s, { key: `counter-${id}`, props: params }),
          Island: () => Island.Screen(s, { key: `island-${id}` }),
        }),
      transition: StackTransition.slide({ swipeBack: StackSwipe.swipeBack() }),
    }),
});

export * as App from "./App.ts";
