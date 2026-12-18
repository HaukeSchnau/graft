// PROTOTYPE: the Graft shim. Lets React and Effect UI's NativeHost render
// islands inside each other's trees on one Fabric surface.
//
// Fabric keeps one JS event handler and each renderer registers one, so the
// shim keeps both and routes each event by its instance handle. An island
// renders into a made-up root tag. The shim creates its nodes on the real
// surface and keeps the child set its renderer would commit:
// - A React island's set goes to the island's NativeNode, which NativeHost
//   appends as foreign children on its next commit.
// - An Effect UI island's set goes to a View that React renders. The shim
//   appends it whenever React creates or clones that View's node, and bumps a
//   prop on the View so React re-commits.
import "./tagBase"
import { NativeNode } from "@effect/ui-native/NativeHost"
import { createElement, useEffect, useState, type ReactElement } from "react"

declare const global: any
type Handler = (handle: unknown, type: string, payload: unknown) => void

const real = global.nativeFabricUIManager
const createNode = real.createNode
const createChildSet = real.createChildSet
const appendChildToSet = real.appendChildToSet
const completeRoot = real.completeRoot
const appendChild = real.appendChild
const cloneProps = real.cloneNodeWithNewProps
const cloneChildren = real.cloneNodeWithNewChildren
const cloneBoth = real.cloneNodeWithNewChildrenAndProps

let reactHandler: Handler | undefined
let effectHandler: Handler | undefined
let reactLoaded = false
export const stats = { reactEvents: 0, effectEvents: 0, islandCommits: 0, effectIslandCommits: 0 }

real.registerEventHandler((handle: unknown, type: string, payload: unknown) => {
  if (handle instanceof NativeNode) {
    stats.effectEvents++
    effectHandler?.(handle, type, payload)
  } else {
    stats.reactEvents++
    reactHandler?.(handle, type, payload)
  }
})

interface Island {
  readonly realRoot: number
  readonly node: NativeNode
}
const islands = new Map<number, Island>()
// Both renderers can still render and commit an island after it closed:
// React unmounts a concurrent root later, and NativeHost commits from timers.
// Closed islands keep their entry, so late nodes still go to the real
// surface, and their commits are dropped.
const closed = new Set<number>()
class IslandChildSet {
  readonly items: Array<unknown> = []
}

// An Effect UI island: the View React renders for it, by made-up root tag.
interface Slot {
  readonly tag: number
  realRoot: number
  children: ReadonlyArray<unknown>
  bump: () => void
}
const slots = new Map<number, Slot>()
const slotOf = new WeakMap<object, Slot>()
const marker = /^graft-effect:(\d+):/
const adopt = (slot: Slot, node: object) => {
  slotOf.set(node, slot)
  for (const child of slot.children) appendChild(node, child)
  return node
}
const rootOf = (rootTag: number) => islands.get(rootTag)?.realRoot ?? slots.get(rootTag)?.realRoot ?? rootTag

export const ui = new Proxy(real, {
  get(target, key) {
    switch (key) {
      // React's renderer registers when its module loads, which the shim
      // forces below; the next registration is NativeHost's.
      case "registerEventHandler":
        return (fn: Handler) => {
          if (!reactLoaded) reactHandler = fn
          else effectHandler = fn
        }
      case "createNode":
        return (tag: number, name: string, rootTag: number, props: any, handle: unknown) => {
          const node = createNode(tag, name, rootOf(rootTag), props, handle)
          const slot = slots.get(Number(marker.exec(props?.nativeID)?.[1]))
          if (slot === undefined) return node
          slot.realRoot = rootOf(rootTag)
          return adopt(slot, node)
        }
      case "cloneNodeWithNewChildren":
        return (node: object) => {
          const slot = slotOf.get(node)
          return slot === undefined ? cloneChildren(node) : adopt(slot, cloneChildren(node))
        }
      case "cloneNodeWithNewChildrenAndProps":
        return (node: object, props: object) => {
          const slot = slotOf.get(node)
          return slot === undefined ? cloneBoth(node, props) : adopt(slot, cloneBoth(node, props))
        }
      // React keeps the old children here, which may be the island's old ones.
      case "cloneNodeWithNewProps":
        return (node: object, props: object) => {
          const slot = slotOf.get(node)
          return slot === undefined ? cloneProps(node, props) : adopt(slot, cloneBoth(node, props))
        }
      // React calls this without a root tag (React 19.3), NativeHost with one.
      // React's sets stay in JS until completeRoot says which root they're for.
      case "createChildSet":
        return (rootTag?: number) =>
          rootTag === undefined || slots.has(rootTag) ? new IslandChildSet() : createChildSet(rootTag)
      case "appendChildToSet":
        return (set: unknown, child: unknown) =>
          set instanceof IslandChildSet ? set.items.push(child) : appendChildToSet(set, child)
      case "completeRoot":
        return (rootTag: number, set: unknown) => {
          if (!(set instanceof IslandChildSet)) return completeRoot(rootTag, set)
          if (closed.has(rootTag)) return
          const slot = slots.get(rootTag)
          if (slot !== undefined) {
            stats.effectIslandCommits++
            slot.children = set.items
            return slot.bump()
          }
          const island = islands.get(rootTag)
          if (island === undefined) {
            const real = createChildSet(rootTag)
            for (const child of set.items) appendChildToSet(real, child)
            return completeRoot(rootTag, real)
          }
          stats.islandCommits++
          deliver(island.node, set.items)
        }
      default:
        return target[key]
    }
  }
})

// Fabric's C++ finds its binding through this global on every event and DOM
// call, and needs the host object itself (UIManagerBinding.cpp:59), not a
// Proxy. So the global holds the proxy only while React's renderer loads and
// caches it (FabricUIManager.js:146). NativeApp reads __graftUIManager
// (patch-effect-ui.sh).
global.nativeFabricUIManager = ui
export const ReactFabric = require("react-native/Libraries/Renderer/shims/ReactFabric").default ??
  require("react-native/Libraries/Renderer/shims/ReactFabric")
reactLoaded = true
global.nativeFabricUIManager = real
global.__graftUIManager = ui

// What NativeHost's internal markDirty does: mark the node and its ancestors
// for the next commit, and their children lists as changed.
const deliver = (node: NativeNode, nodes: Array<unknown>) => {
  ;(node as any).foreign = nodes
  node.kidsChanged = true
  for (let n: NativeNode | undefined = node; n !== undefined && !n.dirty; ) {
    n.dirty = true
    n = n.parent
    if (n !== undefined) n.kidsChanged = true
  }
  node.host.commit()
}

// Surfaces use tags 1, 11, 21...; islands take their own range.
let lastIsland = 900_001

export const openIsland = (node: NativeNode, realRoot: number, element: ReactElement): {
  readonly render: (element: ReactElement) => void
  readonly close: () => void
} => {
  const tag = (lastIsland += 10)
  islands.set(tag, { realRoot, node })
  ReactFabric.render(element, tag, null, true)
  return {
    render: (next) => ReactFabric.render(next, tag, null, true),
    close: () => {
      ReactFabric.unmountComponentAtNode(tag)
      closed.add(tag)
      deliver(node, [])
    }
  }
}

/**
 * A View whose children Effect UI renders. `start` mounts an Effect UI root
 * on the made-up root tag it gets, and returns how to unmount it.
 */
export const EffectIsland = (props: {
  readonly start: (rootTag: number) => () => void
  readonly style?: unknown
}) => {
  const [slot] = useState<Slot>(() => ({ tag: (lastIsland += 10), realRoot: 0, children: [], bump: () => {} }))
  const [version, setVersion] = useState(0)
  // React creates the View's node before effects run.
  slots.set(slot.tag, slot)
  useEffect(() => {
    slots.set(slot.tag, slot)
    closed.delete(slot.tag)
    slot.bump = () => setVersion((v) => v + 1)
    const stop = props.start(slot.tag)
    return () => {
      stop()
      closed.add(slot.tag)
    }
  }, [])
  const View = require("react-native/Libraries/Components/View/View").default
  return createElement(View, { nativeID: `graft-effect:${slot.tag}:${version}`, collapsable: false, style: props.style })
}
