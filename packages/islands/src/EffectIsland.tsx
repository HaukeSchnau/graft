import * as NativeApp from "@effect/ui-native/NativeApp";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { useEffect, useState } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { makeSlot, markerOf, openEffectIsland } from "#/internal/shim.ts";

export interface EffectIslandProps {
  /** What `NativeApp.register` takes, such as `NativeApp.mount(Component, props)`. */
  readonly app: Layer.Layer<never, never, NativeApp.Surface>;
  readonly style?: StyleProp<ViewStyle>;
}

/**
 * A View whose children an Effect UI app renders, for as long as the View is
 * mounted. It runs the `app` it mounted with and ignores later ones.
 */
export const EffectIsland = ({ app, style }: EffectIslandProps) => {
  const [slot] = useState(makeSlot);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const island = openEffectIsland(slot, () => setVersion((v) => v + 1));

    const surface = Layer.succeed(NativeApp.Surface, {
      appKey: "graft-effect-island",
      rootTag: island.rootTag,
      props: {},
      onProps: () => () => {},
    });

    const fiber = Effect.runFork(app.pipe(Layer.provide(surface), Layer.launch));

    return () => {
      island.close();
      // NativeHost's last commit, for the app's unmount, is done once the
      // fiber is.
      fiber.addObserver(island.free);
      fiber.interruptUnsafe();
    };
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- a new app Layer each render must not restart the island
  }, [slot]);

  return <View nativeID={markerOf(slot, version)} collapsable={false} style={style} />;
};
