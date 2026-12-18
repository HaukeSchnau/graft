// PROTOTYPE: what Track A's `effectRoute` would generate. Each expo-router
// route file default-exports an Effect UI component as a React component.
import * as Layer from "effect/Layer"
import { ReactHost } from "effect-ui-react"
import { useLocalSearchParams } from "expo-router"
import { Detail, Home, List } from "./screens"

export const HomeRoute = ReactHost.toReactComponent(Home, Layer.empty)
export const ListRoute = ReactHost.toReactComponent(List, Layer.empty)
const DetailEmbedded = ReactHost.toReactComponent(Detail, Layer.empty)

export function DetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <DetailEmbedded id={id} />
}
