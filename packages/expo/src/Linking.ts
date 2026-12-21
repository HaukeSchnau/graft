import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as PubSub from "effect/PubSub";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

export class LinkFailed extends Schema.TaggedError<LinkFailed, { readonly brand: unique symbol }>()(
  "Linking.LinkFailed",
  {
    operation: Schema.Literals(["initialURL", "subscribe"]),
    cause: Schema.Defect(),
  },
) {}

export interface Interface {
  readonly urls: Stream.Stream<string, LinkFailed>;
}

export class Service extends Context.Service<Service, Interface>()("@graft/expo/Linking/Service") {}

export interface TestInterface extends Interface {
  readonly send: (url: string) => Effect.Effect<void>;
}

export class TestService extends Context.Service<TestService, TestInterface>()(
  "@graft/expo/Linking/TestService",
) {}

export const testLayer = (initialURL?: string) =>
  Layer.effectContext(
    Effect.gen(function* () {
      const events = yield* PubSub.unbounded<string>();
      const changes = Stream.fromPubSub(events);

      const service = TestService.of({
        urls:
          initialURL === undefined ? changes : Stream.concat(Stream.succeed(initialURL), changes),
        send: (url) => PubSub.publish(events, url).pipe(Effect.asVoid),
      });

      return Context.make(Service, service).pipe(Context.add(TestService, service));
    }),
  );

export * as Linking from "./Linking.ts";
