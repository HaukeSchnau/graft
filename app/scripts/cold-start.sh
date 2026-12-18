#!/usr/bin/env bash
# PROTOTYPE: cold starts of one variant on a leased device. Usage:
#   cold-start.sh <agent-device command> <worker host> <variant> [runs]
# Installs the variant's release APK, launches it once to warm up, then
# relaunches it <runs> times while the session log streams. Each launch is
# measured from the line Android writes when it creates the process's cgroup
# to the GRAFT marks, both from logcat's clock.
set -euo pipefail
ad=$1 host=$2 variant=$3 runs=${4:-10}
pkg=dev.schnau.graftlab
cd "${AGENT_DEVICE_CWD:-$PWD}"   # some agent-device setups install only from one directory
"$ad" reinstall "$pkg" "/tmp/graft-scratch/apk/graft-$variant.apk" > /dev/null
"$ad" open "$pkg" --relaunch --no-snapshot > /dev/null
sleep 5
"$ad" logs clear --restart > /dev/null
for _ in $(seq "$runs"); do
  "$ad" open "$pkg" --relaunch --no-snapshot > /dev/null
  sleep 5
done
log=$("$ad" logs path | grep -o '/[^ ]*app\.log' | head -1)
ssh "$host" cat "$log" > "/tmp/graft-scratch/cold-$variant.log"
python3 - "/tmp/graft-scratch/cold-$variant.log" "$variant" <<'PY'
import re, statistics, sys
path, variant = sys.argv[1], sys.argv[2]
ts = lambda s: (lambda h, m, sec: (int(h) * 60 + int(m)) * 60 + float(sec))(*s.split(":"))
start, marks = {}, {}
for line in open(path, errors="replace"):
    m = re.match(r"\d\d-\d\d (\d\d:\d\d:\d\d\.\d+) .*Created cgroup .*/pid_(\d+)$", line.strip())
    if m:
        start.setdefault(m.group(2), ts(m.group(1)))
    m = re.match(r"\d\d-\d\d (\d\d:\d\d:\d\d\.\d+) I/ReactNativeJS\( *(\d+)\): GRAFT \S+ (\S+) ", line)
    if m:
        marks.setdefault(m.group(2), {}).setdefault(m.group(3), ts(m.group(1)))
rows = [{k: round((v - start[pid]) * 1000) for k, v in ms.items()} for pid, ms in marks.items() if pid in start]
for name in ("js-start", "first-view", "first-commit"):
    xs = sorted(r[name] for r in rows if name in r)
    if xs:
        print(f"{variant} {name}: n={len(xs)} median={statistics.median(xs):.0f}ms min={xs[0]} max={xs[-1]} all={xs}")
PY
