#!/bin/bash
# The page's JavaScript parses: src/test/check-pages.sh (node --check). GitHub runs it before the tests (2026-12-24, after
# Pixel Studios' own check-pages.sh); needs Node and Python 3.
# The page's script is one function split over files (opened in js/core/opening.js, closed in js/start.js), so it is put
# together as the server does it (page.html's includes, with each add-on's parts at its mark) and checked whole. Every
# other script in static/ and the add-ons is checked alone. The old versions in archive/ are left out.
set -e
cd "$(dirname "$0")/../.."
OUT="$(mktemp -d "${TMPDIR:-/tmp}/scriptorium-pages-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
PY=python3; command -v "$PY" >/dev/null || PY=python
"$PY" - "$OUT" <<'PYEOF'
import json, os, re, sys
out = sys.argv[1]
html = open("static/page/page.html", encoding="utf-8").read()
body = html[html.index("<!--#include js/core/opening.js-->"):html.index("<!--#include js/start.js-->") + len("<!--#include js/start.js-->")]
used, parts = set(), []
for kind, a in re.findall(r"<!--#(include|addon) (\S+?)(?: js)?-->", body):
    if kind == "include":
        files = [f"static/page/{a}"]
    else:
        folder = f"user-additional-features/{a}"
        meta = json.load(open(f"{folder}/addon.json", encoding="utf-8")) if os.path.isfile(f"{folder}/addon.json") else {}
        files = [f"{folder}/{p}" for p in meta.get("page", {}).get("js", [])]
    for f in files:
        used.add(os.path.normpath(f))
        parts.append(f"\n// ----- {f}\n" + open(f, encoding="utf-8").read())
open(f"{out}/page.js", "w", encoding="utf-8").write("".join(parts))
open(f"{out}/used.txt", "w", encoding="utf-8").write("".join(u + "\n" for u in sorted(used)))
PYEOF
n=$(wc -l < "$OUT/used.txt"); bad=0
node --check "$OUT/page.js" || { bad=$((bad + 1)); echo "  does not parse: the page's script, put together from $n files"; }
while IFS= read -r -d '' f; do
  grep -qxF "$f" "$OUT/used.txt" && continue
  n=$((n + 1))
  node --check "$f" || { bad=$((bad + 1)); echo "  does not parse: $f"; }
done < <(find static user-additional-features -name '*.js' -not -path '*/user-data/*' -not -path '*/node_modules/*' -print0 | sort -z)
echo "page syntax: $n files, $bad that don't parse"
# the page's pure logic, under plain Node (src/test/checks/logic/: lists, searchable drop-downs)
node src/test/checks/logic/run.js || bad=$((bad + 1))
[ "$bad" -eq 0 ]
