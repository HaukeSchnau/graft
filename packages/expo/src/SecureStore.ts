import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";

export class StorageFailed extends Schema.TaggedError<
  StorageFailed,
  { readonly brand: unique symbol }
>()("SecureStore.StorageFailed", {
  operation: Schema.Literals(["get", "set", "remove"]),
  cause: Schema.Defect(),
}) {}

export interface Interface {
  readonly get: (key: string) => Effect.Effect<string | null, StorageFailed>;
  readonly set: (entry: {
    readonly key: string;
    readonly value: string;
  }) => Effect.Effect<void, StorageFailed>;
  readonly remove: (key: string) => Effect.Effect<void, StorageFailed>;
}

export class Service extends Context.Service<Service, Interface>()(
  "@graft/expo/SecureStore/Service",
) {}

export const testLayer = Layer.sync(Service, () => {
  const values = new Map<string, string>();

  return Service.of({
    get: (key) => Effect.sync(() => values.get(key) ?? null),
    set: ({ key, value }) =>
      Effect.sync(() => {
        values.set(key, value);
      }),
    remove: (key) =>
      Effect.sync(() => {
        values.delete(key);
      }),
  });
});

export * as SecureStore from "./SecureStore.ts";
