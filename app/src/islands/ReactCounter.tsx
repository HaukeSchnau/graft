// PROTOTYPE: React content for the island: its own state, a Reanimated drag
// card on Gesture Handler, a stress test of 1,000 React commits, and an event
// it sends up to the Effect UI component around it.
import { useEffect, useState } from "react"
import { Pressable, Text, View } from "react-native"
import { GestureHandlerRootView } from "react-native-gesture-handler"
import { DragCard } from "../react/DragCard"
import { stats } from "./graft"

export function ReactCounter(props: { readonly emit: (event: unknown) => void }) {
  const [count, setCount] = useState(0)
  const [stress, setStress] = useState(0)
  useEffect(() => {
    if (stress === 0 || stress >= 1000) {
      if (stress >= 1000) console.log(`GRAFT islands stress done commits=${stats.islandCommits}`)
      return
    }
    const t = setTimeout(() => setStress((s) => s + 1), 0)
    return () => clearTimeout(t)
  }, [stress])
  return (
    <GestureHandlerRootView style={{ gap: 12, padding: 12, borderRadius: 12, borderWidth: 2, borderColor: "#f59e0b" }}>
      <Text style={{ fontWeight: "bold" }}>React island</Text>
      <Text testID="react-count">React count {count}, stress {stress}</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable testID="react-add" onPress={() => setCount((c) => c + 1)} style={{ backgroundColor: "#f59e0b", padding: 10, borderRadius: 8 }}>
          <Text>React +1</Text>
        </Pressable>
        <Pressable testID="react-emit" onPress={() => props.emit({ kind: "fromReact", count })} style={{ backgroundColor: "#f59e0b", padding: 10, borderRadius: 8 }}>
          <Text>Tell Effect UI</Text>
        </Pressable>
        <Pressable testID="react-stress" onPress={() => setStress(1)} style={{ backgroundColor: "#f59e0b", padding: 10, borderRadius: 8 }}>
          <Text>1,000 commits</Text>
        </Pressable>
      </View>
      <DragCard />
    </GestureHandlerRootView>
  )
}
