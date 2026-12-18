#!/usr/bin/env bash
# PROTOTYPE: does the drag card follow a finger while the JS thread is busy?
# Usage: drag.sh <agent-device command> <variant>
# Taps "Block JS 2s" three times (the taps queue, so JS stays busy about 6 s),
# drags the card 200 px right, and screenshots during and after the block.
# APP overrides the build to install, such as a graft-<variant>.app for an iOS
# simulator. LABEL names the screenshots (default: the variant).
set -euo pipefail
ad=$1 variant=$2
label=${LABEL:-$variant}
pkg=dev.schnau.graftlab
out=/tmp/graft-scratch/drag
mkdir -p "$out"
cd "${AGENT_DEVICE_CWD:-$PWD}"   # some agent-device setups install only from one directory
"$ad" reinstall "$pkg" "${APP:-/tmp/graft-scratch/apk/graft-$variant.apk}" > /dev/null
"$ad" open "$pkg" --relaunch --no-snapshot > /dev/null
sleep 3
read -r x y < <("$ad" snapshot --json | python3 -c '
import json, sys
def walk(n):
    if n.get("identifier") == "drag" or n.get("id") == "drag" or n.get("resourceId") == "drag":
        return n
    for c in n.get("children", []) or []:
        r = walk(c)
        if r: return r
d = json.load(sys.stdin)["data"]
nodes = d.get("nodes") or []
hit = next((n for n in nodes if "drag" in (n.get("identifier"), n.get("id"), n.get("resourceId"))), None) or walk(d.get("tree", {}))
r = hit["rect"]
print(round(r["x"] + r["width"] / 2), round(r["y"] + r["height"] / 2))')
"$ad" screenshot "$out/$label-before.png" > /dev/null
t0=$(date +%s.%N)
"$ad" press 'id="block"' --count 3 > /dev/null
"$ad" gesture pan "$x" "$y" 200 0 400 > /dev/null
"$ad" screenshot "$out/$label-during.png" > /dev/null
t1=$(date +%s.%N)
sleep 8
"$ad" screenshot "$out/$label-after.png" > /dev/null
python3 -c "print('$variant: card at ($x,$y); during-shot done $(python3 -c "print(round($t1-$t0,2))") s after the first block tap (block lasts about 6 s)')"
