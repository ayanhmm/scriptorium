#!/usr/bin/env python3
"""Speed and memory of Scriptorium in Java, for the restructure's before/after table.

    python3 docs/creation-context/restructure/measure.py <a SCRATCH copy of the app folder>

Builds it into a temporary folder, starts it several times on an invented story, and prints startup time, memory, the
median time of each typical request, and the number of classes. Run it with nothing else heavy running.
"""
import json
import os
import re
import shutil
import statistics
import subprocess
import sys
import tempfile
import time
import urllib.request

HOME = os.path.abspath(sys.argv[1])
if os.path.exists(os.path.join(HOME, "user-data")):
    sys.exit("That folder has user-data/ in it: measure a scratch copy, never the real app.")
# The fixtures moved from tests/ to src/test/checks/ in the restructure; an old copy still has them in tests/.
for where in ("src/test/checks", "tests"):
    if os.path.exists(os.path.join(HOME, where, "storyfixtures.py")):
        sys.path.insert(0, os.path.join(HOME, where))
        break
else:
    sys.exit("No storyfixtures.py in src/test/checks/ or tests/ of that folder.")
from storyfixtures import story, write_layout4   # noqa: E402

STARTS, REPEATS = 5, 40
tmp = tempfile.mkdtemp(prefix="scriptorium-measure-")
classes = os.path.join(tmp, "classes")
env = dict(os.environ, SCRIPTORIUM_CLASSES=classes, SCRIPTORIUM_DATA_DIR=os.path.join(tmp, "stories"), SCRIPTORIUM_WRITER="Tester")
subprocess.run([f"{HOME}/run.sh", "--build-only"], check=True, env=env, capture_output=True)
write_layout4(os.path.join(tmp, "stories", "tale"), story("Tale"))


def start():
    began = time.perf_counter()
    p = subprocess.Popen([f"{HOME}/run.sh", "--port", "0", "--no-open"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env=env)
    for line in p.stdout:
        m = re.search(r":(\d+)/\?t=([\w-]+)", line)
        if m:
            return p, int(m.group(1)), m.group(2), (time.perf_counter() - began) * 1000
    sys.exit("it did not start")


def rss(p):
    return int(subprocess.run(["ps", "-o", "rss=", "-p", str(p.pid)], capture_output=True, text=True).stdout) / 1024


def ask(port, token, path, body=None):
    r = urllib.request.Request(f"http://127.0.0.1:{port}{path}", data=None if body is None else json.dumps(body).encode(),
                               headers={"Cookie": f"tl{port}={token}", "X-TL": "1"})
    with urllib.request.urlopen(r, timeout=20) as a:
        return a.read()


def save(port, token):
    """A whole small save, as the page does it: open a draft, one Undo step (a place renamed), save."""
    path, at = "index/places.json", "/api/stories/tale"
    read = json.loads(ask(port, token, f"{at}/files/{path}"))
    draft = json.loads(ask(port, token, f"{at}/drafts", {"by": "Tester"}))["id"]
    places = json.loads(read["text"])
    last = places["places"][-1]
    last["name"] = last["name"][:-1] if last["name"].endswith("!") else last["name"] + "!"   # one place renamed, back and forth
    changed = json.dumps(places, indent=1)
    ask(port, token, f"{at}/drafts/{draft}/step", {"files": {path: changed}, "bases": {path: read["text"]}})
    wrote = json.loads(ask(port, token, f"{at}/drafts/{draft}/save", {"by": "Tester"}))
    assert wrote.get("ok") and wrote.get("files"), wrote


# The addresses as they are since the pages-and-apis plan (2026-12-25); the old /api/call/<story> ones are gone.
AT = "/api/stories/tale"
REQUESTS = {
    "stories screen (GET /)": lambda p, t: ask(p, t, "/"),
    "open a story (GET /story/tale)": lambda p, t: ask(p, t, "/story/tale"),
    "front page (GET /homepage)": lambda p, t: ask(p, t, "/homepage"),
    "read one file": lambda p, t: ask(p, t, f"{AT}/files/data.json"),
    "file stamps": lambda p, t: ask(p, t, f"{AT}/stamps", {"paths": ["data.json", "index/cast.json", "index/places.json"]}),
    "lost-save checks": lambda p, t: ask(p, t, f"{AT}/lost"),
    "presence": lambda p, t: ask(p, t, f"{AT}/people", {"me": {"id": "measure1", "name": "Tester"}}),
    "a save (draft, step, save)": save,
    "history list": lambda p, t: ask(p, t, f"{AT}/history/index/places.json"),
    "map symbols (add-on)": lambda p, t: ask(p, t, "/api/maps/symbols"),
    "AI suggestions (add-on)": lambda p, t: ask(p, t, f"{AT}/addons/suggestions", {}),
}

p = None
try:
    starts, idle = [], []
    for _ in range(STARTS):
        p, port, token, ms = start()
        starts.append(ms)
        time.sleep(1)
        idle.append(rss(p))
        p.terminate()
        p.wait(10)
    p, port, token, _ = start()
    times = {}
    for name, f in REQUESTS.items():
        for _ in range(10):
            f(port, token)   # warm
        took = []
        for _ in range(REPEATS):
            began = time.perf_counter()
            f(port, token)
            took.append((time.perf_counter() - began) * 1000)
        times[name] = round(statistics.median(took), 2)
    time.sleep(1)
    busy = rss(p)
    p.terminate()
    p.wait(10)
    n = sum(f.endswith(".class") for _, _, files in os.walk(classes) for f in files)
    print(json.dumps({"startup ms (median of %d)" % STARTS: round(statistics.median(starts)),
                      "memory after startup MB": round(statistics.median(idle), 1),
                      "memory after typical requests MB": round(busy, 1),
                      "compiled classes": n, "request ms (median)": times}, indent=1))
finally:
    if p is not None and p.poll() is None:   # (a request that failed leaves the last server running otherwise)
        p.terminate()
        p.wait(10)
    shutil.rmtree(tmp, ignore_errors=True)
