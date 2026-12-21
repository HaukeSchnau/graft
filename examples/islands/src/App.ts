// An Effect UI screen on the Fabric host with one React island.
import { Pressable } from "@effect/ui-native/kit";
import * as Native from "@effect/ui-native/Native";
import { ReactIsland } from "@graft/islands";
import * as Schema from "effect/Schema";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";
import { createElement } from "react";
import { ReactCounter } from "./ReactCounter.tsx";

const Counter = ReactIsland.make("Counter", {}, (_, tell: (count: number) => void) =>
  createElement(ReactCounter, { tell }),
);

const Msg = UiSchema.TaggedEnum({
  ClickedAdd: {},
  ClickedBlock: {},
  HeardReact: { count: Schema.Finite },
});

// Blocks the JS thread, to show what keeps running without it.
const blockJs = (ms: number) => {
  const end = Date.now() + ms;

  while (Date.now() < end) {}
};

const button = {
  backgroundColor: "#111827",
  paddingHorizontal: 16,
  paddingVertical: 12,
  borderRadius: 8,
} as const;

export const Screen = Native.component({
  name: "App",
  model: Schema.Struct({ count: Schema.Finite, heard: Schema.String }),
  message: Msg,
}).make({
  init: () => ({ count: 0, heard: "nothing yet" }),
  update: {
    ClickedAdd: ($) => $.evolve({ count: (c) => c + 1 }),
    ClickedBlock: ($) => {
      blockJs(2000);

      return $.model;
    },
    HeardReact: ($, { count }) => $.evolve({ heard: `React count ${count}` }),
  },
  view: (h, model) =>
    h.view
      .style({ flex: 1, paddingTop: 64, paddingHorizontal: 24, gap: 16, backgroundColor: "white" })
      .children(
        h.text.style({ fontSize: 24, fontWeight: "bold" }).children("Effect UI root"),
        h.text.prop("testID", "effect-count").children(`Effect count ${model.count}`),
        h.text.prop("testID", "heard").children(`Heard from React: ${model.heard}`),
        h.view.style({ flexDirection: "row", gap: 12 }).children(
          Pressable(h, { onPress: Msg.ClickedAdd() })
            .prop("testID", "effect-add")
            .style(button)
            .children(h.text.style({ color: "white" }).children("Effect +1")),
          Pressable(h, { onPress: Msg.ClickedBlock() })
            .prop("testID", "block")
            .style(button)
            .children(h.text.style({ color: "white" }).children("Block JS 2s")),
        ),
        h.view
          .prop("collapsable", false)
          .onMount(Counter().pipe(Mount.map((count) => Msg.HeardReact({ count })))),
      ),
});

export * as App from "./App.ts";
