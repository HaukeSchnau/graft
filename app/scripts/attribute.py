# PROTOTYPE: bytes of a minified Metro bundle per npm package, from its
# sectioned source map. Decodes VLQ mappings and charges each generated span
# to the package of the source it maps to.
import json, re, sys
from collections import Counter
B64 = {c: i for i, c in enumerate("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/")}
def vlq(s):
    out, val, shift = [], 0, 0
    for ch in s:
        d = B64[ch]; val += (d & 31) << shift
        if d & 32: shift += 5
        else:
            out.append(-(val >> 1) if val & 1 else val >> 1); val, shift = 0, 0
    return out
def pkg(src):
    if src is None: return "(unmapped)"
    m = re.findall(r"node_modules/((?:@[^/]+/)?[^/]+)", src)
    return m[-1] if m else "(app)"
js, mp = sys.argv[1], sys.argv[2]
lines = open(js, encoding="utf8").read().split("\n")
sizes = Counter()
for sec in json.load(open(mp))["sections"]:
    off = sec["offset"]; m = sec["map"]; srcs = m.get("sources", [])
    src_i = 0
    for li, line in enumerate(m["mappings"].split(";")):
        gl = off["line"] + li
        col = off["column"] if li == 0 else 0
        segs = []
        for seg in line.split(","):
            if not seg: continue
            f = vlq(seg); col += f[0]
            s = None
            if len(f) >= 4: src_i += f[1]; s = srcs[src_i] if src_i < len(srcs) else None
            segs.append((col, s))
        L = len(lines[gl]) if gl < len(lines) else 0
        for i, (c, s) in enumerate(segs):
            end = segs[i + 1][0] if i + 1 < len(segs) else L
            if end > c: sizes[pkg(s)] += end - c
total = sum(len(l) + 1 for l in lines)
print("total", round(total / 1024), "KB")
for k, v in sizes.most_common(16): print(f"{round(v/1024):6} KB  {k}")
