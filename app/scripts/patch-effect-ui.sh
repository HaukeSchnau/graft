#!/usr/bin/env bash
# PROTOTYPE: local patches to @effect/ui-native 4.2.1, applied after install.
# Each step is idempotent.
# 1. A tag base, so NativeHost's view tags never collide with React's (both
#    count 2, 4, 6...).
# 2. Foreign children: shadow nodes another renderer made, appended after the
#    node's own children whenever the node is rebuilt.
# 3. NativeApp takes the shim's UI manager from __graftUIManager, since the
#    global must stay Fabric's host object.
# 4. Tests only: NativeVitest strips Flow with flow-remove-types, which can't
#    parse React Native 0.88's component syntax or match expressions. Swap in
#    Babel with flow-parser, as Expo's Metro does.
set -euo pipefail
dist="$(dirname "$0")/../node_modules/@effect/ui-native/dist"
host="$dist/NativeHost.js"

grep -q "__graftTagBase" "$host" ||
  sed -i 's/^let lastTag = 0;$/let lastTag = globalThis.__graftTagBase ?? 0;/' "$host"

python3 - "$host" <<'PY'
import sys
p = sys.argv[1]
s = open(p).read()
if "n.foreign" in s:
    sys.exit(0)
old = """      appendChild(shadow, build(place(k), n.tag));
    }
    return n.shadow = shadow;"""
new = """      appendChild(shadow, build(place(k), n.tag));
    }
    if (n.foreign !== undefined) for (const f of n.foreign) appendChild(shadow, f);
    return n.shadow = shadow;"""
assert s.count(old) == 1, "build loop not found"
open(p, "w").write(s.replace(old, new))
PY
[ "$(grep -c "__graftTagBase\|n.foreign" "$host")" = 2 ] || { echo "NativeHost patch failed" >&2; exit 1; }

app="$dist/NativeApp.js"
grep -q "__graftUIManager" "$app" ||
  sed -i 's/^    ui: global.nativeFabricUIManager,$/    ui: globalThis.__graftUIManager ?? global.nativeFabricUIManager,/' "$app"
grep -q "__graftUIManager" "$app" || { echo "NativeApp patch failed" >&2; exit 1; }

python3 "$(dirname "$0")/patch-native-vitest.py" "$dist/node/internal/vitest.js"
grep -q '"1-graft-babel"' "$dist/node/internal/vitest.js" || { echo "NativeVitest patch failed" >&2; exit 1; }
