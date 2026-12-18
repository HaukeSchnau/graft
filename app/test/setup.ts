// PROTOTYPE: stand-ins for the native modules React's side of React Native
// reads at startup. Runs before the test file's imports.
const constants: Record<string, object> = {
  PlatformConstants: {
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
    ServerHost: "localhost"
  },
  DeviceInfo: {
    Dimensions: {
      window: { width: 400, height: 800, scale: 2, fontScale: 1 },
      screen: { width: 400, height: 800, scale: 2, fontScale: 1 }
    }
  },
  I18nManager: { isRTL: false, doLeftAndRightSwapInRTL: true, localeIdentifier: "en_US" }
}
// React Native replaces the global performance with one that asks this
// module for the time, so keep Node's own clock.
const nodeNow = performance.now.bind(performance)
// In bridgeless mode React Native takes queueMicrotask and requestIdleCallback
// from native modules, and keeps the engine's Promise only under Hermes.
const host: Record<string, Record<string, Function>> = {
  NativeMicrotasksCxx: { queueMicrotask: queueMicrotask.bind(globalThis) },
  NativeIdleCallbacksCxx: {
    requestIdleCallback: (cb: Function) => setTimeout(() => cb({ didTimeout: false, timeRemaining: () => 50 }), 1),
    cancelIdleCallback: (id: any) => clearTimeout(id)
  }
}
;(globalThis as any).HermesInternal = { hasPromise: () => true }
const modules = new Map<string, object>()
;(globalThis as any).__turboModuleProxy = (name: string) => {
  let m = modules.get(name)
  if (m === undefined) {
    m = new Proxy({}, {
      get(_, key) {
        if (key === "getConstants") return () => constants[name] ?? {}
        if (key === "now") return nodeNow
        if (typeof key === "string" && host[name]?.[key] !== undefined) return host[name][key]
        if (typeof key === "symbol" || key === "then") return undefined
        return () => undefined
      }
    })
    modules.set(name, m)
  }
  return m
}
;(globalThis as any).RN$Bridgeless = true
;(globalThis as any).ErrorUtils = {
  setGlobalHandler() {},
  getGlobalHandler: () => (error: unknown) => {
    throw error
  },
  reportError: (error: unknown) => console.error(error),
  reportFatalError: (error: unknown) => {
    throw error
  },
  applyWithGuard: (fn: Function, context: unknown, args: Array<unknown>) => fn.apply(context, args),
  applyWithGuardIfNeeded: (fn: Function, context: unknown, args: Array<unknown>) => fn.apply(context, args),
  inGuard: () => false,
  guard: (fn: Function) => fn
}
;(globalThis as any).RN$registerCallableModule = () => {}
;(globalThis as any).nativeModuleProxy = {}
;(globalThis as any).__fbBatchedBridgeConfig = { remoteModuleConfig: [] }
