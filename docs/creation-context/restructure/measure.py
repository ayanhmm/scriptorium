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
    """A whole small save, as the page does it: take the turn, read a file's stamp, write it back, end."""
    path = "index/places.json"
    read = json.loads(ask(port, token, "/api/call/tale", {"op": "read", "path": path}))
    got = json.loads(ask(port, token, "/api/call/tale", {"op": "begin", "paths": [path], "bases": {path: read["stamp"]}, "writer": "Tester"}))
    wrote = json.loads(ask(port, token, "/api/call/tale", {"op": "write", "path": path, "text": read["text"], "lock": got["lock"], "base": read["stamp"], "parent": read["fp"]}))
    assert wrote["ok"], wrote
    ask(port, token, "/api/call/tale", {"op": "end", "lock": got["lock"]})


REQUESTS = {
    "stories screen (GET /)": lambda p, t: ask(p, t, "/"),
    "open a story (GET /story/tale)": lambda p, t: ask(p, t, "/story/tale"),
    "front page (GET /homepage)": lambda p, t: ask(p, t, "/homepage"),
    "read one file": lambda p, t: ask(p, t, "/api/call/tale", {"op": "read", "path": "data.json"}),
    "file stamps": lambda p, t: ask(p, t, "/api/call/tale", {"op": "stamps", "paths": ["data.json", "index/cast.json", "index/places.json"]}),
    "lost-save checks": lambda p, t: ask(p, t, "/api/call/tale", {"op": "checks"}),
    "presence": lambda p, t: ask(p, t, "/api/call/tale", {"op": "presence", "me": {"id": "measure1", "name": "Tester"}}),
    "a save (read, begin, write, end)": save,
    "history list": lambda p, t: ask(p, t, "/api/versions/tale", {"paths": ["index/places.json"]}),
    "map symbols (add-on)": lambda p, t: ask(p, t, "/api/maps/symbols"),
    "AI suggestions (add-on)": lambda p, t: ask(p, t, "/api/call/tale", {"op": "suggestions"}),
}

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
    shutil.rmtree(tmp, ignore_errors=True)
