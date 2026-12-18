// PROTOTYPE spike check, the other direction: an Effect UI island inside a
// React tree, with React's real Fabric renderer and Effect UI's real
// NativeHost on one fake Fabric surface.
import "../src/islands/tagBase"
import * as Native from "@effect/ui-native/Native"
import * as NativeApp from "@effect/ui-native/NativeApp"
import * as NativeHost from "@effect/ui-native/NativeHost"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Exit from "effect/Exit"
import * as Schema from "effect/Schema"
import * as Scope from "effect/Scope"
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
const layout = { layout: { x: 0, y: 0, width: 10, height: 10 } }

it("renders an Effect UI island inside a React tree on one surface", async () => {
  const graft = await import("../src/islands/graft")
  const require = createRequire(import.meta.url)
  const View = require("react-native/Libraries/Components/View/View").default
  const Text = require("react-native/Libraries/Text/Text").default

  // Effect UI content: counts the layout events it receives.
  const Msg = UiSchema.TaggedEnum({ Laid: {} })
  const App = Native.component({
    name: "App",
    model: Schema.Struct({ laid: Schema.Number }),
    message: Msg
  }).make({
    init: () => ({ laid: 0 }),
    update: { Laid: ($) => $.evolve({ laid: (n) => n + 1 }) },
    view: (h, model) => h.view.on("layout", () => Msg.Laid()).children(h.text.children(`Effect ${model.laid}`))
  })
  let effectOpen = false
  const start = (rootTag: number) => {
    const made = NativeHost.make({ ui: graft.ui, rootTag, device: FakeFabric.device() })
    const scope = Scope.makeUnsafe()
    effectOpen = true
    Effect.runFork(
      Renderer.mount(App, {}, made.root).pipe(
        Effect.provideContext(
          Context.make(Renderer.Renderer, { host: made.host }).pipe(
            Context.add(Native.Host, made.operations),
            Context.add(NativeApp.Surface, { appKey: "island", rootTag, props: {}, onProps: () => () => {} })
          )
        ),
        Scope.provide(scope)
      )
    )
    return () => {
      Effect.runSync(Scope.close(scope, Exit.void))
      effectOpen = false
    }
  }

  // React root: counts its own layout events, and can drop the island.
  let hide: (() => void) | undefined
  function Root() {
    const [laid, setLaid] = useState(0)
    const [show, setShow] = useState(true)
    hide = () => setShow(false)
    return createElement(
      View,
      { testID: "react-root", onLayout: () => setLaid((n) => n + 1) },
      createElement(Text, null, `React ${laid}`),
      show ? createElement(graft.EffectIsland, { start }) : null
    )
  }
  graft.ReactFabric.render(createElement(Root), 1, null, true)

  const printed = () => FakeFabric.print(fabric.committed())
  const find = (test: (n: FakeFabric.ShadowNode) => boolean) => FakeFabric.find(fabric.committed(), test)
  const effectView = () => find((n) => n.handle instanceof NativeHost.NativeNode && n.viewName === "RCTView")!

  // 1. Effect UI's nodes sit inside the View React renders for the island.
  expect(await until(() => printed().includes("Effect 0"))).toBe(true)
  expect(printed()).toContain("React 0")
  console.log("committed:", printed())

  // 2. Tags stay disjoint: Effect UI's from the base, React's below it.
  const tags: Array<number> = []
  const walk = (nodes: ReadonlyArray<FakeFabric.ShadowNode>) => nodes.forEach((n) => (tags.push(n.tag), walk(n.children)))
  walk(fabric.committed())
  expect(new Set(tags).size).toBe(tags.length)
  expect(find((n) => n.props.testID === "react-root")!.tag).toBeLessThan(1 << 28)
  expect(effectView().tag).toBeGreaterThanOrEqual(1 << 28)

  // 3. An event on an Effect UI node reaches Effect UI, and its commit
  //    reaches the screen through React's next commit.
  fabric.emit(effectView(), "topLayout", layout)
  expect(await until(() => printed().includes("Effect 1"))).toBe(true)

  // 4. An event on a React node reaches React, and React's commit keeps the
  //    island's nodes.
  fabric.emit(find((n) => n.props.testID === "react-root")!, "topLayout", layout)
  expect(await until(() => printed().includes("React 1"))).toBe(true)
  expect(printed()).toContain("Effect 1")

  // 5. 1,000 Effect UI commits ride along without a Fabric error.
  const before = { ...graft.stats }
  for (let i = 0; i < 1000; i++) {
    fabric.emit(effectView(), "topLayout", layout)
    await tick()
  }
  expect(await until(() => printed().includes("Effect 1001"))).toBe(true)
  console.log(
    "effect island commits:",
    graft.stats.effectIslandCommits - before.effectIslandCommits,
    "fabric completeRoot calls:",
    JSON.stringify(fabric.calls.completeRoot),
    "stats:",
    JSON.stringify(graft.stats)
  )

  // 6. When React drops the island, Effect UI's nodes leave the tree, its
  //    scope closes, and React's nodes stay.
  hide!()
  expect(await until(() => !printed().includes("Effect"))).toBe(true)
  expect(effectOpen).toBe(false)
  expect(printed()).toContain("React 1")
  console.log("after drop:", printed())
})
