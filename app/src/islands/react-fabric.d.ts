// React Native ships no types for its renderer shim; the shim uses these.
declare module "react-native/Libraries/Renderer/shims/ReactFabric" {
  import type { ReactElement } from "react"
  const ReactFabric: {
    render(element: ReactElement, containerTag: number, callback: null, concurrentRoot: boolean): void
    unmountComponentAtNode(containerTag: number): void
  }
  export default ReactFabric
}
