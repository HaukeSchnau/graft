// The other direction: an Effect UI island inside a React tree, with React's
// real Fabric renderer and Effect UI's real NativeHost on one fake Fabric
// surface.
import * as Native from "@effect/ui-native/Native";
import * as NativeApp from "@effect/ui-native/NativeApp";
import { NativeNode } from "@effect/ui-native/NativeHost";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as UiSchema from "effect/ui/UiSchema";
import { useState } from "react";
import { Text, View } from "react-native";
import assert from "node:assert";
import { expect, it } from "vite-plus/test";
import { EffectIsland } from "#/EffectIsland.tsx";
import { ReactFabric, size } from "#/internal/shim.ts";
import { FakeFabric } from "./FakeFabric.ts";
import { fabric } from "./setup.ts";

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

const until = async (done: () => boolean) => {
  for (let i = 0; i < 500 && !done(); i++) await tick();

  return done();
};

const layout = { layout: { x: 0, y: 0, width: 10, height: 10 } };

it("renders an Effect UI island inside a React tree, and frees it once Effect UI's last commit is in", async () => {
  // Effect UI content: counts the layout events it receives.
  const Msg = UiSchema.TaggedEnum({ Laid: {} });

  const Counter = Native.component({
    name: "Counter",
    model: Schema.Struct({ laid: Schema.Finite }),
    message: Msg,
  }).make({
    init: () => ({ laid: 0 }),
    update: { Laid: ($) => $.evolve({ laid: (n) => n + 1 }) },
    view: (h, model) =>
      h.view.on("layout", () => Msg.Laid()).children(h.text.children(`Effect ${model.laid}`)),
  });

  let open = false;

  // A new Layer on each render, as an app writes it inline.
  const appOf = () =>
    Layer.merge(
      NativeApp.mount(Counter, {}),
      Layer.effectDiscard(
        Effect.acquireRelease(
          Effect.sync(() => (open = true)),
          () => Effect.sync(() => (open = false)),
        ),
      ),
    );

  // React root: counts its own layout events, and can drop the island.
  let hide: (() => void) | undefined;

  const Root = () => {
    const [laid, setLaid] = useState(0);
    const [show, setShow] = useState(true);
    hide = () => setShow(false);

    return (
      <View testID="react-root" onLayout={() => setLaid((n) => n + 1)}>
        <Text>React {laid}</Text>
        {show ? <EffectIsland app={appOf()} /> : null}
      </View>
    );
  };

  ReactFabric.render(<Root />, 1, null, true);

  const printed = () => FakeFabric.print(fabric.committed());

  const find = (test: (n: FakeFabric.ShadowNode) => boolean) => {
    const found = FakeFabric.find(fabric.committed(), test);

    assert(found, "no committed node matches");

    return found;
  };

  const effectView = () => find((n) => n.handle instanceof NativeNode && n.viewName === "RCTView");
  const reactRoot = () => find((n) => n.props.testID === "react-root");

  // 1. Effect UI's nodes sit inside the View React renders for the island.
  expect(await until(() => printed().includes("Effect 0"))).toBe(true);
  expect(printed()).toContain("React 0");

  // 2. Tags stay disjoint and below 0x01000000: React's count up, Effect UI's
  //    count down.
  const tags: Array<number> = [];

  const walk = (nodes: ReadonlyArray<FakeFabric.ShadowNode>) =>
    nodes.forEach((n) => (tags.push(n.tag), walk(n.children)));

  walk(fabric.committed());
  expect(new Set(tags).size).toBe(tags.length);
  expect(Math.max(...tags)).toBeLessThan(0x01000000);
  expect(reactRoot().tag).toBeLessThan(effectView().tag);

  // 3. An event on an Effect UI node reaches Effect UI, and its commit
  //    reaches the screen through React's next commit.
  fabric.emit(effectView(), "topLayout", layout);
  expect(await until(() => printed().includes("Effect 1"))).toBe(true);

  // 4. An event on a React node reaches React, and React's commit keeps the
  //    island's nodes.
  fabric.emit(reactRoot(), "topLayout", layout);
  expect(await until(() => printed().includes("React 1"))).toBe(true);
  // React's clone keeps the island's nodes once, not its old ones beside them.
  expect(printed().match(/Effect \d+/g)).toEqual(["Effect 1"]);

  // 5. 1,000 Effect UI commits ride along without a Fabric error.
  for (let i = 0; i < 1000; i++) {
    fabric.emit(effectView(), "topLayout", layout);
    await tick();
  }

  expect(await until(() => printed().includes("Effect 1001"))).toBe(true);
  expect(printed().match(/Effect \d+/g)).toEqual(["Effect 1001"]);

  // 6. When React drops the island, Effect UI's nodes leave the tree, its
  //    scope closes, React's nodes stay, and the shim lets the island go.
  //    Effect UI renders once more as it goes.
  fabric.emit(effectView(), "topLayout", layout);
  hide?.();
  expect(await until(() => !printed().includes("Effect"))).toBe(true);
  expect(await until(() => !open && size() === 0)).toBe(true);
  expect(printed()).toContain("React 1");
  expect(fabric.strays).toEqual([]);
});
