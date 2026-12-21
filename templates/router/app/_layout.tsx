import { Stack } from "expo-router";

export const unstable_settings = { anchor: "index" };

export default function Layout() {
  return (
    <Stack screenOptions={{ headerTransparent: false }}>
      <Stack.Screen name="index" options={{ title: "Graft" }} />
      <Stack.Screen name="row/[id]" options={{ title: "Counter" }} />
    </Stack>
  );
}
