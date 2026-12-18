// PROTOTYPE: the ecosystem part. Gesture Handler and Reanimated need hooks,
// so they live in a plain React component that Effect UI places with h.el.
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated"
import { Text } from "react-native"

export function DragCard() {
  const x = useSharedValue(0)
  const start = useSharedValue(0)
  const pan = Gesture.Pan()
    .onBegin(() => {
      start.value = x.value
    })
    .onUpdate((e) => {
      x.value = start.value + e.translationX
    })
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }))
  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        testID="drag"
        style={[{ width: 120, height: 80, borderRadius: 12, backgroundColor: "#6366f1", justifyContent: "center" }, style]}
      >
        <Text style={{ color: "white", textAlign: "center" }}>Drag me</Text>
      </Animated.View>
    </GestureDetector>
  )
}
