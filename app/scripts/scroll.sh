#!/usr/bin/env bash
# PROTOTYPE: frame health while flinging the 1,000-row list. Usage:
#   scroll.sh <agent-device command> <worker host> <variant> [flings]
# Reads Android's frame stats (gfxinfo, via agent-device perf frames) for the
# flings alone, and the app's own count of JS frames (GRAFT frames lines).
# APP overrides the build to install, such as remote:/path/to/graft-<variant>.app
# for an iOS simulator on the machine that built it.
set -euo pipefail
ad=$1 host=$2 variant=$3 flings=${4:-6}
pkg=dev.schnau.graftlab
cd "${AGENT_DEVICE_CWD:-$PWD}"   # some agent-device setups install only from one directory
"$ad" reinstall "$pkg" "${APP:-/tmp/graft-scratch/apk/graft-$variant.apk}" > /dev/null
"$ad" open "$pkg" --relaunch --no-snapshot > /dev/null
sleep 3
"$ad" press 'id="open-list" || role=group label="1,000 rows"' > /dev/null
sleep 2
"$ad" logs clear --restart > /dev/null
"$ad" perf frames --json > /dev/null   # starts a fresh window
for _ in $(seq "$flings"); do "$ad" scroll down > /dev/null 2>&1; done
"$ad" perf frames --json > "/tmp/graft-scratch/frames-$variant.json"
log=$("$ad" logs path | grep -o '/[^ ]*app\.log' | head -1)
ssh "$host" "grep 'GRAFT $variant frames' '$log'" > "/tmp/graft-scratch/jsframes-$variant.log" || true
python3 - "$variant" <<'PY'
import json, re, sys
v = sys.argv[1]
f = json.load(open(f"/tmp/graft-scratch/frames-{v}.json"))["data"]["metrics"]["fps"]
js = [tuple(map(int, m.groups())) for m in re.finditer(r"frames (\d+)/(\d+)", open(f"/tmp/graft-scratch/jsframes-{v}.log").read())]
got, want = sum(a for a, _ in js), sum(b for _, b in js)
worst = max((w["worstFrameMs"] for w in f.get("worstWindows", [])), default=0)
print(f"{v}: native frames {f['totalFrameCount']}, dropped {f['droppedFrameCount']} ({f['droppedFramePercent']}%), worst {worst}ms; "
      f"JS frames {got}/{want}" + (f" ({100 * got / want:.0f}%) over {len(js)} flings" if want else " (no meter lines)"))
PY
