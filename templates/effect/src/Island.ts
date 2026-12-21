// An Effect UI screen that hosts React content: a Reanimated card that follows
// the finger on the UI thread.
import * as Native from "@effect/ui-native/Native";
import { ReactIsland } from "@graft/islands";
import * as Schema from "effect/Schema";
import { createElement } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { DragCard } from "#/DragCard.tsx";
import { Style } from "#/Style.ts";

const Card = ReactIsland.make<never>("DragCard", {}, () =>
  createElement(
    GestureHandlerRootView,
    { style: { paddingVertical: 12 } },
    createElement(DragCard),
  ),
);

export const Screen = Native.component({
  name: "Island",
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.view
      .style(Style.page)
      .children(
        h.text.style(Style.title).children("React island"),
        h.text.children("Gesture Handler and Reanimated render this card inside Effect UI."),
        h.view.prop("collapsable", false).onMount(Card()),
      ),
});

export * as Island from "./Island.ts";
