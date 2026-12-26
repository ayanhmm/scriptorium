"""What the server checks share: the server on a scratch folder and port (Server), the build, and the files the checks read.
Used by api_test.py and its group files (*_checks.py)."""
import atexit
import copy
import glob
import hashlib
import http.client
import importlib.util
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.parse

from testkit import end, in_trash, inside, map_entry, starter   # noqa: E402,F401
from storyfixtures import AREAS, story, split3, split4, write_json, write_layout4, write_layout3, write_layout2, load_json, detail_file, disk_stamp, save4, pieces, pt   # noqa: E402,F401

HOME = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))   # ./
CLASSES = os.path.join(tempfile.gettempdir(), "scriptorium-java-classes-api")   # this runner's own build (review 2026-12-09 #9, #10: not shared with page_test.py, not swept as scratch)
TMP_PREFIX = "scriptorium-java-test-"
def find_java():
    """Java 21+: JAVA_HOME if set, else what macOS says, else the one on the PATH (Linux, the tests on GitHub)."""
    home = os.environ.get("JAVA_HOME") or (subprocess.run(["/usr/libexec/java_home", "-v", "21+"], capture_output=True, text=True).stdout.strip() if os.path.exists("/usr/libexec/java_home") else "")
    return os.path.join(home, "bin", "java") if home else "java"


JAVA = find_java()


def page_css():
    """The page's whole stylesheet: its parts in static/page/css/ (a check must never read none of them)."""
    parts = sorted(glob.glob(f"{HOME}/static/page/css/*.css"))
    assert parts, "no stylesheet parts"
    return "".join(open(f, encoding="utf-8").read() for f in parts)


def java_sources():
    """All the server's Java, every package (a check must never read none of it)."""
    files = sorted(glob.glob(f"{HOME}/src/main/java/**/*.java", recursive=True))
    assert files, "no Java sources"
    return "".join(open(f, encoding="utf-8").read() for f in files)


def ignore_rules():
    """The ignore rules, one per line (review 2026-12-09 #15: the checks read them; they never run git)."""
    return [l.strip() for l in open(os.path.join(HOME, ".gitignore"), encoding="utf-8").read().splitlines() if l.strip() and not l.startswith("#")]


# ----- the server

class Server:
    """The Java server on a scratch stories folder, on a free port. s.get / s.post talk to it as a browser that opened the link."""

    def __init__(self, lib=None, env=None, port=None):
        self.lib = lib or tempfile.mkdtemp(prefix=TMP_PREFIX)
        if port:
            self.port = port   # (a port asked for on purpose: the checks of a busy port)
        else:
            sk = socket.socket(); sk.bind(("127.0.0.1", 0)); self.port = sk.getsockname()[1]; sk.close()
        e = dict(os.environ, SCRIPTORIUM_DATA_DIR=self.lib, SCRIPTORIUM_CLASSES=CLASSES, **dict({"SCRIPTORIUM_CHECKS": "1"}, **(env or {})))
        self.proc = subprocess.Popen([starter(HOME), "--port", str(self.port), "--no-open"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env=e)
        self.lines = []
        while True:
            line = self.proc.stdout.readline()
            if not line:
                raise RuntimeError("the server did not start: " + "".join(self.lines)[-800:])
            self.lines.append(line)
            m = re.search(r":(\d+)/\?t=([\w-]+)", line)
            if m:   # (the port the server really took, from its link: it falls back to any free one when the one asked for is taken; review 2026-12-09 #32)
                self.port, self.token = int(m.group(1)), m.group(2)
                self.link = line.strip()
                break
        atexit.register(self.stop)

    def stop(self):
        end(self.proc)

    def req(self, method, path, body=None, headers=None, cookie=True, host=None):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=20)
        h = dict(headers or {})
        if cookie:
            h["Cookie"] = f"tl{self.port}=" + self.token   # (the cookie is named after the port: review 2026-12-09 mac/web #16)
        if host:
            h["Host"] = host
        if isinstance(body, (dict, list)):
            body = json.dumps(body)
        if method == "POST":
            h.setdefault("X-TL", "1")
        c.request(method, path, body=body.encode("utf-8") if isinstance(body, str) else body, headers=h)
        r = c.getresponse()
        data = r.read()
        c.close()
        return r.status, {k.lower(): v for k, v in r.getheaders()}, data

    def get(self, path, **k):
        return self.req("GET", path, **k)

    def shelf(self, m):
        return shelf(self.req, m)

    def versions(self, folder, path):
        return json.loads(self.get(f"/api/stories/{urllib.parse.quote(folder)}/history/{path}")[2] or b"{}").get("versions", [])

    def post(self, path, body, **k):
        st, hd, data = self.req("POST", path, body, **k)
        try:
            return st, json.loads(data.decode("utf-8"))
        except ValueError:
            return st, data.decode("utf-8", "replace")


SHELF = {"new": ("POST", ""), "rename": ("PUT", ""), "duplicate": ("POST", "/copy"), "delete": ("DELETE", "")}


def shelf(req, m):
    """What the stories screen asks: {type, folder, title, demo} sent to its address; answers (status, answer)."""
    how, end = SHELF[m["type"]]
    at = "/" + urllib.parse.quote(m["folder"], safe="") if "folder" in m else ""
    r = req(how, "/api/stories" + at + end, json.dumps({k: v for k, v in m.items() if k not in ("type", "folder")}), {"X-TL": "1"})
    try:
        return r[0], json.loads(r[2] or b"{}")
    except ValueError:
        return r[0], {}


def stop(p):
    """A server started directly is stopped, whatever happened (review 2026-12-09 #31)."""
    end(p)


def build():
    r = subprocess.run([starter(HOME), "--build-only"], capture_output=True, text=True, env=dict(os.environ, SCRIPTORIUM_CLASSES=CLASSES))
    if r.returncode != 0:
        sys.exit("The Java did not build:\n" + r.stdout + r.stderr)


def stories_listed(s):
    st, _, body = s.get("/")
    m = re.search(rb"window.__LIB=(.*?);window.__TL_SERVER", body)
    return json.loads(m.group(1)) if st == 200 and m else {}


def source_files():
    """The files whose changes the tests cover (not built output, user data or media), relative to the Scriptorium folder."""
    out = []
    for top in ("src", "static", "user-additional-features"):
        for d, dirs, files in os.walk(f"{HOME}/{top}"):
            dirs[:] = [x for x in dirs if x not in ("__pycache__", "user-data", "img", "video", "icons")]
            for n in files:
                if not n.startswith(".") and not n.endswith((".pyc", ".png", ".webp", ".mp4", ".jpg")):
                    out.append(inside(os.path.join(d, n), HOME))
    for n in ("run.sh", "run.bat", "start.bat"):
        out.append(n)
    return sorted(out)


def fingerprints():
    return {f: hashlib.sha256(open(os.path.join(HOME, f), "rb").read()).hexdigest() for f in source_files()}


def load(path, default):
    try:
        return json.load(open(path, encoding="utf-8"))
    except (OSError, ValueError):
        return default

def sweep():
    """Tests clean up after themselves: old scratch folders from earlier runs go first."""
    gone = 0
    for d in glob.glob(os.path.join(tempfile.gettempdir(), TMP_PREFIX + "*")):
        if time.time() - os.path.getmtime(d) > 600:
            subprocess.run(["chmod", "-R", "u+rwx", d], capture_output=True)   # (a folder a test made unreadable can still go)
            shutil.rmtree(d, ignore_errors=True)
            gone += 1
    if gone:
        print(f"(cleared {gone} scratch folders left by earlier runs)")

