// Runs before each test file's imports: stand-ins for the native modules
// React's side of React Native reads at startup, and a fake Fabric with the
// island prelude on it, as Metro runs the prelude before every module.
import * as Predicate from "effect/Predicate";
import { createRequire } from "node:module";
import { FakeFabric } from "./FakeFabric.ts";

const constants = new Map<string, object>([
  [
    "PlatformConstants",
    {
      reactNativeVersion: { major: 0, minor: 88, patch: 2, prerelease: null },
      isTesting: true,
      Version: 37,
      Release: "test",
      Serial: "test",
      Fingerprint: "test",
      Model: "test",
      uiMode: "normal",
      Brand: "test",
      Manufacturer: "test",
      ServerHost: "localhost",
    },
  ],
  [
    "DeviceInfo",
    {
      Dimensions: {
        window: { width: 400, height: 800, scale: 2, fontScale: 1 },
        screen: { width: 400, height: 800, scale: 2, fontScale: 1 },
      },
    },
  ],
  ["I18nManager", { isRTL: false, doLeftAndRightSwapInRTL: true, localeIdentifier: "en_US" }],
]);

// React Native replaces the global performance with one that asks this
// module for the time, so keep Node's own clock.
const nodeNow = performance.now.bind(performance);

// In bridgeless mode React Native takes queueMicrotask and requestIdleCallback
// from native modules, and keeps the engine's Promise only under Hermes.
const host = new Map<string, ReadonlyMap<string, unknown>>([
  ["NativeMicrotasksCxx", new Map([["queueMicrotask", queueMicrotask.bind(globalThis)]])],
  [
    "NativeIdleCallbacksCxx",
    new Map<string, unknown>([
      [
        "requestIdleCallback",
        (
          callback: (deadline: {
            readonly didTimeout: boolean;
            readonly timeRemaining: () => number;
          }) => void,
        ) => setTimeout(() => callback({ didTimeout: false, timeRemaining: () => 50 }), 1),
      ],
      ["cancelIdleCallback", (id: ReturnType<typeof setTimeout>) => clearTimeout(id)],
    ]),
  ],
]);

const modules = new Map<string, object>();

const moduleOf = (name: string) =>
  new Proxy(
    {},
    {
      get(_, key) {
        if (key === "getConstants") return () => constants.get(name) ?? {};

        if (key === "now") return nodeNow;

        if (!Predicate.isString(key) || key === "then") return undefined;

        return host.get(name)?.get(key) ?? (() => undefined);
      },
    },
  );

type Guarded = (...args: ReadonlyArray<unknown>) => unknown;

Object.assign(globalThis, {
  HermesInternal: { hasPromise: () => true },
  __turboModuleProxy: (name: string) => {
    const module = modules.get(name) ?? moduleOf(name);

    modules.set(name, module);

    return module;
  },
  RN$Bridgeless: true,
  ErrorUtils: {
    setGlobalHandler() {},
    getGlobalHandler: () => (error: unknown) => {
      throw error;
    },
    reportError: (error: unknown) => console.error(error),
    reportFatalError: (error: unknown) => {
      throw error;
    },
    applyWithGuard: (fn: Guarded, context: unknown, args: ReadonlyArray<unknown>) =>
      fn.call(context, ...args),
    applyWithGuardIfNeeded: (fn: Guarded, context: unknown, args: ReadonlyArray<unknown>) =>
      fn.call(context, ...args),
    inGuard: () => false,
    guard: (fn: Guarded) => fn,
  },
  RN$registerCallableModule: () => {},
  nativeModuleProxy: {},
  __fbBatchedBridgeConfig: { remoteModuleConfig: [] },
});

export const fabric = FakeFabric.make({ surfaces: [1] });

globalThis.nativeFabricUIManager = fabric.ui;

createRequire(import.meta.url)("#/prelude.js");
