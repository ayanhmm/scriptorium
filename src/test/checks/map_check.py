#!/usr/bin/env python3
"""Are the test maps up to date? (2026-12-24, after Pixel Studios' map check on GitHub)

    python3 src/test/checks/map_check.py            what the maps don't know, and names in them that no longer exist
    python3 src/test/checks/map_check.py --strict   the same, and exit 1 when anything is found

The maps are written by hand: test-map.json (the server's groups in api_test.py) and page-map.json (the page's scripts).
A file a map doesn't know is never skipped: it runs everything. So an unknown file only costs time, and this says which
ones to add. On GitHub it is a warning on the run's page. Standard library only; never runs a check.
"""
import json
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from testkit import map_entry   # noqa: E402

HOME = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
CHECKS = f"{HOME}/src/test/checks"


def repo_files():
    """The files in git (or, without git, those under the folders the tests cover)."""
    r = subprocess.run(["git", "-C", HOME, "ls-files", "-z"], capture_output=True)
    if r.returncode == 0 and r.stdout:
        return sorted(p for p in r.stdout.decode("utf-8").split("\0") if p)
    out = []
    for top in ("src", "static", "user-additional-features"):
        for d, dirs, files in os.walk(f"{HOME}/{top}"):
            dirs[:] = [x for x in dirs if x not in ("__pycache__", "user-data")]
            out += [os.path.relpath(os.path.join(d, n), HOME).replace(os.sep, "/") for n in files if not n.startswith(".")]
    return sorted(out)


def api_groups():
    """The group names in api_test.py's GROUPS line, read as text (nothing is imported or run)."""
    src = open(f"{CHECKS}/api_test.py", encoding="utf-8").read()
    line = next((l for l in src.splitlines() if l.startswith("GROUPS = {")), "")
    return set(re.findall(r'"([a-z0-9_]+)":', line))


def problems():
    tm = json.load(open(f"{CHECKS}/test-map.json", encoding="utf-8"))["files"]
    pm = json.load(open(f"{CHECKS}/page-map.json", encoding="utf-8"))
    pgroups, pfiles = pm.get("groups", {}), pm["files"]
    scripts = set(os.listdir(f"{CHECKS}/scripts"))
    groups = api_groups()
    out = []
    for p in repo_files():
        if p.startswith("src/test/checks/scripts/"):
            continue   # a changed page script runs itself
        miss = [n for n, m in (("test-map.json", tm), ("page-map.json", pfiles)) if map_entry(p, m) is None]
        if miss:
            out.append(f"{p}: not in {' or '.join(miss)} (it runs everything)")
    for k, v in tm.items():
        out += [f"test-map.json: {k} names {g}, which is not a group in api_test.py" for g in v if g != "@all" and g not in groups]
    names = lambda v: [x for x in v if not x.startswith("@") and x not in pgroups and x not in scripts]
    for k, v in pfiles.items():
        out += [f"page-map.json: {k} names {x}, which is no script or group" for x in names(v)]
    for k, v in pgroups.items():
        out += [f"page-map.json: group {k} names {x}, which is no script" for x in names(v)]
    return out


def main():
    found = problems()
    for f in found:
        print(f)
    print(f"test maps: {len(found)} thing(s) to add or fix" if found else "test maps: every file is known and every name exists")
    return 1 if found and "--strict" in sys.argv else 0


if __name__ == "__main__":
    sys.exit(main())
