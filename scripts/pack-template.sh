#!/usr/bin/env bash
set -euo pipefail

template=${1:?Pass the template name, such as effect or router}
out=${2:?Pass the output .tgz path}
root=$(cd "$(dirname "$0")/.." && pwd)
source="$root/templates/$template"
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT

copy_tracked() {
  local from=$1 to=$2
  shift 2
  git -C "$from" ls-files -z -- "$@" ':!*.test.*' |
    tar -C "$from" -c --null -T - | tar -C "$to" -x
}

# create-expo-app needs a standalone package until the Graft packages ship on npm.
app="$stage/package"
mkdir -p "$app/graft"
copy_tracked "$source" "$app" . ':!package.json' ':!README.md'
cp "$root/LICENSE" "$root/THIRD_PARTY_NOTICES.md" "$app/graft"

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

# The workspace applies its patches from the root manifest, so the app takes the
# ones that belong to the packages it copies.
patches='{}'
for pkg in $(jq -r '.dependencies | to_entries[] | select(.value == "workspace:*") | .key | ltrimstr("@graft/")' "$source/package.json"); do
  dir="$app/graft/$pkg"
  mkdir -p "$dir"
  copy_tracked "$root/packages/$pkg" "$dir" src
  manifest "$root/packages/$pkg/package.json" > "$dir/package.json"
  if [ -d "$root/packages/$pkg/patches" ]; then
    mkdir -p "$app/patches"
    copy_tracked "$root/packages/$pkg/patches" "$app/patches" .
    patches=$(jq --arg prefix "packages/$pkg/" --argjson acc "$patches" '
      $acc + (.patchedDependencies | with_entries(select(.value | startswith($prefix))
        | .value |= ltrimstr($prefix)))
    ' "$root/package.json")
  fi
done

manifest "$source/package.json" |
  jq --argjson patches "$patches" 'if $patches == {} then . else .patchedDependencies = $patches end' \
    > "$app/package.json"
tar -czf "$out" -C "$stage" package
