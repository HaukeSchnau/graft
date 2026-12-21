import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { SecureStore } from "./SecureStore.ts";

it.effect("the fake distinguishes an empty value from an absent or removed entry", () =>
  Effect.gen(function* () {
    const store = yield* SecureStore.Service;
    expect(yield* store.get("key")).toBeNull();
    yield* store.set({ key: "key", value: "" });
    expect(yield* store.get("key")).toBe("");
    yield* store.set({ key: "key", value: "replacement" });
    expect(yield* store.get("key")).toBe("replacement");
    yield* store.remove("key");
    expect(yield* store.get("key")).toBeNull();
  }).pipe(Effect.provide(SecureStore.testLayer)),
);
