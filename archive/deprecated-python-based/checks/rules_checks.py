"""Group "rules" of api_test.py: the cases Java's story rules are held to (src/test/resources/rules/cases.jsonl) are still what the page's own
rules answer. When this fails, a rule was changed in the page: change it in Java too, and make the cases again (rules/README.md)."""
import os
import shutil
import subprocess
import tempfile

CHECKS = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))), "src", "test", "checks")   # (archived: the scripts stay there)
KEPT = os.path.join(os.path.dirname(CHECKS), "resources", "rules", "cases.jsonl")


def rules_group(prefix):
    tmp = tempfile.mkdtemp(prefix=prefix)
    try:
        made = os.path.join(tmp, "cases.jsonl")
        r = subprocess.run(["node", os.path.join(CHECKS, "rules", "make-cases.mjs"), made], capture_output=True, text=True, encoding="utf-8")
        ck = {"the page's own rules run outside a browser" + ("" if r.returncode == 0 else ": " + r.stderr[-400:]): r.returncode == 0}
        with open(KEPT, encoding="utf-8", newline="") as a, open(made, encoding="utf-8", newline="") as b:
            ck["the kept cases are what the page answers today"] = a.read().replace("\r\n", "\n") == b.read()
        return ck
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
