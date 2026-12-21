#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Exercise the working tree without writing markers into a developer's checkout.
git ls-files -z | tar -c --null -T - | tar -C "$work" -x
cd "$work"
git init -q
git add -f .
touch packages/expo/src/local.ts packages/islands/patches/local.patch

failed=0
for template in effect router; do
  dir="templates/$template"
  mkdir -p "$dir/dist"
  touch "$dir/.env.local" "$dir/dist/test-output.js" "$dir/src/local.ts"
  bash scripts/pack-template.sh "$template" "$template.tgz"
  tar -tzf "$template.tgz" > "$template.files"
  grep -qx 'package/app.json' "$template.files"
  grep -qx 'package/graft/expo/src/SignIn.ts' "$template.files"
  if grep -E '/(\.env\.local|test-output\.js|local\.ts|local\.patch)$' "$template.files"; then
    echo "$template included untracked files" >&2
    failed=1
  fi
done
exit "$failed"
