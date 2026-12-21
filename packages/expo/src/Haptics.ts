import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";

export class NotificationFailed extends Schema.TaggedError<
  NotificationFailed,
  { readonly brand: unique symbol }
>()("Haptics.NotificationFailed", {
  cause: Schema.Defect(),
}) {}

export type Notification = "Success" | "Warning" | "Error";

export interface Interface {
  readonly notify: (type: Notification) => Effect.Effect<void, NotificationFailed>;
}

export class Service extends Context.Service<Service, Interface>()("@graft/expo/Haptics/Service") {}

export interface TestInterface extends Interface {
  readonly calls: Effect.Effect<ReadonlyArray<Notification>>;
}

export class TestService extends Context.Service<TestService, TestInterface>()(
  "@graft/expo/Haptics/TestService",
) {}

export const testLayer = Layer.effectContext(
  Effect.gen(function* () {
    const calls = yield* Ref.make<ReadonlyArray<Notification>>([]);

    const service = TestService.of({
      notify: (type) => Ref.update(calls, (previous) => [...previous, type]),
      calls: Ref.get(calls),
    });

    return Context.make(Service, service).pipe(Context.add(TestService, service));
  }),
);

export * as Haptics from "./Haptics.ts";
