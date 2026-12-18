// PROTOTYPE spike check: React's real Fabric renderer and Effect UI's real
// NativeHost share one fake Fabric surface through the Graft shim.
import "../src/islands/tagBase"
import * as Native from "@effect/ui-native/Native"
import * as NativeApp from "@effect/ui-native/NativeApp"
import * as NativeHost from "@effect/ui-native/NativeHost"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Exit from "effect/Exit"
import * as Schema from "effect/Schema"
import * as Scope from "effect/Scope"
import * as Mount from "effect/ui/Mount"
import * as Renderer from "effect/ui/Renderer"
import * as UiSchema from "effect/ui/UiSchema"
import { createRequire } from "node:module"
import { createElement, useState } from "react"
import { expect, it } from "vitest"
import * as FakeFabric from "./FakeFabric"

const fabric = FakeFabric.make()
;(globalThis as any).nativeFabricUIManager = fabric.ui
// What Metro runs before every module in the app.
createRequire(import.meta.url)("../src/islands/prelude.js")

const tick = () => new Promise((r) => setTimeout(r, 0))
const until = async (test: () => boolean) => {
  for (let i = 0; i < 500 && !test(); i++) await tick()
  return test()
}
const tagsOf = (nodes: ReadonlyArray<FakeFabric.ShadowNode>, out: Array<{ tag: number; name: string }> = []) => {
  for (const n of nodes) {
    out.push({ tag: n.tag, name: n.viewName })
    tagsOf(n.children, out)
  }
  return out
}

it("renders a React island inside an Effect UI tree on one surface", async () => {
  const graft = await import("../src/islands/graft")
  const { ReactIsland, register } = await import("../src/islands/ReactIsland")
  // Through Node's loader, as the shim loads React's renderer.
  const require = createRequire(import.meta.url)
  const View = require("react-native/Libraries/Components/View/View").default
  const Text = require("react-native/Libraries/Text/Text").default

  // React content: counts layout events it receives, and tells Effect UI.
  let bump: (() => void) | undefined
  function Island(props: { readonly emit: (event: unknown) => void }) {
    const [layouts, setLayouts] = useState(0)
    bump = () => setLayouts((n) => n + 1)
    return createElement(
      View,
      {
        testID: "island-root",
        onLayout: () => {
          setLayouts((n) => n + 1)
          props.emit(layouts + 1)
        }
      },
      createElement(Text, null, `React ${layouts}`)
    )
  }
  register("island", (emit) => createElement(Island, { emit }))

  const Msg = UiSchema.TaggedEnum({ Laid: {}, Heard: { n: Schema.Number } })
  const App = Native.component({
    name: "App",
    model: Schema.Struct({ laid: Schema.Number, heard: Schema.Number }),
    message: Msg
  }).make({
    init: () => ({ laid: 0, heard: 0 }),
    update: {
      Laid: ($) => $.evolve({ laid: (n) => n + 1 }),
      Heard: ($, { n }) => $.evolve({ heard: n })
    },
    view: (h, model) =>
      h.view.children(
        h.view.on("layout", () => Msg.Laid()).children(h.text.children(`Effect laid ${model.laid} heard ${model.heard}`)),
        // The island lives until Effect UI has seen two layouts.
        model.laid < 2
          ? h.view.prop("collapsable", false).onMount(
            ReactIsland({ id: "island" }).pipe(Mount.map((n) => Msg.Heard({ n: n as number })))
          )
          : h.text.children("island gone")
      )
  })

  const made = NativeHost.make({
    ui: graft.ui,
    rootTag: 1,
    device: FakeFabric.device()
  })
  const scope = Scope.makeUnsafe()
  await Effect.runPromise(
    Renderer.mount(App, {}, made.root).pipe(
      Effect.provideContext(
        Context.make(Renderer.Renderer, { host: made.host }).pipe(
          Context.add(Native.Host, made.operations),
          Context.add(NativeApp.Surface, { appKey: "main", rootTag: 1, props: {}, onProps: () => () => {} })
        )
      ),
      Scope.provide(scope)
    )
  )
  const printed = () => FakeFabric.print(fabric.committed())
  const find = (test: (n: FakeFabric.ShadowNode) => boolean) => FakeFabric.find(fabric.committed(), test)

  // 1. Both renderers' nodes are in the one committed tree.
  expect(await until(() => printed().includes("React 0"))).toBe(true)
  expect(printed()).toContain("Effect laid 0 heard 0")
  console.log("committed:", printed())

  // 2. Tags stay disjoint: Effect UI's from the base, React's below it.
  const tags = tagsOf(fabric.committed())
  expect(new Set(tags.map((t) => t.tag)).size).toBe(tags.length)
  const reactRoot = find((n) => n.props.testID === "island-root")!
  expect(reactRoot.tag).toBeLessThan(1 << 28)
  const effectText = find(FakeFabric.byText("Effect laid 0 heard 0"))!
  expect(effectText.tag).toBeGreaterThanOrEqual(1 << 28)

  // 3. An event on a React node reaches React, which re-renders the island,
  //    and its emit reaches Effect UI as a Message.
  fabric.emit(reactRoot, "topLayout", { layout: { x: 0, y: 0, width: 10, height: 10 } })
  expect(await until(() => printed().includes("React 1") && printed().includes("heard 1"))).toBe(true)

  // 4. An event on an Effect UI node reaches Effect UI.
  const effectView = find((n) => n.children.some((c) => c.viewName === "RCTText" || c.viewName === "RCTParagraph"))!
  fabric.emit(effectView, "topLayout", { layout: { x: 0, y: 0, width: 10, height: 10 } })
  expect(await until(() => printed().includes("Effect laid 1"))).toBe(true)

  // 5. 1,000 React commits ride along without a Fabric error.
  const before = graft.stats.islandCommits
  for (let i = 0; i < 1000; i++) {
    bump!()
    await tick()
  }
  expect(await until(() => printed().includes("React 1001"))).toBe(true)
  console.log("island commits:", graft.stats.islandCommits - before, "events:", JSON.stringify(graft.stats))

  // 6. When Effect UI's view drops the island, React's nodes leave the tree
  //    and Effect UI's stay.
  fabric.emit(effectView, "topLayout", { layout: { x: 0, y: 0, width: 10, height: 10 } })
  expect(await until(() => printed().includes("island gone"))).toBe(true)
  expect(printed()).not.toContain("React")
  expect(printed()).toContain("Effect laid 2 heard 1")
  console.log("after drop:", printed())
  await Effect.runPromise(Scope.close(scope, Exit.void))
})
