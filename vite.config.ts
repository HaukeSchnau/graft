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
      Preset.react({ files: ["templates/router/**", "packages/router/**"] }),
      Preset.expo({
        files: ["templates/router/**", "packages/router/**"],
        routes: ["templates/router/app/**"],
      }),
    ],
    ignorePatterns: [...Preset.ignorePatterns, "app/**"],
  },
});
