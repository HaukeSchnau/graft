import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

export const devTools =
  // oxlint-disable-next-line node/no-process-env -- the release pre-bundle replaces NODE_ENV with "production" and drops this branch with the DevTools client; Metro defines `__DEV__` only after it
  process.env.NODE_ENV === "production"
    ? Layer.empty
    : Layer.unwrap(
        Effect.promise(async () => {
          const DevToolsHeadless = await import("@effect/ui-devtools/DevToolsHeadless");

          return DevToolsHeadless.layer({ host: "native" });
        }),
      );
