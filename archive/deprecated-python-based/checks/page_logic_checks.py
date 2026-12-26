"""Group "page_logic" of api_test.py: parts of the pages' scripts run under plain Node, without a browser (page_logic/*.mjs, with
page_logic/fake-dom.mjs standing in for the page). Each script prints its checks as one line of JSON."""
import glob
import json
import os
import subprocess

CHECKS = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))), "src", "test", "checks")   # (archived: the scripts stay there)


def page_logic_group():
    ck = {}
    for f in sorted(glob.glob(os.path.join(CHECKS, "page_logic", "*.mjs"))):
        name = os.path.basename(f)
        if name == "fake-dom.mjs":
            continue
        r = subprocess.run(["node", f], capture_output=True, text=True, encoding="utf-8", timeout=120)
        try:
            found = json.loads(r.stdout.strip().splitlines()[-1])
        except (ValueError, IndexError):
            found = {"it ran" + (": " + r.stderr[-400:] if r.stderr else ""): False}
        for k, v in found.items():
            ck[f"{name}: {k}"] = bool(v)
    return ck
