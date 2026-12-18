#!/usr/bin/env bash
# PROTOTYPE: a Release simulator app (JS embedded, Hermes bytecode) per
# variant, for the device measurements. Run on a Mac after
# `npx expo prebuild --platform ios`. Points `main` at the variant's own
# entry, as build-release.sh does.
set -euo pipefail
cd "$(dirname "$0")/.."
variant=$1
out=${2:-build/ios-apps}
backup=$(mktemp)
cp package.json "$backup"
trap 'cp "$backup" package.json; rm -f "$backup"' EXIT
node -e 'const f="package.json",p=require("./"+f);p.main=process.argv[1];require("fs").writeFileSync(f,JSON.stringify(p,null,2)+"\n")' "src/$variant/main.ts"
mkdir -p build "$out"
EXPO_PUBLIC_VARIANT=$variant NODE_ENV=production xcodebuild -workspace ios/GraftLab.xcworkspace -scheme GraftLab \
  -configuration Release -sdk iphonesimulator -arch arm64 -derivedDataPath build/ios-derived \
  CODE_SIGNING_ALLOWED=NO build > "build/ios-$variant.log" 2>&1
rm -rf "$out/graft-$variant.app"
cp -R build/ios-derived/Build/Products/Release-iphonesimulator/GraftLab.app "$out/graft-$variant.app"
echo "$variant -> $PWD/$out/graft-$variant.app"
