#!/usr/bin/env bash
set -euo pipefail

out=${1:?Pass the output .tgz path}
root=$(cd "$(dirname "$0")/.." && pwd)
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT

# create-expo-app needs a standalone package until the Graft packages ship on npm.
app="$stage/package"
mkdir -p "$app/graft"
cp -R "$root/templates/router"/{app,src,app.json,tsconfig.json,gitignore} "$app"
cp "$root/LICENSE" "$app/graft"
manifest() {
  jq --slurpfile root "$root/package.json" '
    (.dependencies, .devDependencies, .peerDependencies) |=
      if . then with_entries(
        if .value == "catalog:" then .value = $root[0].workspaces.catalog[.key]
        elif .value == "workspace:*" then .value = ("file:" + (.key | ltrimstr("@")))
        else . end
      ) else empty end
  ' "$1"
}
manifest "$root/templates/router/package.json" > "$app/package.json"
for pkg in expo router; do
  dir="$app/graft/$pkg"
  mkdir -p "$dir/src"
  cp "$root/packages/$pkg"/src/*.ts "$dir/src/"
  find "$dir/src" -name '*.test.ts' -delete
  manifest "$root/packages/$pkg/package.json" > "$dir/package.json"
done
tar -czf "$out" -C "$stage" package
