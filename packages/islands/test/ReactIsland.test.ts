// React's real Fabric renderer inside Effect UI's real NativeHost, on one fake
// Fabric surface, through the island shim.
import * as Native from "@effect/ui-native/Native";
import * as NativeApp from "@effect/ui-native/NativeApp";
import { NativeNode } from "@effect/ui-native/NativeHost";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Schema from "effect/Schema";
import * as Scope from "effect/Scope";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";
import { createElement, useState } from "react";
import { Text, View } from "react-native";
import assert from "node:assert";
import { expect, it } from "vite-plus/test";
import { size } from "#/internal/shim.ts";
import { ReactIsland } from "#/ReactIsland.ts";
import { FakeFabric } from "./FakeFabric.ts";
import { fabric } from "./setup.ts";

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

const until = async (done: () => boolean) => {
  for (let i = 0; i < 500 && !done(); i++) await tick();

  return done();
};

const tagsOf = (nodes: ReadonlyArray<FakeFabric.ShadowNode>, out: Array<number> = []) => {
  for (const n of nodes) {
    out.push(n.tag);
    tagsOf(n.children, out);
  }

  return out;
};

const layout = { layout: { x: 0, y: 0, width: 10, height: 10 } };

it("renders a React island inside an Effect UI tree, and frees it once React's unmount commit is in", async () => {
  // React content: counts the layout events it receives, shows its label,
  // and tells Effect UI each count.
  let bump: (() => void) | undefined;

  const Counter = (props: { readonly label: string; readonly emit: (n: number) => void }) => {
    const [layouts, setLayouts] = useState(0);
    bump = () => setLayouts((n) => n + 1);

    return createElement(
      View,
      {
        testID: "island-root",
        onLayout: () => {
          setLayouts((n) => n + 1);
          props.emit(layouts + 1);
        },
      },
      createElement(Text, null, `${props.label} ${layouts}`),
      // A view with no native attributes, which React creates with null props.
      createElement(View),
    );
  };

  const Island = ReactIsland.make(
    "Counter",
    { args: { label: Schema.String } },
    ({ label }, emit: (n: number) => void) => createElement(Counter, { label, emit }),
  );

  const Msg = UiSchema.TaggedEnum({ Laid: {}, Heard: { n: Schema.Finite } });

  const App = Native.component({
    name: "App",
    model: Schema.Struct({ laid: Schema.Finite, heard: Schema.Finite }),
    message: Msg,
  }).make({
    init: () => ({ laid: 0, heard: 0 }),
    update: {
      Laid: ($) => $.evolve({ laid: (n) => n + 1 }),
      Heard: ($, { n }) => $.evolve({ heard: n }),
    },
    view: (h, model) =>
      h.view.children(
        h.view
          .on("layout", () => Msg.Laid())
          .children(h.text.children(`Effect laid ${model.laid} heard ${model.heard}`)),
        // The island lives until Effect UI has seen three layouts, and its
        // label follows the count.
        model.laid < 3
          ? h.view
              .prop("collapsable", false)
              .onMount(
                Island({ label: model.laid === 0 ? "React" : "Relabelled" }).pipe(
                  Mount.map((n) => Msg.Heard({ n })),
                ),
              )
          : h.text.children("island gone"),
      ),
  });

  const scope = Scope.makeUnsafe();
  await Effect.runPromise(
    NativeApp.mountEffect(App, {}).pipe(
      Effect.provideContext(
        Context.make(NativeApp.Surface, {
          appKey: "main",
          rootTag: 1,
          props: {},
          onProps: () => () => {},
        }),
      ),
      Scope.provide(scope),
    ),
  );
  const printed = () => FakeFabric.print(fabric.committed());

  const find = (test: (n: FakeFabric.ShadowNode) => boolean) => {
    const found = FakeFabric.find(fabric.committed(), test);

    assert(found, "no committed node matches");

    return found;
  };

  // 1. Both renderers' nodes are in the one committed tree.
  expect(await until(() => printed().includes("React 0"))).toBe(true);
  expect(printed()).toContain("Effect laid 0 heard 0");

  // 2. Tags stay disjoint and below 0x01000000, which Android reads as
  //    resource IDs: React's count up, Effect UI's count down.
  const tags = tagsOf(fabric.committed());
  expect(new Set(tags).size).toBe(tags.length);
  expect(Math.max(...tags)).toBeLessThan(0x01000000);
  const reactRoot = find((n) => n.props.testID === "island-root");
  const effectText = find(FakeFabric.byText("Effect laid 0 heard 0"));
  expect(reactRoot.tag).toBeLessThan(effectText.tag);

  // 3. An event on a React node reaches React, which re-renders the island,
  //    and its emit reaches Effect UI as a Message.
  fabric.emit(reactRoot, "topLayout", layout);
  expect(await until(() => printed().includes("React 1") && printed().includes("heard 1"))).toBe(
    true,
  );

  // 4. An event on an Effect UI node reaches Effect UI, and new args
  //    re-render the island.
  const effectView = find(
    (n) =>
      n.handle instanceof NativeNode &&
      n.children.some((c) => c.handle instanceof NativeNode && c.viewName !== "RCTView"),
  );

  fabric.emit(effectView, "topLayout", layout);
  expect(
    await until(() => printed().includes("Effect laid 1") && printed().includes("Relabelled 1")),
  ).toBe(true);

  // 5. 1,000 React commits ride along without a Fabric error.
  for (let i = 0; i < 1000; i++) {
    bump?.();
    await tick();
  }

  expect(await until(() => printed().includes("Relabelled 1001"))).toBe(true);

  // 6. When Effect UI's view drops the island, React's nodes leave the tree,
  //    Effect UI's stay, and the shim lets the island go once React's late
  //    unmount commit is in. A pending React update makes that commit render.
  bump?.();
  fabric.emit(effectView, "topLayout", layout);
  fabric.emit(effectView, "topLayout", layout);
  expect(await until(() => printed().includes("island gone"))).toBe(true);
  expect(printed()).not.toContain("Relabelled");
  expect(printed()).toContain("Effect laid 3 heard 1");
  expect(await until(() => size() === 0)).toBe(true);
  expect(fabric.strays).toEqual([]);
  await Effect.runPromise(Scope.close(scope, Exit.void));
});

it("counts the tags React gives view transitions against Effect UI's", () => {
  const graft = globalThis.__graft;
  const createViewTransition = graft?.overrides.createViewTransitionInstance;
  expect(createViewTransition).toBeDefined();

  createViewTransition?.("card", (graft?.lowestEffectTag ?? 0) - 2);
  expect(() => graft?.nextEffectTag()).toThrow(/view tags below 0x01000000/);
});
