import { Preset } from "@schnau/oxlint";
import { defineConfig } from "vite-plus";

export default defineConfig({
  fmt: {
    sortPackageJson: {},
    ignorePatterns: ["docs/**", "README.md", "THIRD_PARTY_NOTICES.md", "app/**"],
  },
  lint: {
    extends: [Preset.base({ ownPackages: ["@graft/"] }), Preset.effect()],
    ignorePatterns: [...Preset.ignorePatterns, "app/**"],
  },
});
