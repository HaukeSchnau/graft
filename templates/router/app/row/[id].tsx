import { effectRoute } from "@graft/router";
import * as Schema from "effect/Schema";
import * as UiSchema from "effect/ui/UiSchema";
import { React } from "effect-ui-react";
import { Button, Text, View } from "react-native";
import { devTools } from "#/dev-tools.ts";

const Params = Schema.Struct({
  id: Schema.NumberFromString.check(Schema.isInt(), Schema.isGreaterThan(0)),
});

const Message = UiSchema.TaggedEnum({ Increment: {} });

const Counter = React.component({
  name: "Counter",
  props: Params,
  model: Schema.Finite,
  message: Message,
}).make({
  init: ({ props }) => props.id,
  update: { Increment: ({ model }) => model + 1 },
  view: (h, count) =>
    h
      .el(View)
      .props({ style: { padding: 24, gap: 16 } })
      .children(
        h.el(Text).children(`Started at ${h.props.id}`),
        h
          .el(Text)
          .props({ style: { fontSize: 56, fontWeight: "600" } })
          .children(String(count)),
        h.el(Button).props({ title: "Add one", onPress: h.event(Message.Increment()) }),
      ),
});

export default effectRoute(Counter, {
  params: Params,
  layer: devTools,
  invalidParams: <Text style={{ padding: 24 }}>Open a counter with a positive whole number.</Text>,
});
