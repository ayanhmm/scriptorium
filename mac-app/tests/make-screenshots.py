#!/usr/bin/env python3
"""Retakes the pictures in docs/screenshots/ from the invented story in tests/fixtures (never from your own stories).

    python3 mac-app/src/build.py && python3 mac-app/tests/make-screenshots.py

The story screens come from tests/shots/story.js (one step per picture, numbered like the files), the stories screen and the
new-story window from a temporary library. Pictures are scaled to 1500 px wide.
"""
import glob, json, os, shutil, subprocess, sys, tempfile, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = glob.glob(f"{glob.glob(ROOT + '/*.app')[0]}/Contents/MacOS/*")[0]
OUT = f"{ROOT}/docs/screenshots"
FIX = f"{ROOT}/tests/fixtures/salt-road.json"


def run(args, script, prefix):
    r = subprocess.run([APP] + args + ["--test-script", script, "--size", "1200x750", "--snapshot", prefix], capture_output=True, text=True, timeout=180)
    return r.stdout


def put(src, name):
    shutil.copy(src, f"{OUT}/{name}.png")
    subprocess.run(["sips", "--resampleWidth", "1500", f"{OUT}/{name}.png"], capture_output=True)


def main():
    tmp = tempfile.mkdtemp(prefix="scriptorium-shots-")
    try:
        os.makedirs(OUT, exist_ok=True)
        for f in glob.glob(f"{OUT}/*.png"):
            os.remove(f)
        # 1. the story screens
        os.makedirs(f"{tmp}/story")
        shutil.copy(FIX, f"{tmp}/story/data.json")
        out = run(["--data-dir", f"{tmp}/story"], f"{ROOT}/tests/shots/story.js", f"{tmp}/s")
        if "FAIL" in out:
            print([l for l in out.splitlines() if "FAIL" in l or "TEST SCRIPT" in l])
        for f in sorted(glob.glob(f"{tmp}/s-[0-9]*.png")):
            put(f, os.path.basename(f)[2:-4])
        # the whole chart on a fresh copy (also with every scene as its own column), for the guide and the web page
        os.makedirs(f"{tmp}/chart")
        shutil.copy(FIX, f"{tmp}/chart/data.json")
        run(["--data-dir", f"{tmp}/chart"], f"{ROOT}/tests/shots/chart.js", f"{tmp}/c")
        for f in sorted(glob.glob(f"{tmp}/c-[0-9]*.png")):
            put(f, os.path.basename(f)[2:-4])
        # 2. the stories screen: three stories at different ages
        lib = f"{tmp}/lib"
        for folder, title, src in (("the-salt-road", "The Salt Road", FIX), ("harbour-notes", "Harbour Notes", f"{ROOT}/src/demo-story.json"), ("a-quiet-ending", "A Quiet Ending", None)):
            os.makedirs(f"{lib}/{folder}")
            d = json.load(open(src, encoding="utf-8")) if src else {"version": 4, "meta": {"nextId": 1, "saved": "", "id": "", "rev": "", "source": ""}, "groups": [], "places": [], "entities": [], "weapons": [], "moments": [], "keys": [], "wkeys": [], "filters": []}
            d["meta"]["title"] = title
            json.dump(d, open(f"{lib}/{folder}/data.json", "w", encoding="utf-8"), ensure_ascii=False)
        now = time.time()
        for folder, age in (("the-salt-road", 3 * 3600), ("harbour-notes", 2 * 86400), ("a-quiet-ending", 9 * 86400)):
            os.utime(f"{lib}/{folder}/data.json", (now - age, now - age))
        run(["--library", lib], f"{ROOT}/tests/shots/home.js", f"{tmp}/h")
        put(f"{tmp}/h-final.png", "19-stories")
        # 3. the new-story window on an empty library
        os.makedirs(f"{tmp}/empty")
        run(["--library", f"{tmp}/empty"], f"{ROOT}/tests/shots/newstory.js", f"{tmp}/n")
        put(f"{tmp}/n-final.png", "20-new-story")
        print("Retook", len(glob.glob(f"{OUT}/*.png")), "pictures in docs/screenshots/")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
