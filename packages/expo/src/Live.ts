import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Queue from "effect/Queue";
import * as Stream from "effect/Stream";
import * as ExpoHaptics from "expo-haptics";
import * as ExpoLinking from "expo-linking";
import * as ExpoSecureStore from "expo-secure-store";
import { Haptics } from "./Haptics.ts";
import { Linking } from "./Linking.ts";
import { SecureStore } from "./SecureStore.ts";

const storeOperation = <A>(
  operation: SecureStore.StorageFailed["operation"],
  run: () => Promise<A>,
) =>
  Effect.tryPromise({
    try: run,
    catch: (cause) => SecureStore.StorageFailed.make({ operation, cause }),
  });

export const secureStoreLayer = Layer.succeed(SecureStore.Service, {
  get: (key) => storeOperation("get", () => ExpoSecureStore.getItemAsync(key)),
  set: ({ key, value }) => storeOperation("set", () => ExpoSecureStore.setItemAsync(key, value)),
  remove: (key) => storeOperation("remove", () => ExpoSecureStore.deleteItemAsync(key)),
});

export const hapticsLayer = Layer.succeed(Haptics.Service, {
  notify: (type) =>
    Effect.tryPromise({
      try: () => ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType[type]),
      catch: (cause) => Haptics.NotificationFailed.make({ cause }),
    }),
});

export const linkingLayer = Layer.succeed(Linking.Service, {
  urls: Stream.callback<string, Linking.LinkFailed>(
    Effect.fnUntraced(function* (queue) {
      // Listen before awaiting the launch URL so a foreground link can't fall in the gap.
      yield* Effect.acquireRelease(
        Effect.try({
          try: () =>
            ExpoLinking.addEventListener("url", ({ url }) => {
              Queue.offerUnsafe(queue, url);
            }),
          catch: (cause) => Linking.LinkFailed.make({ operation: "subscribe", cause }),
        }),
        (subscription) => Effect.sync(() => subscription.remove()),
      );

      const initial = yield* Effect.tryPromise({
        try: () => ExpoLinking.getInitialURL(),
        catch: (cause) => Linking.LinkFailed.make({ operation: "initialURL", cause }),
      });

      if (initial !== null) yield* Queue.offer(queue, initial);
    }),
  ),
});

export const layer = Layer.mergeAll(secureStoreLayer, hapticsLayer, linkingLayer);

export * as Live from "./Live.ts";
