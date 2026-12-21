import * as NativeVitest from "@effect/ui-native/node/NativeVitest";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [NativeVitest.plugin({ platform: "android" })],
  test: {
    setupFiles: ["./test/setup.ts"],
    env: { NODE_ENV: "development" },
    testTimeout: 60_000,
  },
});
