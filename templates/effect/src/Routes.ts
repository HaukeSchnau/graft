import * as Schema from "effect/Schema";
import * as Route from "effect/ui/Route";

export const CounterParams = Schema.Struct({ id: Schema.Int.check(Schema.isGreaterThan(0)) });

// A path whose params don't decode, such as `/row/abc`, matches no route, and
// the app ignores a deep link to it.
export const AppRoute = Route.union({
  Home: Route.make("/"),
  Counter: Route.make("/row/:id", { params: CounterParams.fields }),
  Island: Route.make("/island"),
});

export * as Routes from "./Routes.ts";
