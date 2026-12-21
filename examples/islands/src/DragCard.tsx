// A card on Gesture Handler and Reanimated, which keeps following a finger
// while the JS thread is busy.
import { Text } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";

export const DragCard = () => {
  const x = useSharedValue(0);
  const start = useSharedValue(0);

  const pan = Gesture.Pan()
    .onBegin(() => {
      start.value = x.value;
    })
    .onUpdate((event) => {
      x.value = start.value + event.translationX;
    });

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        testID="drag"
        style={[
          {
            width: 120,
            height: 80,
            borderRadius: 12,
            backgroundColor: "#6366f1",
            justifyContent: "center",
          },
          style,
        ]}
      >
        <Text style={{ color: "white", textAlign: "center" }}>Drag me</Text>
      </Animated.View>
    </GestureDetector>
  );
};
