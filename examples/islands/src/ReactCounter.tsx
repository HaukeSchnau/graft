// The React side of the island: its own state, a drag card, and a message it
// sends up to the Effect UI component around it.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { DragCard } from "./DragCard.tsx";

const button = { backgroundColor: "#f59e0b", padding: 10, borderRadius: 8 } as const;

export const ReactCounter = (props: { readonly tell: (count: number) => void }) => {
  const [count, setCount] = useState(0);

  return (
    <GestureHandlerRootView
      style={{ gap: 12, padding: 12, borderRadius: 12, backgroundColor: "#fef3c7" }}
    >
      <Text style={{ fontWeight: "bold" }}>React island</Text>
      <Text testID="react-count">React count {count}</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable testID="react-add" onPress={() => setCount((c) => c + 1)} style={button}>
          <Text>React +1</Text>
        </Pressable>
        <Pressable testID="react-tell" onPress={() => props.tell(count)} style={button}>
          <Text>Tell Effect UI</Text>
        </Pressable>
      </View>
      <DragCard />
    </GestureHandlerRootView>
  );
};
