import { Link } from "@effect/ui-native/kit";
import * as Native from "@effect/ui-native/Native";
import { Live } from "@graft/expo/Live";
import { SignIn } from "@graft/expo/SignIn";
import * as Effect from "effect/Effect";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";
import * as Component from "effect/ui/Component";
import { Routes } from "#/Routes.ts";
import { Style } from "#/Style.ts";

// A local demo: replace this with your own authentication service before you
// accept real credentials.
const Account = SignIn.make(() => Effect.succeed(Redacted.make("demo-session"))).pipe(
  Component.provide(Live.layer),
);

const link = { fontSize: 17, color: "#1755ab", paddingVertical: 8 } as const;

export const Screen = Native.component({
  name: "Home",
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.view.style(Style.page).children(
      h.text.style(Style.title).children("Graft"),
      Link(h, { href: Routes.AppRoute.Counter.href({ params: { id: 42 } }) })
        .prop("testID", "open-counter")
        .children(h.text.style(link).children("Open counter")),
      Link(h, { href: Routes.AppRoute.Island.href() })
        .prop("testID", "open-island")
        .children(h.text.style(link).children("Open React island")),
      Account(h, { key: "account" }),
    ),
});

export * as Home from "./Home.ts";
