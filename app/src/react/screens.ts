// PROTOTYPE: the bake-off app on effect-ui-react (React host). Same screens as
// src/fabric/App.ts; navigation is expo-router's native stack.
import { FlashList } from "@shopify/flash-list"
import * as Effect from "effect/Effect"
import * as Schema from "effect/Schema"
import * as Command from "effect/ui/Command"
import * as Component from "effect/ui/Component"
import * as UiSchema from "effect/ui/UiSchema"
import { React } from "effect-ui-react"
import { router } from "expo-router"
import { Pressable, Text, TextInput, View } from "react-native"
import { blockJs, frameMeter, mark, rows } from "../shared/marks"
import { DragCard } from "./DragCard"

const button = { backgroundColor: "#111827", paddingHorizontal: 16, paddingVertical: 12, borderRadius: 8 } as const
const label = { color: "white", fontSize: 16, textAlign: "center" } as const
const meter = frameMeter()
let firstView = true

// expo-router's imperative API as an Effect UI Command.
const Navigate = Command.make("Navigate", { args: { href: Schema.String } }, ({ href }) =>
  Effect.sync(() => {
    router.push(href as never)
    return Component.noop
  }))

const HomeMsg = UiSchema.TaggedEnum({
  ClickedAdd: {},
  ChangedName: { value: Schema.String },
  ClickedBlock: {},
  ClickedList: {}
})

const button$ = (h: React.H<typeof HomeMsg.Type>, msg: typeof HomeMsg.Type, text: string, testID: string) =>
  h.el(Pressable).props({ testID, style: button, onPress: h.event(msg) }).children(
    h.el(Text).props({ style: label }).children(text)
  )

export const Home = React.component({
  name: "Home",
  model: Schema.Struct({ count: Schema.Number, name: Schema.String }),
  message: HomeMsg
}).make({
  init: () => ({ count: 0, name: "" }),
  update: {
    ClickedAdd: ($) => $.evolve({ count: (c) => c + 1 }),
    ChangedName: ($, { value }) => $.evolve({ name: value }),
    ClickedBlock: ($) => {
      blockJs(2000)
      return $.model
    },
    ClickedList: ($) => $.run(Navigate.make({ href: "/list" }).pipe(Command.asNoop))
  },
  view: (h, model) => {
    if (firstView) {
      firstView = false
      mark("first-view")
      setTimeout(() => mark("first-commit"), 0)
    }
    return h.el(View).props({ style: { flex: 1, paddingTop: 24, paddingHorizontal: 24, gap: 16, backgroundColor: "white" } }).children(
      h.el(Text).props({ style: { fontSize: 28, fontWeight: "bold" } }).children("React host"),
      h.el(Text).props({ testID: "count", style: { fontSize: 48, fontWeight: "bold" } }).children(String(model.count)),
      h.el(View).props({ style: { flexDirection: "row", gap: 12, flexWrap: "wrap" } }).children(
        button$(h, HomeMsg.ClickedAdd(), "+1", "add"),
        button$(h, HomeMsg.ClickedBlock(), "Block JS 2s", "block"),
        button$(h, HomeMsg.ClickedList(), "1,000 rows", "open-list")
      ),
      h.el(TextInput).props({
        testID: "name",
        value: model.name,
        placeholder: "Your name",
        onChangeText: h.event((value: string) => HomeMsg.ChangedName({ value })),
        style: { borderWidth: 1, borderColor: "#9ca3af", borderRadius: 8, padding: 10, fontSize: 16 }
      }),
      h.el(Text).props({ style: { fontSize: 16 } }).children(`Hello, ${model.name || "stranger"}`),
      h.el(DragCard)
    )
  }
})

const ListMsg = UiSchema.TaggedEnum({ Opened: { id: Schema.String } })

export const List = React.component({
  name: "List",
  model: Schema.Null,
  message: ListMsg
}).make({
  init: () => null,
  update: { Opened: ($, { id }) => $.run(Navigate.make({ href: `/row/${id}` }).pipe(Command.asNoop)) },
  view: (h) =>
    h.el(View).props({ style: { flex: 1, backgroundColor: "white" } }).children(
      h.el(FlashList<(typeof rows)[number]>).props({
        testID: "list",
        data: rows,
        keyExtractor: (row: (typeof rows)[number]) => row.id,
        onScrollBeginDrag: () => meter.start(),
        onMomentumScrollEnd: () => meter.stop(),
        renderItem: h.render(({ item }: { item: (typeof rows)[number] }) =>
          h.el(Pressable)
            .props({
              onPress: h.event(ListMsg.Opened({ id: item.id })),
              style: { paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 1, borderColor: "#e5e7eb" }
            })
            .children(
              h.el(Text).props({ style: { fontSize: 17, color: "#111827" } }).children(item.title),
              h.el(Text).props({ style: { fontSize: 13, color: "#6b7280" } }).children(item.subtitle)
            )
        )
      })
    )
})

export const Detail = React.component({
  name: "Detail",
  props: Schema.Struct({ id: Schema.String }),
  model: Schema.Null,
  message: Schema.Never
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    h.el(View).props({ style: { flex: 1, paddingTop: 24, paddingHorizontal: 24, backgroundColor: "white" } }).children(
      h.el(Text).props({ testID: "detail-title", style: { fontSize: 28, fontWeight: "bold" } }).children(`Row ${h.props.id}`)
    )
})
