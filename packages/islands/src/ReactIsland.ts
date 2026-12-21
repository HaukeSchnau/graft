// A Mount that runs a React root inside its element on the Fabric host. New
// args re-render the root, and what the root passes to `emit` the mount sends
// to the owning component, which maps it to a Message with `Mount.map`.
import * as NativeApp from "@effect/ui-native/NativeApp";
import type { NativeNode } from "@effect/ui-native/NativeHost";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Stream from "effect/Stream";
import type * as Command from "effect/ui/Command";
import * as Mount from "effect/ui/Mount";
import type { ReactElement } from "react";
import { openReactIsland } from "#/internal/shim.ts";

type Options<In extends Command.ArgsInput, Event> = Parameters<
  typeof Mount.makeStream<string, In, Event, NativeNode, NativeApp.Surface>
>[1];

/**
 * ```ts
 * const Counter = ReactIsland.make("Counter", {}, (_, emit: (count: number) => void) =>
 *   createElement(ReactCounter, { onCount: emit }),
 * );
 * h.view.onMount(Counter().pipe(Mount.map((count) => Msg.Counted({ count }))));
 * ```
 */
export const make = <Event = unknown, const In extends Command.ArgsInput = {}>(
  name: string,
  options: Options<In, Event>,
  render: (args: Command.ArgsOf<In>, emit: (event: Event) => void) => ReactElement,
): Mount.Factory<Command.ArgsOf<In>, Event, NativeNode, NativeApp.Surface> =>
  Mount.makeStream(`ReactIsland/${name}`, options, (node: NativeNode, args, changes) =>
    Stream.callback<Event, never, NativeApp.Surface>(
      Effect.fnUntraced(function* (queue) {
        const surface = yield* NativeApp.Surface;

        const emit = (event: Event) => {
          Queue.offerUnsafe(queue, event);
        };

        const island = yield* Effect.acquireRelease(
          Effect.sync(() =>
            openReactIsland({ node, surface: surface.rootTag, element: render(args, emit) }),
          ),
          (island) => Effect.sync(island.close),
        );

        yield* changes.pipe(
          Stream.runForEach((next) => Effect.sync(() => island.render(render(next, emit)))),
          Effect.forkScoped,
        );
      }),
    ),
  );

export * as ReactIsland from "./ReactIsland.ts";
