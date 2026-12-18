// PROTOTYPE: an Effect UI mount that runs a React root inside its element.
// The React side gets an `emit` callback; what it emits arrives in the
// owning component as results of the mount, mapped to Messages by the view.
import * as NativeApp from "@effect/ui-native/NativeApp"
import type { NativeNode } from "@effect/ui-native/NativeHost"
import * as Effect from "effect/Effect"
import * as Queue from "effect/Queue"
import * as Schema from "effect/Schema"
import * as Stream from "effect/Stream"
import * as Mount from "effect/ui/Mount"
import type { ReactElement } from "react"
import { openIsland } from "./graft"

const registry = new Map<string, (emit: (event: unknown) => void) => ReactElement>()

export const register = (id: string, render: (emit: (event: unknown) => void) => ReactElement) => {
  registry.set(id, render)
}

export const ReactIsland = Mount.makeStream(
  "ReactIsland",
  { args: { id: Schema.String } },
  (node: NativeNode, { id }) =>
    Stream.callback<unknown, never, NativeApp.Surface>(Effect.fnUntraced(function*(queue) {
      const surface = yield* NativeApp.Surface
      const render = registry.get(id)!
      yield* Effect.acquireRelease(
        Effect.sync(() => openIsland(node, surface.rootTag, render((event) => Queue.offerUnsafe(queue, event)))),
        (island) => Effect.sync(() => island.close())
      )
    }))
)
