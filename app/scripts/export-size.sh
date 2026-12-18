#!/usr/bin/env bash
# PROTOTYPE: release bundle size per variant. Points `main` at the variant's
# own entry so the release graph holds only that variant, exports it with and
# without Hermes bytecode, and checks the source map for React.
set -euo pipefail
cd "$(dirname "$0")/.."
variant=$1
main="src/$variant/main.ts"
cp package.json /tmp/graft-package.json.bak
trap 'cp /tmp/graft-package.json.bak package.json' EXIT
node -e 'const f="package.json",p=require("./"+f);p.main=process.argv[1];require("fs").writeFileSync(f,JSON.stringify(p,null,2)+"\n")' "$main"
rm -rf "dist/$variant"
mkdir -p dist
for mode in js hbc; do
  flags=(--platform android --output-dir "dist/$variant/$mode" --source-maps --clear)
  [ "$mode" = js ] && flags+=(--no-bytecode)
  EXPO_PUBLIC_VARIANT=$variant NODE_ENV=production npx expo export "${flags[@]}" > "dist/$variant-$mode.log" 2>&1
  bundle=$(find dist/$variant/$mode/_expo/static/js/android -type f \( -name "*.js" -o -name "*.hbc" \) | head -1)
  bytes=$(stat -c %s "$bundle")
  gz=$(gzip -9c "$bundle" | wc -c)
  react=$(grep -lF 'node_modules/react/' dist/$variant/$mode/_expo/static/js/android/*.map >/dev/null && echo yes || echo no)
  echo "$variant $mode bytes=$bytes gzip=$gz react_in_bundle=$react file=$bundle"
done
