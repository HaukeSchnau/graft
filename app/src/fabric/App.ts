// PROTOTYPE: the bake-off app on @effect/ui-native (Fabric host, no React).
import { Link, Pan, Pressable, Stack, StackSwipe, StackTransition, VirtualList } from "@effect/ui-native/kit"
import * as Native from "@effect/ui-native/Native"
import * as Schema from "effect/Schema"
import * as Command from "effect/ui/Command"
import * as Route from "effect/ui/Route"
import * as Router from "effect/ui/Router"
import * as RouterStack from "effect/ui/RouterStack"
import * as UiSchema from "effect/ui/UiSchema"
import { blockJs, frameMeter, mark, rows } from "../shared/marks"

export const AppRoute = Route.union({
  Home: Route.make("/"),
  List: Route.make("/list"),
  Detail: Route.make("/row/:id", { params: { id: Schema.String } })
})

const button = { backgroundColor: "#111827", paddingHorizontal: 16, paddingVertical: 12, borderRadius: 8 } as const
const label = { color: "white", fontSize: 16, textAlign: "center" } as const
const meter = frameMeter()
let firstView = true

const HomeMsg = UiSchema.TaggedEnum({
  ClickedAdd: {},
  ChangedName: { value: Schema.String },
  Dragged: { dx: Schema.Number },
  Dropped: {},
  ClickedBlock: {}
})

const press = (h: Native.H<typeof HomeMsg.Type>, msg: typeof HomeMsg.Type, text: string, testID: string) =>
  Pressable(h, { onPress: msg, props: { pressedStyle: { backgroundColor: "#374151" } } })
    .prop("testID", testID)
    .style(button)
    .children(h.text.style(label).children(text))

export const Home = Native.component({
  name: "Home",
  model: Schema.Struct({ count: Schema.Number, name: Schema.String, dragged: Schema.Number, dropped: Schema.Number }),
  message: HomeMsg
}).make({
  init: () => ({ count: 0, name: "", dragged: 0, dropped: 0 }),
  update: {
    ClickedAdd: ($) => $.evolve({ count: (c) => c + 1 }),
    ChangedName: ($, { value }) => $.evolve({ name: value }),
    Dragged: ($, { dx }) => $.evolve({ dragged: $.model.dropped + dx }),
    Dropped: ($) => $.evolve({ dropped: $.model.dragged }),
    ClickedBlock: ($) => {
      blockJs(2000)
      return $.model
    }
  },
  view: (h, model) => {
    if (firstView) {
      firstView = false
      mark("first-view")
      setTimeout(() => mark("first-commit"), 0)
    }
    return h.view.style({ flex: 1, paddingTop: 64, paddingHorizontal: 24, gap: 16, backgroundColor: "white" }).children(
      h.text.style({ fontSize: 28, fontWeight: "bold" }).children("Fabric host"),
      h.text.style({ fontSize: 48, fontWeight: "bold" }).prop("testID", "count").children(String(model.count)),
      h.view.style({ flexDirection: "row", gap: 12, flexWrap: "wrap" }).children(
        press(h, HomeMsg.ClickedAdd(), "+1", "add"),
        press(h, HomeMsg.ClickedBlock(), "Block JS 2s", "block"),
        Link(h, { href: AppRoute.List.href() }).prop("testID", "open-list").style(button).children(
          h.text.style(label).children("1,000 rows")
        )
      ),
      h.input
        .value(model.name)
        .placeholder("Your name")
        .prop("testID", "name")
        .style({ borderWidth: 1, borderColor: "#9ca3af", borderRadius: 8, padding: 10, fontSize: 16 })
        .on("input", ({ value }) => HomeMsg.ChangedName({ value })),
      h.text.style({ fontSize: 16 }).children(`Hello, ${model.name || "stranger"}`),
      Pan(h, { onMove: ({ dx }) => HomeMsg.Dragged({ dx }), onEnd: HomeMsg.Dropped(), props: { axis: "x" } })
        .prop("testID", "drag")
        .style({ left: model.dragged, alignSelf: "flex-start", width: 120, height: 80, borderRadius: 12, backgroundColor: "#6366f1", justifyContent: "center" })
        .children(h.text.style({ color: "white", textAlign: "center" }).children("Drag me"))
    )
  }
})

const keys = rows.map((r) => r.id)

const ListMsg = UiSchema.TaggedEnum({ Scrolled: { scrolling: Schema.Boolean } })

export const List = Native.component({
  name: "List",
  model: Schema.Boolean,
  message: ListMsg
}).make({
  init: () => false,
  update: {
    Scrolled: ($, { scrolling }) => {
      if (scrolling && !$.model) meter.start()
      if (!scrolling && $.model) meter.stop()
      return scrolling
    }
  },
  view: (h) =>
    h.view.style({ flex: 1, paddingTop: 48, backgroundColor: "white" }).children(
      VirtualList(h, {
        props: { keys, itemSize: 64 },
        onEmit: { Scrolled: ({ scrolling }) => ListMsg.Scrolled({ scrolling }) },
        view: (list) =>
          list.list(h.scroll.prop("testID", "list").style({ flex: 1 })).children(
            list.items.map((index) => {
              const row = rows[index]!
              return list.item({
                element: Link(h, { href: AppRoute.Detail.href({ params: { id: row.id } }) })
                  .key(row.id)
                  .style({ paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 1, borderColor: "#e5e7eb" }),
                index
              }).children(
                h.text.style({ fontSize: 17, color: "#111827" }).children(row.title),
                h.text.style({ fontSize: 13, color: "#6b7280" }).children(row.subtitle)
              )
            })
          )
      })
    )
})

const DetailMsg = UiSchema.TaggedEnum({ PressedBack: {} })

export const Detail = Native.component({
  name: "Detail",
  props: Schema.Struct({ id: Schema.String }),
  model: Schema.Null,
  message: DetailMsg
}).make({
  init: () => null,
  update: { PressedBack: ($) => $.run(Router.Back.make().pipe(Command.asNoop)) },
  view: (h) =>
    h.view.style({ flex: 1, paddingTop: 64, paddingHorizontal: 24, gap: 16, backgroundColor: "white" }).children(
      h.text.style({ fontSize: 28, fontWeight: "bold" }).prop("testID", "detail-title").children(`Row ${h.props.id}`),
      Pressable(h, { onPress: DetailMsg.PressedBack() }).style({ ...button, alignSelf: "flex-start" }).children(
        h.text.style(label).children("Back")
      )
    )
})

const AppMsg = UiSchema.TaggedEnum({ Navigated: { navigation: RouterStack.Navigation(AppRoute) } })

export const App = Native.component({
  name: "App",
  props: Schema.Struct({ stack: RouterStack.Stack(AppRoute) }),
  model: RouterStack.Stack(AppRoute),
  message: AppMsg
}).make({
  init: ($) => $.props.stack,
  update: { Navigated: ($, { navigation }) => $.set(RouterStack.follow(AppRoute, $.model, navigation)) },
  subscriptions: ({ model }) => [
    RouterStack.subscription(AppRoute, model, (navigation) => AppMsg.Navigated({ navigation }))
  ],
  view: (h, stack) =>
    Stack(h, {
      entries: stack,
      screen: (s, { route }): Native.NoTextInput<never, Router.Services> =>
        AppRoute.match(route, {
          Home: () => Home(s, { key: "home" }),
          List: () => List(s, { key: "list" }),
          Detail: ({ params }) => Detail(s, { key: `row-${params.id}`, props: { id: params.id } })
        }),
      transition: StackTransition.slide({ swipeBack: StackSwipe.swipeBack() })
    })
})
