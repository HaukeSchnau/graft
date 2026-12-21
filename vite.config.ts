import { Preset } from "@schnau/oxlint";
import { defineConfig } from "vite-plus";

export default defineConfig({
  fmt: {
    sortPackageJson: {},
    ignorePatterns: ["docs/**", "README.md", "THIRD_PARTY_NOTICES.md", "app/**"],
  },
  lint: {
    extends: [
      Preset.base({ ownPackages: ["@graft/"] }),
      Preset.effect(),
      Preset.react({
        files: [
          "templates/router/**",
          "templates/effect/**",
          "packages/router/**",
          "packages/islands/**",
          "examples/**",
        ],
      }),
      Preset.expo({
        files: [
          "templates/router/**",
          "templates/effect/**",
          "packages/router/**",
          "packages/islands/src/**",
          "examples/**",
        ],
        routes: ["templates/router/app/**"],
      }),
    ],
    ignorePatterns: [...Preset.ignorePatterns, "app/**"],
    overrides: [
      {
        // FakeFabric is Effect's own fake of Fabric, kept close to upstream, and setup.ts stands
        // in for React Native's native globals. Both pass on values that are opaque to JS.
        files: ["packages/islands/test/FakeFabric.ts", "packages/islands/test/setup.ts"],
        rules: {
          "anti-slop/no-object-parameters": "off",
          "anti-slop/no-unknown-parameters": "off",
          "anti-slop/no-unknown-returns": "off",
          "anti-slop/no-unsafe-dictionary-type": "off",
          "effecttsgo/strict-boolean-expressions": "off",
          "schnau/no-throwing-errors": "off",
          "typescript/no-explicit-any": "off",
          "typescript/no-misused-spread": "off",
          "typescript/no-non-null-assertion": "off",
          "typescript/no-unsafe-type-assertion": "off",
        },
      },
      {
        // Expo config plugins copied from Effect's Expo example, kept as upstream wrote them.
        files: ["examples/islands/plugins/*.cjs", "templates/effect/plugins/*.cjs"],
        rules: {
          "anti-slop/require-readable-spacing": "off",
          "schnau/no-throwing-errors": "off",
        },
      },
      {
        // The island tests drive React's real scheduler, which runs on real timers, and mount
        // Effect UI from plain async code beside it, as an app's startup does.
        files: ["packages/islands/test/*.test.*"],
        rules: {
          "schnau/no-manual-effect-runtime-in-tests": "off",
          "schnau/no-real-time-wait-in-tests": "off",
        },
      },
    ],
  },
  test: {
    // Each package runs its tests with its own config, if it has one.
    projects: ["packages/*", "templates/effect"],
  },
});
