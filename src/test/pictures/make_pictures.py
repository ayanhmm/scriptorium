#!/usr/bin/env python3
"""Takes the pictures of the guide and the intro page again, and records the intro page's clips, from the app as it is now.

    python3 src/test/pictures/make_pictures.py                 everything (about 2 minutes)
    python3 src/test/pictures/make_pictures.py stills [name …]  the pictures (docs/guide/pictures/, static/img/), or only these steps of shots.js
    python3 src/test/pictures/make_pictures.py clips [name …]   the clips (static/video/), or only these

They show an invented story (demo.py) on a scratch folder and port, never a story of yours. Needs Google Chrome, Node 22, cwebp and ffmpeg.
"""
import json, os, re, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
sys.path.insert(0, HERE)
import demo   # noqa: E402

CHROME = os.environ.get("SCRIPTORIUM_CHROME") or "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


def take(script, only):
    tmp = tempfile.mkdtemp(prefix="scriptorium-pictures-")
    proc = None
    try:
        demo.library(f"{tmp}/stories", script == "clips")
        os.makedirs(f"{tmp}/home")
        env = dict(os.environ, SCRIPTORIUM_DATA_DIR=f"{tmp}/stories", SCRIPTORIUM_WRITER="Asha", HOME=f"{tmp}/home", SCRIPTORIUM_CLASSES=f"{tmp}/classes")
        proc = subprocess.Popen([f"{ROOT}/run.sh", "--port", "0", "--no-open"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env=env)
        found = None
        for line in proc.stdout:
            found = re.search(r":(\d+)/\?t=([\w-]+)", line)
            if found:
                break
        if not found:
            print("the app did not start")
            return 1
        job = {"chrome": CHROME, "origin": f"http://127.0.0.1:{found.group(1)}", "token": found.group(2), "only": only or None,
               "guide": f"{ROOT}/docs/guide/pictures", "img": f"{ROOT}/static/img", "video": f"{ROOT}/static/video"}
        with open(f"{tmp}/job.json", "w") as f:
            json.dump(job, f)
        return subprocess.run(["node", f"{HERE}/{script}.js", f"{tmp}/job.json"], timeout=600).returncode
    finally:
        if proc:
            proc.terminate()
            proc.wait(10)
        shutil.rmtree(tmp, ignore_errors=True)


def main(args):
    kind, only = (args[0], args[1:]) if args else ("", [])
    if kind not in ("", "stills", "clips"):
        print(__doc__)
        return 2
    scripts = [s for s, k in (("shots", "stills"), ("clips", "clips")) if kind in ("", k)]
    with ThreadPoolExecutor(len(scripts)) as side_by_side:   # each has an app and a Chrome of its own
        return max(side_by_side.map(lambda s: take(s, only), scripts))


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
