// Lets React and Effect UI's NativeHost render islands inside each other's
// trees on one Fabric surface. Each island renders into a made-up root tag, a
// negative number native never sees; the shim creates its nodes on the real
// surface and hands the child set its renderer commits to the other renderer.

// oxlint-disable-next-line typescript/triple-slash-reference -- an ambient module has no exports to import, and an app that installs this package type-checks this file without the package tsconfig
/// <reference path="./reactFabric.d.ts" />
import { NativeNode } from "@effect/ui-native/NativeHost";
import type { UIManager } from "@effect/ui-native/NativeHost";
import * as Predicate from "effect/Predicate";
import type { ReactElement } from "react";
import ReactFabricModule from "react-native/Libraries/Renderer/shims/ReactFabric";

declare module "@effect/ui-native/NativeHost" {
  interface NativeNode {
    /** Shadow nodes another renderer made, which the patched NativeHost appends after this node's children. */
    foreign?: ReadonlyArray<unknown> | undefined;
  }
}

type Handler = Parameters<UIManager["registerEventHandler"]>[0];

/** The UI manager, with the view-transition method React's renderer also calls. */
interface FabricUIManager extends UIManager {
  readonly createViewTransitionInstance?: (name: string, tag: number) => void;
}

/** What `prelude.js` leaves on the global. */
interface Prelude {
  readonly real: FabricUIManager;
  readonly ui: FabricUIManager;
  readonly overrides: Partial<FabricUIManager>;
  readonly handlers: Array<Handler>;
  route: Handler | undefined;
  readonly lowestEffectTag: number;
  highestReactTag: number;
  readonly nextEffectTag: () => number;
  readonly tagsExhausted: () => Error;
}

declare global {
  var __graft: Prelude | undefined;
  var nativeFabricUIManager: UIManager | undefined;
}

const prelude = globalThis.__graft;

if (prelude === undefined) {
  // oxlint-disable-next-line schnau/no-throwing-errors -- nothing can render without the prelude, so the app stops at load
  throw new Error(
    "@graft/islands: its prelude didn't run. Wrap the app's Metro config in IslandsMetro.withIslands.",
  );
}

export const ReactFabric = ReactFabricModule.default ?? ReactFabricModule;

const real = prelude.real;
const createNode = real.createNode.bind(real);
const createChildSet = real.createChildSet.bind(real);
const appendChildToSet = real.appendChildToSet.bind(real);
const completeRoot = real.completeRoot.bind(real);
const appendChild = real.appendChild.bind(real);
const cloneProps = real.cloneNodeWithNewProps.bind(real);
const cloneChildren = real.cloneNodeWithNewChildren.bind(real);
const cloneBoth = real.cloneNodeWithNewChildrenAndProps.bind(real);

// Fabric keeps one JS event handler. React registers its own first, while its
// module loads, and NativeHost when its first surface mounts.
prelude.route = (handle, type, payload) => {
  const handler = prelude.handlers[handle instanceof NativeNode ? 1 : 0];

  handler?.(handle, type, payload);
};

/** An Effect UI island's View, which React renders, and what goes in it. */
export interface Slot {
  /** The nativeID React creates the View with. */
  readonly marker: string;
  /** The root tag of the View's surface, known once React creates the View. */
  realRoot: number | undefined;
  children: ReadonlyArray<unknown>;
  bump: () => void;
}

/**
 * A made-up root tag's island. A closed one still sends late nodes to its
 * surface and drops late commits, until its renderer can't send any more.
 */
type Island =
  | { readonly kind: "react"; readonly realRoot: number; readonly node: NativeNode }
  | { readonly kind: "effect"; readonly realRoot: number; readonly slot: Slot }
  | { readonly kind: "closed"; readonly realRoot: number };

const islands = new Map<number, Island>();

/** Slots whose View React hasn't created yet, by marker. */
const unborn = new Map<string, Slot>();
const slotOf = new WeakMap<WeakKey, Slot>();

let lastTag = 0;
const nextIslandTag = () => (lastTag -= 1);
let lastSlot = 0;

/** The number of islands the shim holds, open or waiting for late commits. */
export const size = () => islands.size + unborn.size;

const surfaceOf = (rootTag: number): number => {
  const island = islands.get(rootTag);

  return island === undefined ? rootTag : surfaceOf(island.realRoot);
};

class IslandChildSet {
  readonly items: Array<unknown> = [];
}

// An Effect UI island's nodes go in its View whenever React creates or clones
// the View's node.
const adopt = (slot: Slot, node: WeakKey) => {
  slotOf.set(node, slot);

  for (const child of slot.children) appendChild(node, child);

  return node;
};

// A React island's nodes go to its NativeNode as foreign children, and this
// does what NativeHost's internal markDirty does so its next commit has them.
const deliver = (node: NativeNode, nodes: ReadonlyArray<unknown>) => {
  node.foreign = nodes;
  node.kidsChanged = true;

  for (let n: NativeNode | undefined = node; n !== undefined && !n.dirty;) {
    n.dirty = true;
    n = n.parent;

    if (n !== undefined) n.kidsChanged = true;
  }

  node.host.commit();
};

// React takes its tags for views and for view transitions from one counter.
const claimReactTag = (tag: number) => {
  if (tag >= prelude.lowestEffectTag) {
    // oxlint-disable-next-line schnau/no-throwing-errors -- React's renderer calls this and has no failure value to take
    throw prelude.tagsExhausted();
  }

  prelude.highestReactTag = tag;
};

const overrides: Partial<FabricUIManager> = {
  createViewTransitionInstance: (name, tag) => {
    claimReactTag(tag);
    real.createViewTransitionInstance?.(name, tag);
  },
  createNode: (tag, viewName, rootTag, props, handle) => {
    if (!(handle instanceof NativeNode)) claimReactTag(tag);

    const surface = surfaceOf(rootTag);
    const node = createNode(tag, viewName, surface, props, handle);

    const slot =
      // React passes null props to a view with no native attributes.
      Predicate.isObject(props) && "nativeID" in props && Predicate.isString(props.nativeID)
        ? unborn.get(props.nativeID)
        : undefined;

    if (slot === undefined || !Predicate.isObject(node)) return node;

    unborn.delete(slot.marker);
    slot.realRoot = surface;

    return adopt(slot, node);
  },
  cloneNodeWithNewChildren: (node) => {
    const slot = Predicate.isObject(node) ? slotOf.get(node) : undefined;
    const clone = cloneChildren(node);

    return slot === undefined || !Predicate.isObject(clone) ? clone : adopt(slot, clone);
  },
  cloneNodeWithNewChildrenAndProps: (node, props) => {
    const slot = Predicate.isObject(node) ? slotOf.get(node) : undefined;
    const clone = cloneBoth(node, props);

    return slot === undefined || !Predicate.isObject(clone) ? clone : adopt(slot, clone);
  },
  // React keeps the old children here, which may be the island's old ones.
  cloneNodeWithNewProps: (node, props) => {
    const slot = Predicate.isObject(node) ? slotOf.get(node) : undefined;
    const clone = slot === undefined ? cloneProps(node, props) : cloneBoth(node, props);

    return slot === undefined || !Predicate.isObject(clone) ? clone : adopt(slot, clone);
  },
  // React calls this without a root tag (React 19.3), NativeHost with one.
  // React's sets stay in JS until completeRoot says which root they're for.
  createChildSet: (rootTag?: number) =>
    rootTag === undefined || islands.has(rootTag) ? new IslandChildSet() : createChildSet(rootTag),
  appendChildToSet: (set, child) => {
    if (set instanceof IslandChildSet) set.items.push(child);
    else appendChildToSet(set, child);
  },
  completeRoot: (rootTag, set) => {
    if (!(set instanceof IslandChildSet)) return completeRoot(rootTag, set);

    const island = islands.get(rootTag);

    if (island === undefined) {
      // React's own surface, with Effect UI islands inside it.
      const native = createChildSet(rootTag);

      for (const child of set.items) appendChildToSet(native, child);

      return completeRoot(rootTag, native);
    }

    switch (island.kind) {
      case "closed":
        return;
      case "effect":
        island.slot.children = set.items;

        return island.slot.bump();
      case "react":
        return deliver(island.node, set.items);
    }
  },
};

Object.assign(prelude.overrides, overrides);

// Fabric's C++ finds its binding through this global on every event and DOM
// call, and needs the host object itself (UIManagerBinding.cpp), not a proxy.
// The patched NativeApp takes the proxy from the prelude.
globalThis.nativeFabricUIManager = real;

/** Renders React elements into `node`, a NativeNode on the surface `surface`. */
export const openReactIsland = (options: {
  readonly node: NativeNode;
  readonly surface: number;
  readonly element: ReactElement;
}) => {
  const { node, surface } = options;
  const tag = nextIslandTag();

  islands.set(tag, { kind: "react", realRoot: surface, node });
  ReactFabric.render(options.element, tag, null, true);

  return {
    render: (element: ReactElement) => ReactFabric.render(element, tag, null, true),
    close: () => {
      islands.set(tag, { kind: "closed", realRoot: surface });
      deliver(node, []);
      // React unmounts a concurrent root at its next commit, which still
      // calls createNode and completeRoot for the made-up tag. This render's
      // callback runs after that commit, and React renders the root no more.
      ReactFabric.unmountComponentAtNode(tag);
      ReactFabric.render(null, tag, () => islands.delete(tag), true);
    },
  };
};

/** Makes the slot for one EffectIsland, which React renders a View for. */
export const makeSlot = (): Slot => ({
  marker: `graft-effect-island:${(lastSlot += 1)}`,
  realRoot: undefined,
  children: [],
  bump: () => {},
});

/** The View's nativeID. Call it on every render; React creates the View in the first one. */
export const markerOf = (slot: Slot, version: number) => {
  if (slot.realRoot === undefined) unborn.set(slot.marker, slot);

  return version === 0 ? slot.marker : `${slot.marker}:${version}`;
};

/**
 * Starts an Effect UI session in `slot`'s View, under a new made-up root tag
 * so that a session StrictMode or new props replace can't commit into the
 * next. `close` drops the session's commits, and `free` forgets its tag once
 * nothing can commit into it any more.
 */
export const openEffectIsland = (slot: Slot, bump: () => void) => {
  const realRoot = slot.realRoot;

  if (realRoot === undefined) {
    // oxlint-disable-next-line schnau/no-throwing-errors -- React creates the View before it runs effects, so this is a shim bug
    throw new Error("@graft/islands: an EffectIsland started before its View existed");
  }

  const tag = nextIslandTag();

  slot.bump = bump;
  islands.set(tag, { kind: "effect", realRoot, slot });

  return {
    rootTag: tag,
    close: () => {
      islands.set(tag, { kind: "closed", realRoot });
      slot.children = [];
      slot.bump = () => {};
    },
    free: () => {
      islands.delete(tag);
    },
  };
};
