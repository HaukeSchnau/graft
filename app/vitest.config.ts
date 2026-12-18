import * as NativeVitest from "@effect/ui-native/node/NativeVitest"
import { defineConfig } from "vitest/config"

export default defineConfig({
  plugins: [NativeVitest.plugin({ platform: "android" })],
  test: { include: ["test/**/*.test.ts"], setupFiles: ["./test/setup.ts"], env: { NODE_ENV: "development" }, testTimeout: 60_000 }
})
