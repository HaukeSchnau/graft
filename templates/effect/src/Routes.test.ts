import { expect, it } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Stream from "effect/Stream";
import * as Router from "effect/ui/Router";
import * as RouterStack from "effect/ui/RouterStack";
import { Routes } from "./Routes.ts";

const layer = RouterStack.layer({ routes: Routes.AppRoute });

it.effect("sign-in uncovers the existing Home beneath Counter and Island", () =>
  Effect.gen(function* () {
    const router = yield* Router.Router;
    yield* router.navigate("/row/17");
    yield* router.navigate("/island");
    yield* Routes.deepLinks({
      initialURL: Effect.succeedNone,
      urls: Stream.make("graft://sign-in"),
    }).pipe(Stream.runDrain);
    expect(router.location()).toMatchObject({ url: "/", index: 0 });
  }).pipe(Effect.provide(layer)),
);

it.effect("a slow launch URL stays below a newer foreground link", () =>
  Effect.gen(function* () {
    const router = yield* Router.Router;
    const sent = yield* Deferred.make<void>();
    yield* Routes.deepLinks({
      initialURL: Deferred.await(sent).pipe(Effect.as(Option.some("graft://row/17"))),
      urls: Stream.make("graft://row/29").pipe(
        Stream.concat(Deferred.succeed(sent, undefined).pipe(Stream.fromEffectDrain)),
      ),
    }).pipe(Stream.runDrain);
    expect(router.location().url).toBe("/row/29");
    yield* router.back;
    expect(router.location().url).toBe("/row/17");
    yield* router.back;
    expect(router.location().url).toBe("/");
  }).pipe(Effect.provide(layer)),
);
