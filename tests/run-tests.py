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


def setup_stale_copy(tmp):   # what older versions left in a story folder: an automatic read-only copy
    write_json(f"{tmp}/story/data.json", story())
    open(f"{tmp}/story/story.html", "w", encoding="utf-8").write("<html>an old automatic copy</html>")
    open(f"{tmp}/story/timeline.html", "w", encoding="utf-8").write("<html>an older one</html>")


def verify_viewcopy(tmp):
    import glob as g
    files = g.glob(f"{tmp}/story/test-export-*-viewable-*.html")
    html = open(files[0], encoding="utf-8").read() if files else ""
    swift = open(f"{ROOT}/app-src/main.swift", encoding="utf-8").read()
    return {
        "the File menu command makes one viewable copy named after the story": len(files) == 1 and "viewable-copy-test-viewable-" in files[0],
        "the copy is the page with the changed story inside, read-only": "Viewable copy test" in html and "var SERVER = null;" in html and "</html>" in html,
        "a save left no story.html or timeline.html, and removed the old ones": not os.path.exists(f"{tmp}/story/story.html") and not os.path.exists(f"{tmp}/story/timeline.html"),
        "the save changed the title, so it wrote the story's card (version, folder, title, chapters)": (lambda c: c == {"v": 1, "folder": "story", "title": "Viewable copy test", "chapters": 8})(json.load(open(f"{tmp}/story/card.json", encoding="utf-8")) if os.path.exists(f"{tmp}/story/card.json") else {}),
        "the save itself reached data.json": json.load(open(f"{tmp}/story/data.json", encoding="utf-8"))["meta"]["title"] == "Viewable copy test",
        "the Mac File menu has the item, and the page has no button for it": 'add(m, "Export a Viewable Application Copy…"' in swift and 'id="viewable"' not in open(f"{ROOT}/app-src/template.html", encoding="utf-8").read(),
    }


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


def setup_two_libraries(tmp):   # two folders of stories, the way the Mac app can keep them
    write_json(f"{tmp}/lib/harbour-notes/data.json", story("Harbour Notes"))
    write_json(f"{tmp}/lib2/far-island/data.json", story("Far Island"))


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


def setup_cards(tmp):   # three stories: no card yet; a card that is right (carrying a title only the card knows); a card that names another folder (as if copied in by hand)
    for name, title in (("alpha", "Alpha"), ("bravo", "Bravo"), ("charlie", "Charlie")):
        write_json(f"{tmp}/lib/{name}/data.json", story(title))
    write_json(f"{tmp}/lib/bravo/card.json", {"v": 1, "folder": "bravo", "title": "Bravo from the card", "chapters": 8})
    write_json(f"{tmp}/lib/charlie/card.json", {"v": 1, "folder": "elsewhere", "title": "Charlie stale", "chapters": 99})


def verify_cards(tmp):
    def card(n):
        try:
            return json.load(open(f"{tmp}/lib/{n}/card.json", encoding="utf-8"))
        except (OSError, ValueError):
            return {}
    a, b, c = card("alpha"), card("bravo"), card("charlie")
    return {
        "a story with no card gets one: version, folder, title, number of chapters, nothing else": sorted(a) == ["chapters", "folder", "title", "v"] and a.get("folder") == "alpha" and a.get("title") == "Alpha" and a.get("chapters") == 8,
        "a card that is right is left as it was": b == {"v": 1, "folder": "bravo", "title": "Bravo from the card", "chapters": 8},
        "a card that names another folder is rewritten from the story": c == {"v": 1, "folder": "charlie", "title": "Charlie", "chapters": 8},
        "the story files themselves were not changed by listing": json.load(open(f"{tmp}/lib/bravo/data.json", encoding="utf-8"))["meta"]["title"] == "Bravo",
    }


def verify_savebtn(tmp):
    d = json.load(open(f"{tmp}/story/data.json", encoding="utf-8"))
    swift = open(f"{ROOT}/app-src/main.swift", encoding="utf-8").read()
    return {
        "what was saved with the Save button is on disk": d["meta"]["title"] == "First change",
        "a change that was not saved is not on disk, however long the page waited": d["meta"]["title"] != "Second change, never saved",
        "the Mac File menu has Save (cmd-S), and leaving or quitting with unsaved changes asks first": 'add(m, "Save", #selector(menuSave), "s"' in swift and "func askToSave" in swift and "func whenSettled" in swift and "Don't Save" in swift,
    }


def verify_restore(tmp):
    kept = [n for n in os.listdir(f"{tmp}/story/backups") if "before-restore" in n]
    now = json.load(open(f"{tmp}/story/data.json", encoding="utf-8"))
    return {
        "the version you had is kept before restoring": len(kept) == 1 and json.load(open(f"{tmp}/story/backups/{kept[0]}", encoding="utf-8"))["meta"]["title"] == "The Salt Road",
        "data.json is the restored version": now["meta"]["title"] == "Old Version",
    }


def verify_multi(tmp):
    def title(p):
        try:
            return json.load(open(p, encoding="utf-8"))["meta"]["title"]
        except OSError:
            return None
    return {
        "the story made in the third folder is on disk there": title(f"{tmp}/lib3/third-tale/data.json") == "Third Tale",
        "the rename reached the other folder's file": title(f"{tmp}/lib2/far-island/data.json") == "Far Isle",
        "the copy is in the first folder, beside the original": title(f"{tmp}/lib/harbour-notes-copy/data.json") == "Harbour Notes copy",
        "removing a folder deleted nothing inside it": os.path.isfile(f"{tmp}/lib2/far-island/data.json") and os.path.isfile(f"{tmp}/lib3/third-tale/data.json"),
    }


def verify_new(tmp):
    f = folders(tmp)
    return {"two stories were created": sorted(f) == ["blank-tale", "example-tale"]}


TESTS = [
    ("top bar, menus and help", "story", setup_story, ["topbar.js"], None),
    ("filters and cast dropdowns", "story", setup_story, ["filters_cast.js"], None),
    ("writing desk and entire script", "story", setup_story, ["writing.js"], None),
    ("one order for the chart, the scenes board and the writing desk", "story", setup_split, ["order.js"], None),
    ("saving only when the Save button is pressed", "story", setup_story, ["savebtn.js"], verify_savebtn),
    ("legend and help only on the chart", "story", setup_story, ["legend.js"], None),
    ("viewable application copy (File menu), no automatic story.html", "story", setup_stale_copy, ["viewcopy.js"], verify_viewcopy),
    ("pictures: captions first, fetched on Fetch image", "story", setup_story, ["pictures.js"], None),
    ("split scene wise (chart)", "story", setup_split, ["split.js"], None),
    ("old column name is upgraded", "story", setup_old_column, ["migration.js"], None),
    ("restore a previous version", "story", setup_restore, ["restore1.js", "restore2.js"], verify_restore),
    ("stories screen cards come from card.json", "lib", setup_cards, ["cards.js"], verify_cards),
    ("stories screen", "lib", setup_library, [f"stories{i}.js" for i in range(1, 7)], verify_library),
    ("several folders (Mac app)", "multi", setup_two_libraries, [f"multi{i}.js" for i in range(1, 9)], verify_multi),
    ("new story and examples", "lib", setup_empty_library, [f"newstory{i}.js" for i in range(1, 5)], verify_new),
]


def run_app(tmp, kind, scripts):
    args = ["--data-dir", f"{tmp}/story"] if kind == "story" else ["--library", f"{tmp}/lib"] + (["--extra-library", f"{tmp}/lib2"] if kind == "multi" else [])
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
        out = f"{tmp}/viewable"
        run = subprocess.run([sys.executable, tool, "--viewable", out], capture_output=True, text=True, env=env)
        plain = subprocess.run([sys.executable, tool], capture_output=True, text=True, env=env)
        return {
            "--list shows each story": [l.split("\t")[0] for l in lst] == ["harbour-notes", "the-salt-road"] and "Harbour Notes" in "\n".join(lst),
            "--viewable writes one viewable copy per story, into the folder asked for": run.returncode == 0 and sorted(os.listdir(out)) == ["harbour-notes-viewable.html", "the-salt-road-viewable.html"],
            "a viewable copy has the story in it and is read-only (no server settings)": (lambda t: "Silver compass" in t and "var SERVER = null;" in t)(open(f"{out}/the-salt-road-viewable.html", encoding="utf-8").read()),
            "nothing is written into the story folders by the tool unless asked": plain.returncode == 0 and not any(os.path.exists(f"{lib}/{s}/story.html") for s in ("harbour-notes", "the-salt-road")),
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
        def put_card(path, v):
            with open(path, "w", encoding="utf-8") as f:
                f.write(v if isinstance(v, str) else json.dumps(v))
        cardp = f"{lib}/the-salt-road/card.json"
        card = json.load(open(cardp, encoding="utf-8")) if os.path.exists(cardp) else {}
        ck["listing writes a small card.json: version, folder, title, number of chapters, and nothing else"] = sorted(card) == ["chapters", "folder", "title", "v"] and card.get("v") == 1 and card.get("folder") == "the-salt-road" and card.get("title") == "The Salt Road" and card.get("chapters") == 8
        put_card(cardp, dict(card, title="From the card"))
        ck["the card is trusted: the stories screen does not open the story to draw its card"] = b"From the card" in req("GET", "/")[2]
        put_card(cardp, dict(card, folder="another-story", title="A copied card"))
        st, _, body = req("GET", "/")
        ck["a card that names another folder (a story copied by hand) is ignored and made again"] = b"A copied card" not in body and b"The Salt Road" in body and json.load(open(cardp, encoding="utf-8")).get("folder") == "the-salt-road"
        put_card(cardp, "not json {")
        ck["a damaged card is treated as missing and made again"] = b"The Salt Road" in req("GET", "/")[2] and json.load(open(cardp, encoding="utf-8")).get("v") == 1
        os.remove(cardp)
        ck["a missing card is made again"] = b"The Salt Road" in req("GET", "/")[2] and os.path.exists(cardp)
        ck["the page's story list carries no counts of characters, scenes or words"] = b'"characters"' not in req("GET", "/")[2].split(b"__LIB")[0] and not re.search(rb'"(characters|scenes|words)":\s*\d', req("GET", "/")[2].split(b"window.__LIB")[-1].split(b"</script>")[0])
        ck["another host name is refused"] = req("GET", "/", host="evil.example")[0] == 403
        st, _, body = req("GET", "/story/the-salt-road")
        page = body.decode("utf-8", "replace")
        ck["a story opens in the editor page, with no stamp in its settings"] = st == 200 and "Silver compass" in page and "var SERVER = {" in page and '"stamp"' not in page
        stf, hdf, bodyf = req("GET", "/favicon.png", cookie=False)
        ck["the browser tab gets the app icon (served without the secret: it is only a picture)"] = stf == 200 and bodyf[:4] == b"\x89PNG" and "image/png" in str(hdf)
        ck["the stories screen and the editor page both point to the icon"] = b'href="/favicon.png"' in req("GET", "/")[2] and 'href="/favicon.png"' in page
        ck["a story that does not exist is a 404"] = req("GET", "/story/nope")[0] == 404 and req("GET", "/story/..%2F..%2Fetc")[0] == 404
        d = story("Edited In The Browser")
        text = json.dumps(d)
        ck["saving needs the page's own header"] = req("POST", "/api/save/the-salt-road", text)[0] == 403
        ck["saving needs the cookie"] = req("POST", "/api/save/the-salt-road", text, {"X-TL": "1"}, cookie=False)[0] == 403
        st, _, body = req("POST", "/api/save/the-salt-road", text, {"X-TL": "1"})
        ans = json.loads(body or b"{}")
        on_disk = json.load(open(f"{lib}/the-salt-road/data.json", encoding="utf-8"))
        ck["a save is written to the story's file, and its answer carries no stamp"] = st == 200 and ans.get("ok") and "stamp" not in ans and on_disk["meta"]["title"] == "Edited In The Browser"
        ck["after a save the stories screen shows the new title (the old card no longer matches)"] = b"Edited In The Browser" in req("GET", "/")[2]
        ck["a backup of the old version is kept"] = len(os.listdir(f"{lib}/the-salt-road/backups")) == 1
        ck["a save writes no story.html, and removes an old one"] = not os.path.exists(f"{lib}/the-salt-road/story.html")
        st, _, vbody = req("POST", "/api/viewable/the-salt-road", text, {"X-TL": "1"})
        ck["a viewable copy is made from what the page sends: the story inside, no server settings, nothing written to the folder"] = st == 200 and b"Edited In The Browser" in vbody and not os.path.exists(f"{lib}/the-salt-road/story.html")
        ck["a viewable copy needs the page's own header, a real story and a real story folder"] = req("POST", "/api/viewable/the-salt-road", text)[0] == 403 and req("POST", "/api/viewable/the-salt-road", "[1]", {"X-TL": "1"})[0] == 400 and req("POST", "/api/viewable/nope", text, {"X-TL": "1"})[0] == 400
        st, _, body = req("POST", "/api/save/the-salt-road", text, {"X-TL": "1"})
        ck["there is no check for a change made elsewhere: a second save of the same story also works (the last save wins)"] = st == 200
        ck["a save that changes the title rewrites the card"] = json.load(open(cardp, encoding="utf-8")).get("title") == "Edited In The Browser"
        put_card(cardp, dict(json.load(open(cardp, encoding="utf-8")), marker="untouched"))
        st, _, body = req("POST", "/api/save/the-salt-road", text, {"X-TL": "1"})
        ck["a following save works"] = st == 200
        ck["a save that changes neither the title nor the number of chapters leaves the card alone"] = json.load(open(cardp, encoding="utf-8")).get("marker") == "untouched"
        st, _, body = req("POST", "/api/save/the-salt-road", "not json", {"X-TL": "1"})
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


def web_checks():
    """The static web version: the folder store against a fake folder (Node), and the files the build makes."""
    found = {}
    try:
        r = subprocess.run(["node", f"{ROOT}/tests/webstore-test.js"], capture_output=True, text=True, timeout=120)
        out = r.stdout.strip().splitlines()[-1] if r.stdout.strip() else ""
        found.update(json.loads(out)["checks"] if out.startswith("{") else {"the folder store ran (" + (out or r.stderr.strip()[:80]) + ")": False})
    except (OSError, ValueError, subprocess.TimeoutExpired) as e:
        found["the folder store ran (" + str(e)[:60] + ")"] = False
    web = f"{ROOT}/web"
    page = open(f"{web}/story-page.html", encoding="utf-8").read() if os.path.exists(f"{web}/story-page.html") else ""
    shell = open(f"{web}/choose-story.html", encoding="utf-8").read() if os.path.exists(f"{web}/choose-story.html") else ""
    found["the web folder has the shell, stores, config, pages and example story"] = all(os.path.isfile(f"{web}/{n}") for n in ("index.html", "choose-story.html", "privacy.html", "homepage.html", "webstore.js", "webdrive.js", "config.js", "story-page.html", "home-page.html", "demo-story.json"))
    found["the story page has each placeholder the shell fills in exactly once"] = page.count("__SERVER__") == 1 and page.count("__DATA__") == 1 and page.count('<script id="data"') == 1
    hdr = open(f"{web}/_headers", encoding="utf-8").read() if os.path.exists(f"{web}/_headers") else ""
    found["the hosting headers are there, safe for Google sign-in (no opener policy that would block its window)"] = "X-Content-Type-Options: nosniff" in hdr and "Strict-Transport-Security" in hdr and not re.search(r"^\s*Cross-Origin-Opener-Policy", hdr, re.M)
    found["a 404 page is there and leads back to the app"] = os.path.isfile(f"{web}/404.html") and 'href="/choose-story"' in open(f"{web}/404.html", encoding="utf-8").read()
    found["the web pages carry the icon: tab icon and home-screen icon, on the shell, the stories screen and the story page"] = shell.count('href="favicon.png"') == 3 and shell.count('apple-touch-icon.png') == 3 and all(os.path.isfile(f"{web}/{n}") and os.path.getsize(f"{web}/{n}") > 1000 for n in ("favicon.png", "apple-touch-icon.png", "icon-192.png", "icon-512.png"))
    found["the stories page has the slot the shell fills in"] = open(f"{web}/home-page.html", encoding="utf-8").read().count("<!--__BOOT__-->") == 1 if os.path.exists(f"{web}/home-page.html") else False
    def text(n):
        return open(f"{web}/{n}", encoding="utf-8").read() if os.path.exists(f"{web}/{n}") else ""
    others = shell + text("webstore.js") + text("home-page.html") + text("story-page.html") 
    found["the web version contacts no other site, unless Google Drive is asked for"] = bool(shell) and not re.search(r"https?://(?!www\.w3\.org)", others)
    drive = text("webdrive.js")
    found["the Drive code has no address written into it except the name of its one narrow permission: Google's addresses come from the settings"] = bool(drive) and re.findall(r"https?://[^'\" )]+", drive) == ["https://www.googleapis.com/auth/drive.file"] and "gsi/client" not in drive + text("webstore.js")
    found["the Drive code asks only for the narrow drive.file permission"] = drive.count("auth/drive") == 1 and "auth/drive.file" in drive and "auth/drive'" not in drive
    sp = text("story-page.html")
    found["each view has its own address in the browser (?view=...), with Back and Forward following it"] = all(k in sp for k in ("history.pushState", "'popstate'", "applyViewAddress", "VIEW_KEYS", "if (!SERVER || NAV) return"))
    found["the browser versions save only on request: a Save button and cmd-S, a warning before leaving, no timer, no save when the tab is hidden"] = 'id="saveBtn"' in sp and "saveTimer = setTimeout" not in sp and "visibilitychange" not in sp and "setTimeout(saveToApp" not in sp and "'beforeunload', function (ev) { if (dirty) { ev.preventDefault()" in sp and "saveNow(); } });" in sp
    found["the shell and the viewable copy ask the server again for the pages they load, so a rebuilt page is never an old copy from the browser's cache"] = "{ cache: 'no-cache' }" in shell and "{ cache: 'no-cache' }" in text("webstore.js") and 'send_header("Cache-Control", "no-cache")' in open(f"{ROOT}/app-src/serve-web.py", encoding="utf-8").read()
    found["the browser versions' File menu offers the viewable application copy, and nothing writes story.html"] = "Export a Viewable Application Copy…" in sp and "exportView" in sp and "'story.html', html" not in text("webstore.js") and not re.search(r"write\([^)]*'story\.html'", text("webstore.js"))
    landing, privacy = text("index.html"), text("privacy.html")
    def routes(t):
        return re.findall(r'data-route="([\w-]+)"', t)
    hp, pp = routes(landing), routes(privacy)
    found["every section of the front page and the privacy page has its own address, a real file: /homepage/<section>, /privacy/<section>"] = len(hp) >= 10 and len(pp) >= 8 and all(os.path.isfile(f"{web}/homepage/{r}.html") for r in hp) and all(os.path.isfile(f"{web}/privacy/{r}.html") for r in pp) and os.path.isfile(f"{web}/homepage.html") and sorted(os.listdir(f"{web}/homepage")) == sorted(r + ".html" for r in hp) and sorted(os.listdir(f"{web}/privacy")) == sorted(r + ".html" for r in pp)
    found["each section address is the same page, kept out of search so the page is listed once, and it finds its section by its own address"] = all(text(f"homepage/{r}.html").replace('<meta name="robots" content="noindex">\n', "") == landing for r in hp[:3]) and all('name="robots" content="noindex"' in text(f"privacy/{r}.html") for r in pp[:3]) and "PAGE = 'homepage'" in landing and "PAGE = 'privacy'" in privacy
    found["the pages use addresses that work at any depth: no relative file path in the front page, the privacy page or the 404 page"] = not any(re.search(r'(?:src|href|poster)="(?!/|https?:|#|mailto:|data:)[^"]+', t) for t in (landing, privacy, text("404.html")))
    found["the old addresses are gone from the pages (no app.html, privacy.html or #features links)"] = not any(re.search(r'app\.html|privacy\.html|href="#(features|private)"', t) for t in (landing, privacy, text("404.html"), shell, text("home-page.html")))
    found["the stories screen and the shell's screens link back to the homepage"] = 'id="backHome"' in text("home-page.html") and 'Back to the homepage' in shell and "WEB) $('#backHome').hidden = false" in text("home-page.html")
    found["the Mac app has no homepage link (the link is only for the website)"] = 'id="backHome" href="/" hidden' in open(f"{ROOT}/app-src/home.html", encoding="utf-8").read()
    found["config.js is written from settings.txt by the build, and says so"] = "settings.txt" in text("config.js") and all(k in text("config.js") for k in ("googleClientId", "feedbackUrl", "contactEmail", "googleSignInScript", "googleDriveApi", "googleDriveUpload"))
    landing, privacy = text("index.html"), text("privacy.html")
    imgs = re.findall(r'src="/(img/[^"]+)"', landing)
    found["the front page has its pictures: each exists, is light, and has alt text and a size"] = len(imgs) >= 5 and all(os.path.isfile(f"{web}/{i}") and os.path.getsize(f"{web}/{i}") < 250_000 for i in imgs) and all(re.search(r'alt="[^"]{10,}"', t) and 'width="1500"' in t and 'height="937"' in t for t in re.findall(r'<img src="/img/[^>]*>', landing))
    vids = re.findall(r"<video[^>]*>.*?</video>", landing, re.S)
    found["the front page's clips are silent, loop, stay in the page, have a poster and a small file, and load nothing from outside"] = len(vids) == 5 and all(all(k in v for k in (" muted", " loop", " playsinline", 'preload="none"', "aria-label=")) and "autoplay" not in v and not re.search(r'(src|poster)="https?://', v) and all(os.path.isfile(f"{web}/{f}") for f in re.findall(r'(?:src|poster)="/(video/[^"]+)"', v)) for v in vids) and all(os.path.getsize(f"{web}/{f}") < 600_000 for f in re.findall(r'src="/(video/[^"]+\.mp4)"', landing))
    found["each clip has a button to pause or play it"] = landing.count('class="vbtn') == len(vids) and "prefers-reduced-motion" in landing
    found["the front page opens the app and the privacy page, and says what it is"] = 'href="/choose-story"' in landing and 'href="/privacy"' in landing and "<title>Scriptorium" in landing and "Private by design" in landing
    found["the front page loads no outside script, picture or font"] = not re.search(r'(src|href)="https?://', landing) and "webstore.js" not in landing and not re.search(r"@import|fonts\.googleapis", landing)
    found["the privacy page says what is stored, what Google can see, and how to remove it"] = all(k in privacy for k in ("drive.file", "Limited Use", "myaccount.google.com/permissions", "session storage", "no accounts", "Last updated"))
    hosts = set(re.findall(r'href="https?://([^/"]+)', privacy))
    found["the privacy page links only to Google's own policy and permission pages"] = hosts <= {"policies.google.com", "myaccount.google.com", "developers.google.com"} and not re.search(r'<script[^>]+src="https?://', privacy)
    found["the front page and the privacy page carry the tab icon"] = all('href="/favicon.png"' in t for t in (landing, privacy))
    home = text("home-page.html")
    cfgt = text("config.js")
    found["outside addresses are settings (settings.txt), not written into any page or script"] = "feedbackUrl" in cfgt and not re.search(r"(forms\.gle|docs\.google\.com/forms|googleapis\.com/(drive|upload)|accounts\.google\.com/gsi)", landing + privacy + home + shell + text("webstore.js") + text("webdrive.js"))
    found["the front page, the stories screen and the privacy page show feedback only when it is set, and only for an https link"] = all("SCRIPTORIUM_CONFIG.feedbackUrl" in t and r"^https:" in t.replace("\\/", "") for t in (landing, privacy, home)) and 'id="feedback" data-route="feedback" hidden' in landing and 'id="feedback" href="#" target="_blank" rel="noopener noreferrer" hidden' in home and 'id="fb-s" hidden' in privacy and 'src="/config.js"' in landing and 'src="/config.js"' in privacy
    found["the privacy page says what the feedback form collects and where it goes"] = all(k in privacy for k in ("Google Form", "optional", "do not paste your story"))
    import importlib.util
    spec = importlib.util.spec_from_file_location("scriptorium_build", f"{ROOT}/app-src/build.py"); bm = importlib.util.module_from_spec(spec); spec.loader.exec_module(bm)
    with tempfile.TemporaryDirectory() as td:
        f = f"{td}/settings.txt"
        open(f, "w", encoding="utf-8").write("# a note\n\ngoogleClientId = 12-ab.apps.googleusercontent.com\nfeedbackUrl = https://example.org/form?a=1&b=2\ncontactEmail = not an email\nunknownThing = 1\ngoogleDriveApi = http://insecure.example/\nthis line has no equals\n")
        cfg, notes = bm.read_settings(f)
        js = bm.config_js({**cfg, "feedbackUrl": 'https://x.test/</script>"'})
        found["settings.txt is read: notes and blanks skipped, good values kept, bad or unknown lines ignored with a note"] = cfg["googleClientId"] == "12-ab.apps.googleusercontent.com" and cfg["feedbackUrl"] == "https://example.org/form?a=1&b=2" and cfg["contactEmail"] == "" and cfg["googleDriveApi"] == "" and len(notes) == 4
        found["the settings are written out safely (quotes escaped, no script tag can close early)"] = "</script>" not in js and js.count("window.SCRIPTORIUM_CONFIG") == 1
        found["a missing settings.txt is made from the template"] = (lambda p: (bm.read_settings(p), os.path.exists(p))[1])(f"{td}/new.txt")
    return found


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
    if not pick or "web" in pick:
        found = web_checks(); bad = [k for k, v in found.items() if not v]
        total += len(found); failed += len(bad)
        print(("PASS " if not bad else "FAIL ") + f"web version, folder on device  ({len(found)} checks)")
        for b in bad:
            print("     ✗ " + b)
    print(f"\n{total - failed} of {total} checks passed" + ("" if not failed else f", {failed} failed"))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
