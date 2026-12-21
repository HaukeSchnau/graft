import { Files, Setup, Task, cmd } from "@calder-ci/core";
import { Project } from "@calder-ci/std";
import { flake } from "./flake.ts";

const shell = flake.devShells.ci;
const setup = Setup.make("install", {
  shell,
  inputs: Files.union(
    Files.glob("**/package.json", "bun.lock", "bunfig.toml"),
    Files.optional(Files.glob("**/patches/**/*.patch")),
  ),
  run: cmd`bun install --frozen-lockfile`,
  keep: ["node_modules"],
});

export default Project.standard({
  flake,
  checks: [
    Task.make("check", { shell, setup, run: cmd`bun run check` }),
    Task.make("test", { shell, setup, run: cmd`bun run test` }),
  ],
});
