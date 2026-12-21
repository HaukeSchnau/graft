import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import type * as Component from "effect/ui/Component";
import { type React, ReactHost } from "effect-ui-react";
import { useLocalSearchParams } from "expo-router";
import { createElement, Suspense, useState, type ReactNode } from "react";

interface RouteOptions<Props> {
  readonly params: Schema.Decoder<NoInfer<ReactHost.EmbeddedProps<Props>>>;
  readonly invalidParams?: ReactNode;
}

export function effectRoute<Props extends object, Model, Msg, Events, R, E>(
  screen: Component.Members<string, Props, Model, Msg, Events, R, React.Elements, unknown>,
  options: RouteOptions<Props> & {
    readonly layer: Layer.Layer<Exclude<R, React.Host>, E>;
  },
): () => ReactNode;
export function effectRoute<Props extends object, Model, Msg, Events>(
  screen: Component.Members<string, Props, Model, Msg, Events, React.Host, React.Elements, unknown>,
  options: RouteOptions<Props>,
): () => ReactNode;
export function effectRoute<Props extends object, Model, Msg, Events, E>(
  screen: Component.Members<string, Props, Model, Msg, Events, React.Host, React.Elements, unknown>,
  options: RouteOptions<Props> & { readonly layer?: Layer.Layer<never, E> },
) {
  const decode = Schema.decodeUnknownOption(options.params);

  return function EffectRoute() {
    const params = decode(useLocalSearchParams());

    // Each stack entry needs its own Suspense retry cache, even for identical URLs.
    const [Screen] = useState(() =>
      ReactHost.toReactComponent(screen, options.layer ?? Layer.empty),
    );

    if (Option.isNone(params)) return options.invalidParams ?? null;

    return createElement(Suspense, null, createElement(Screen, params.value));
  };
}
