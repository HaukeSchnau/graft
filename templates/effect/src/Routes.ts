import type { Linking } from "@effect/ui-native/kit";
import * as NativeRouter from "@effect/ui-native/NativeRouter";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Route from "effect/ui/Route";
import * as Router from "effect/ui/Router";

export const CounterParams = Schema.Struct({ id: Schema.Int.check(Schema.isGreaterThan(0)) });

// A path whose params don't decode, such as `/row/abc`, matches no route, and
// the app ignores a deep link to it.
export const AppRoute = Route.union({
  Home: Route.make("/"),
  Counter: Route.make("/row/:id", { params: CounterParams.fields }),
  Island: Route.make("/island"),
});

const routed = (url: string) =>
  Option.filter(NativeRouter.pathOf(["graft://"], url), (path) =>
    Option.isSome(AppRoute.resolve(path)),
  );

// NativeRouter's prefixes would start a cold link without Home underneath.
export const deepLinks = ({ urls, initialURL }: Pick<typeof Linking, "urls" | "initialURL">) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const router = yield* Router.Router;
      // Listen during the native lookup, then push the launch link first.
      const pending = yield* Stream.toQueue(urls, { capacity: "unbounded" });
      const launch = yield* initialURL.pipe(Effect.orElseSucceed(() => Option.none<string>()));

      return Stream.fromQueue(pending).pipe(
        Stream.prepend(Option.toArray(launch)),
        Stream.mapEffect((url) => {
          // SignIn opens the form on the already mounted Home.
          if (url === "graft://sign-in") {
            return Effect.replicateEffect(router.back, router.location().index, { discard: true });
          }

          return Option.match(routed(url), {
            onNone: () => Effect.void,
            onSome: (path) => router.navigate(path),
          });
        }),
        Stream.drain,
      );
    }),
  );

export * as Routes from "./Routes.ts";
