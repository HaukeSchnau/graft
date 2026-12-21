import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

export const devTools = __DEV__
  ? Layer.unwrap(
      Effect.promise(async () => {
        const DevToolsHeadless = await import("@effect/ui-devtools/DevToolsHeadless");

        return DevToolsHeadless.layer({ host: "native" });
      }),
    )
  : Layer.empty;
