import { Pressable } from "@effect/ui-native/kit";
import * as Native from "@effect/ui-native/Native";
import * as Schema from "effect/Schema";
import * as UiSchema from "effect/ui/UiSchema";
import { Routes } from "#/Routes.ts";
import { Style } from "#/Style.ts";

const Message = UiSchema.TaggedEnum({ Increment: {} });

export const Screen = Native.component({
  name: "Counter",
  props: Routes.CounterParams,
  model: Schema.Finite,
  message: Message,
}).make({
  init: ({ props }) => props.id,
  update: { Increment: ({ model }) => model + 1 },
  view: (h, count) =>
    h.view
      .style(Style.page)
      .children(
        h.text.style(Style.title).children("Counter"),
        h.text.children(`Started at ${h.props.id}`),
        h.text
          .prop("testID", "count")
          .style({ fontSize: 56, fontWeight: "600" })
          .children(String(count)),
        Pressable(h, { onPress: Message.Increment() })
          .prop("testID", "add")
          .style(Style.button)
          .children(h.text.style(Style.buttonLabel).children("Add one")),
      ),
});

export * as Counter from "./Counter.ts";
