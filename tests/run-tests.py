#!/usr/bin/env python3
"""Runs the app's checks. Build the app first:  python3 app-src/build.py

    python3 tests/run-tests.py            run everything
    python3 tests/run-tests.py -k stories run only the tests whose name contains "stories"
    python3 tests/run-tests.py --keep     keep the temporary folders (their paths are printed)

Each test opens the real app in its hidden test mode on a COPY of a small invented story (tests/fixtures/salt-road.json),
runs the scripts in tests/scripts/ inside the page, and reads back what they found. Your own stories in user-data/ are never touched.
"""
import copy, glob, json, os, re, shutil, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPTS = f"{ROOT}/tests/scripts"
FIXTURE = json.load(open(f"{ROOT}/tests/fixtures/salt-road.json", encoding="utf-8"))
APPS = sorted(glob.glob(f"{ROOT}/*.app"))
APP = (glob.glob(f"{APPS[0]}/Contents/MacOS/*") or [None])[0] if APPS else None


def story(title=None, mutate=None):
    d = copy.deepcopy(FIXTURE)
    if title:
        d["meta"]["title"] = title
    if mutate:
        mutate(d)
    return d


def write_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False)


# ---- setups: how the temporary folder is laid out before the app starts -----------------------------------------------
def setup_story(tmp):
    write_json(f"{tmp}/story/data.json", story())


def setup_split(tmp):   # chapter 1's second scene happens long after the others, so time order and reading order differ
    def late(d):
        for sc in d["details"]["episode:m1"]["scenes"].values():
            sc[1]["t"] = 5
    write_json(f"{tmp}/story/data.json", story(mutate=late))


def setup_old_column(tmp):
    def old(d):
        d["tabsRev"] = 11
        for t in d["tabs"]["episode"]:
            if t["type"] == "foreshadow":
                t["label"] = "Foreshadowing"
    write_json(f"{tmp}/story/data.json", story(mutate=old))


def setup_restore(tmp):
    write_json(f"{tmp}/story/data.json", story())
    write_json(f"{tmp}/story/backups/data-20260101-120000.json", story("Old Version", lambda d: d["entities"].pop()))
    write_json(f"{tmp}/story/backups/data-before-reset-20250101-000000.json", {"version": 2, "entities": []})   # an old format: must not be offered


def setup_library(tmp):   # the layout of earlier versions (one story directly in user-data/) plus a story folder of its own
    write_json(f"{tmp}/lib/data.json", story())
    write_json(f"{tmp}/lib/backups/data-20260101-000000.json", story())
    write_json(f"{tmp}/lib/harbour-notes/data.json", story("Harbour Notes"))


def setup_empty_library(tmp):
    os.makedirs(f"{tmp}/lib")


# ---- verifications of what ended up on disk ---------------------------------------------------------------------------
def folders(tmp):
    return sorted(d for d in os.listdir(f"{tmp}/lib") if os.path.isfile(f"{tmp}/lib/{d}/data.json"))


def verify_library(tmp):
    f = folders(tmp)
    return {
        "the old single story was moved into a folder of its own": "the-salt-road" in f and not os.path.exists(f"{tmp}/lib/data.json") and not os.path.exists(f"{tmp}/lib/backups"),
        "its backups moved with it": os.path.isdir(f"{tmp}/lib/the-salt-road/backups"),
        "the stories on disk are the ones the list ends with": f == ["fresh-one", "harbour-notes", "the-salt-road"] or sorted(f) == sorted(["harbour-notes", "the-salt-road", "fresh-one"]),
        "the renamed story's title is in its file": json.load(open(f"{tmp}/lib/fresh-one/data.json", encoding="utf-8"))["meta"]["title"] == "Renamed",
        "the deleted copy is gone": not any("copy" in d for d in f),
        "a rename leaves a backup first": any("before-rename" in n for n in os.listdir(f"{tmp}/lib/fresh-one/backups")),
    }


def verify_restore(tmp):
    kept = [n for n in os.listdir(f"{tmp}/story/backups") if "before-restore" in n]
    now = json.load(open(f"{tmp}/story/data.json", encoding="utf-8"))
    return {
        "the version you had is kept before restoring": len(kept) == 1 and json.load(open(f"{tmp}/story/backups/{kept[0]}", encoding="utf-8"))["meta"]["title"] == "The Salt Road",
        "data.json is the restored version": now["meta"]["title"] == "Old Version",
    }


def verify_new(tmp):
    f = folders(tmp)
    return {"two stories were created": sorted(f) == ["blank-tale", "example-tale"]}


TESTS = [
    ("top bar, menus and help", "story", setup_story, ["topbar.js"], None),
    ("filters and cast dropdowns", "story", setup_story, ["filters_cast.js"], None),
    ("writing desk and entire script", "story", setup_story, ["writing.js"], None),
    ("split scene wise (chart)", "story", setup_split, ["split.js"], None),
    ("old column name is upgraded", "story", setup_old_column, ["migration.js"], None),
    ("restore a previous version", "story", setup_restore, ["restore1.js", "restore2.js"], verify_restore),
    ("stories screen", "lib", setup_library, [f"stories{i}.js" for i in range(1, 7)], verify_library),
    ("new story and examples", "lib", setup_empty_library, [f"newstory{i}.js" for i in range(1, 5)], verify_new),
]


def run_app(tmp, kind, scripts):
    args = ["--data-dir", f"{tmp}/story"] if kind == "story" else ["--library", f"{tmp}/lib"]
    cmd = [APP] + args + ["--test-script", ",".join(f"{SCRIPTS}/{s}" for s in scripts), "--size", "1300x800"]
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    except subprocess.TimeoutExpired:
        return {}, "timed out"
    out = r.stdout
    found, problem = {}, None
    for line in out.splitlines():
        if line.startswith("NOTE "):
            try:
                found.update(json.loads(line[5:]))
            except ValueError:
                pass
    i = out.rfind("success(")
    if i >= 0:
        body = out[i + len("success("):].rstrip().rstrip(")")
        try:
            found.update(json.loads(body).get("checks", {}))
        except ValueError:
            pass   # a script that ended by leaving the page returns plain text
    for bad in ("TEST SCRIPT FAILED", "FATAL", "TIMEOUT"):
        if bad in out:
            problem = next(l for l in out.splitlines() if bad in l)
    return found, problem


def python_tool_checks():
    tmp = tempfile.mkdtemp(prefix="scriptorium-test-")
    try:
        lib = f"{tmp}/lib"
        write_json(f"{lib}/the-salt-road/data.json", story())
        write_json(f"{lib}/harbour-notes/data.json", story("Harbour Notes"))
        tool = f"{ROOT}/scriptorium.py"
        env = dict(os.environ, TIMELINE_DATA_DIR=lib)
        lst = subprocess.run([sys.executable, tool, "--list"], capture_output=True, text=True, env=env).stdout.splitlines()
        subprocess.run([sys.executable, tool, "--build"], capture_output=True, text=True, env=env)
        return {
            "--list shows each story": [l.split("\t")[0] for l in lst] == ["harbour-notes", "the-salt-road"] and "Harbour Notes" in "\n".join(lst),
            "--build writes story.html in every story": all(os.path.isfile(f"{lib}/{s}/story.html") for s in ("harbour-notes", "the-salt-road")),
            "the read-only copy has the story in it": "Silver compass" in open(f"{lib}/the-salt-road/story.html", encoding="utf-8").read(),
        }
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def server_checks():
    """The browser version: start `scriptorium.py --serve` on a scratch library and talk to it like a browser would."""
    import base64, http.client, socket, time
    tmp = tempfile.mkdtemp(prefix="scriptorium-test-")
    proc = None
    try:
        lib = f"{tmp}/lib"
        write_json(f"{lib}/the-salt-road/data.json", story())
        os.makedirs(f"{tmp}/home/.Trash")
        s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close()
        env = dict(os.environ, TIMELINE_DATA_DIR=lib, HOME=f"{tmp}/home")
        proc = subprocess.Popen([sys.executable, f"{ROOT}/scriptorium.py", "--serve", "--no-open", "--port", str(port)], stdout=subprocess.PIPE, text=True, env=env)
        line = proc.stdout.readline()
        m = re.search(r"\?t=([\w-]+)", line)
        token = m.group(1) if m else ""
        ck = {}

        def req(method, path, body=None, headers=None, cookie=True, host=None):
            c = http.client.HTTPConnection("127.0.0.1", port, timeout=10)
            h = dict(headers or {})
            if cookie:
                h["Cookie"] = "tl=" + token
            if host:
                h["Host"] = host
            c.request(method, path, body=body, headers=h)
            r = c.getresponse()
            data = r.read()
            return r.status, dict(r.getheaders()), data
        ck["it started and printed a link with a secret"] = bool(token)
        ck["no secret, no access"] = req("GET", "/", cookie=False)[0] == 401
        st, hd, _ = req("GET", "/?t=" + token, cookie=False)
        ck["the link sets a cookie and goes to the stories"] = st == 303 and "tl=" in hd.get("Set-Cookie", "") and "HttpOnly" in hd.get("Set-Cookie", "")
        st, _, body = req("GET", "/")
        ck["the stories screen lists the story"] = st == 200 and b"The Salt Road" in body and b"__LIB" in body
        ck["another host name is refused"] = req("GET", "/", host="evil.example")[0] == 403
        st, _, body = req("GET", "/story/the-salt-road")
        page = body.decode("utf-8", "replace")
        stamp = re.search(r'"stamp": "(\d+)"', page)
        ck["a story opens in the editor page"] = st == 200 and "Silver compass" in page and "var SERVER = {" in page and bool(stamp)
        ck["a story that does not exist is a 404"] = req("GET", "/story/nope")[0] == 404 and req("GET", "/story/..%2F..%2Fetc")[0] == 404
        d = story("Edited In The Browser")
        text = json.dumps(d)
        ck["saving needs the page's own header"] = req("POST", "/api/save/the-salt-road", text)[0] == 403
        ck["saving needs the cookie"] = req("POST", "/api/save/the-salt-road", text, {"X-TL": "1"}, cookie=False)[0] == 403
        st, _, body = req("POST", "/api/save/the-salt-road", text, {"X-TL": "1", "X-TL-Base": stamp.group(1) if stamp else ""})
        ans = json.loads(body or b"{}")
        on_disk = json.load(open(f"{lib}/the-salt-road/data.json", encoding="utf-8"))
        ck["a save is written to the story's file"] = st == 200 and ans.get("ok") and on_disk["meta"]["title"] == "Edited In The Browser"
        ck["a backup of the old version is kept"] = len(os.listdir(f"{lib}/the-salt-road/backups")) == 1
        ck["the read-only copy is refreshed"] = "Edited In The Browser" in open(f"{lib}/the-salt-road/story.html", encoding="utf-8").read()
        st, _, body = req("POST", "/api/save/the-salt-road", text, {"X-TL": "1", "X-TL-Base": stamp.group(1) if stamp else ""})
        ck["a stale page cannot overwrite a newer file"] = st == 409
        st, _, body = req("POST", "/api/save/the-salt-road", text, {"X-TL": "1", "X-TL-Base": ans.get("stamp", "")})
        ck["the next save with the new stamp works"] = st == 200
        st, _, body = req("POST", "/api/save/the-salt-road", "not json", {"X-TL": "1", "X-TL-Base": json.loads(body)["stamp"]})
        ck["rubbish is refused"] = st == 400
        png = base64.b64encode(base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==")).decode()
        st, _, body = req("POST", "/api/image/the-salt-road", json.dumps({"ext": "png", "data": png}), {"X-TL": "1"})
        name = json.loads(body or b"{}").get("name", "")
        st2, hd2, _ = req("GET", f"/img/the-salt-road/{name}")
        ck["a picture can be added and fetched"] = st == 200 and name.endswith(".png") and st2 == 200 and hd2.get("Content-Type") == "image/png"
        ck["pictures cannot reach other files"] = req("GET", "/img/the-salt-road/..%2Fdata.json")[0] == 404 and req("GET", "/img/the-salt-road/data.json")[0] == 404
        api = lambda m: json.loads(req("POST", "/api/library", json.dumps(m), {"X-TL": "1"})[2] or b"{}")
        new = api({"type": "new", "title": "Browser Tale", "demo": True})
        made = json.load(open(f"{lib}/{new['open']}/data.json", encoding="utf-8"))
        ck["a new story can start with the example names"] = made["meta"]["title"] == "Browser Tale" and len(made["entities"]) == 8 and not made["keys"]
        api({"type": "rename", "folder": new["open"], "title": "Renamed Tale"})
        ck["rename changes the title"] = json.load(open(f"{lib}/{new['open']}/data.json", encoding="utf-8"))["meta"]["title"] == "Renamed Tale"
        api({"type": "duplicate", "folder": new["open"]})
        ck["duplicate adds a copy"] = any(os.path.isfile(f"{lib}/{d}/data.json") and json.load(open(f"{lib}/{d}/data.json", encoding="utf-8"))["meta"]["title"] == "Renamed Tale copy" for d in os.listdir(lib))
        api({"type": "delete", "folder": new["open"]})
        ck["delete moves the story to the Trash"] = not os.path.exists(f"{lib}/{new['open']}") and os.path.isdir(f"{tmp}/home/.Trash/{new['open']}")
        return ck
    finally:
        if proc:
            proc.terminate()
        shutil.rmtree(tmp, ignore_errors=True)


def main():
    keep = "--keep" in sys.argv
    pick = sys.argv[sys.argv.index("-k") + 1].lower() if "-k" in sys.argv else ""
    if not APP or not os.path.exists(APP):
        sys.exit("The app is not built yet: run  python3 app-src/build.py")
    failed = total = 0
    for name, kind, setup, scripts, verify in TESTS:
        if pick and pick not in name.lower():
            continue
        tmp = tempfile.mkdtemp(prefix="scriptorium-test-")
        setup(tmp)
        found, problem = run_app(tmp, kind, scripts)
        if verify:
            found.update({"on disk: " + k: v for k, v in verify(tmp).items()})
        bad = [k for k, v in found.items() if not v]
        if problem or not found:
            bad.append(problem or "no results came back")
        total += len(found); failed += len(bad)
        print(("PASS " if not bad else "FAIL ") + f"{name}  ({len(found)} checks)")
        for b in bad:
            print("     ✗ " + b)
        if keep:
            print("     kept: " + tmp)
        else:
            shutil.rmtree(tmp, ignore_errors=True)
    if not pick or "python" in pick:
        if os.path.exists(f"{ROOT}/scriptorium.py"):
            found = python_tool_checks(); bad = [k for k, v in found.items() if not v]
            total += len(found); failed += len(bad)
            print(("PASS " if not bad else "FAIL ") + f"command-line tool  ({len(found)} checks)")
            for b in bad:
                print("     ✗ " + b)
    if (not pick or "browser" in pick) and os.path.exists(f"{ROOT}/scriptorium.py"):
        found = server_checks(); bad = [k for k, v in found.items() if not v]
        total += len(found); failed += len(bad)
        print(("PASS " if not bad else "FAIL ") + f"browser version (local server)  ({len(found)} checks)")
        for b in bad:
            print("     ✗ " + b)
    print(f"\n{total - failed} of {total} checks passed" + ("" if not failed else f", {failed} failed"))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
