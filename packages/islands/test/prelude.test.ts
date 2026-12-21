// The prelude on its own, as Metro runs it: a script on a fresh global.
import { readFileSync } from "node:fs";
import * as Path from "node:path";
import * as Vm from "node:vm";
import { expect, it } from "vite-plus/test";

const source = readFileSync(Path.join(import.meta.dirname, "../src/prelude.js"), "utf8");

const run = (options: { readonly cxxNativeAnimated: boolean }) => {
  const global = Vm.createContext({
    nativeFabricUIManager: { registerEventHandler: () => {} },
    __turboModuleProxy: (name: string) =>
      name === "NativeReactNativeFeatureFlagsCxx"
        ? { cxxNativeAnimatedEnabled: () => options.cxxNativeAnimated }
        : null,
  });

  Vm.runInContext(source, global);

  return global;
};

it("stops the app before any module loads when C++ Native Animated is on", () => {
  expect(() => run({ cxxNativeAnimated: true })).toThrow(
    /cxxNativeAnimatedEnabled feature flag is on/,
  );
});

it("puts its proxy on the global when C++ Native Animated is off", () => {
  const global = run({ cxxNativeAnimated: false });
  expect(global.nativeFabricUIManager).toBe(global.__graft.ui);
});

it("hands out Effect UI tags below 0x01000000, and stops when they would meet React's", () => {
  const graft = run({ cxxNativeAnimated: false }).__graft;
  expect(graft.nextEffectTag()).toBe(0x00fffffe);
  expect(graft.nextEffectTag()).toBe(0x00fffffc);
  graft.highestReactTag = 0x00fffff8;
  expect(graft.nextEffectTag()).toBe(0x00fffffa);
  expect(() => graft.nextEffectTag()).toThrow(/view tags below 0x01000000/);
});
