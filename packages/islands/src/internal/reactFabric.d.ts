// React Native ships no types for its renderer shim.
declare module "react-native/Libraries/Renderer/shims/ReactFabric" {
  import type { ReactElement } from "react";

  interface ReactFabric {
    render(
      element: ReactElement | null,
      containerTag: number,
      callback: (() => void) | null,
      concurrentRoot: boolean,
    ): void;
    unmountComponentAtNode(containerTag: number): void;
    /** Node's ESM import of this CommonJS module wraps it once more than Metro does. */
    readonly default?: ReactFabric;
  }

  const ReactFabric: ReactFabric;
  export default ReactFabric;
}
