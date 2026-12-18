#!/usr/bin/env bash
# PROTOTYPE: a release APK (JS embedded, Hermes bytecode) per variant, for the
# device measurements. Points `main` at the variant's own entry, as
# export-size.sh does, and clears the embedded bundle, because Gradle doesn't
# see EXPO_PUBLIC_VARIANT as an input. Needs `npx expo prebuild --platform
# android` once.
set -euo pipefail
cd "$(dirname "$0")/.."
variant=$1
out=${2:-/tmp/graft-scratch/apk}
cp package.json /tmp/graft-package.json.bak
trap 'cp /tmp/graft-package.json.bak package.json' EXIT
node -e 'const f="package.json",p=require("./"+f);p.main=process.argv[1];require("fs").writeFileSync(f,JSON.stringify(p,null,2)+"\n")' "src/$variant/main.ts"
rm -rf android/app/build/generated/assets/react/release android/app/build/generated/res/react/release \
  android/app/build/intermediates/sourcemaps/react/release
(cd android && EXPO_PUBLIC_VARIANT=$variant NODE_ENV=production ./gradlew assembleRelease \
  -PreactNativeArchitectures=x86_64,arm64-v8a --console=plain) > "/tmp/graft-scratch/build-release-$variant.log" 2>&1
mkdir -p "$out"
cp android/app/build/outputs/apk/release/app-release.apk "$out/graft-$variant.apk"
echo "$variant $(stat -c %s "$out/graft-$variant.apk") bytes -> $out/graft-$variant.apk"
