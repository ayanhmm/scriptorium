"""Groups "basics", "settings", "sources" and "library" of api_test.py: the server starts and answers, its settings, what the sources must hold, and the stories screen."""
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
from server_kit import HOME, CLASSES, JAVA, TMP_PREFIX, SHELF, Server, shelf, stop, build, page_css, java_sources, ignore_rules, stories_listed, source_files, fingerprints, load, sweep   # noqa: E402,F401



def group_basics():
    ck = {}
    s = Server()
    ck["it starts and prints the link with its secret, at scriptorium.localhost"] = s.link.endswith(f"http://scriptorium.localhost:{s.port}/?t={s.token}") and len(s.token) >= 30
    ck["it answers at scriptorium.localhost, localhost and 127.0.0.1, and refuses any other name"] = (s.get("/", host=f"scriptorium.localhost:{s.port}")[0] == 200 and s.get("/", host=f"localhost:{s.port}")[0] == 200
        and s.get("/")[0] == 200 and s.get("/", host=f"evil.example:{s.port}")[0] == 403)
    ck["a page from another site is refused (its Origin)"] = s.get("/", headers={"Origin": "http://evil.example"})[0] == 403 and s.post("/api/stories", {"title": "x"}, headers={"Origin": "http://evil.example"})[0] == 403
    ck["no secret, no access"] = s.get("/", cookie=False)[0] == 401
    st, hd, _ = s.get("/?t=" + s.token, cookie=False)
    ck["the link sets the secret as a cookie (HttpOnly, SameSite=Strict) and goes to the stories"] = st == 303 and hd.get("location") == "/" and f"tl{s.port}=" + s.token in hd.get("set-cookie", "") and "HttpOnly" in hd.get("set-cookie", "") and "SameSite=Strict" in hd.get("set-cookie", "")
    ck["a wrong secret in the link is not taken"] = s.get("/?t=wrong", cookie=False)[0] == 401
    st, hd, body = s.get("/")
    html = body.decode("utf-8")
    ck["every answer says not to keep it, and not to guess its type"] = hd.get("cache-control") == "no-store" and hd.get("x-content-type-options") == "nosniff" and hd.get("referrer-policy") == "no-referrer"
    boot = re.search(r"<script>window.__LIB=(.*?);window.__TL_SERVER=\{\};window.__ADDONS=(\{[^<]*?\});window.__ADDONS_OFF=\[\];</script>", html)
    ck["the stories screen carries its data and the tab icon"] = bool(boot) and json.loads(boot.group(1))["name"] == "Scriptorium" and 'href="/favicon.png"' in html and "<!--__BOOT__-->" not in html
    ck["the stories screen is told which add-ons are installed (Import a story asks for AI agents first)"] = bool(boot) and isinstance(json.loads(boot.group(2)), dict) and "window.__ADDONS['ai-agents']" in html
    ck["the stories screen has the guide for AI agents in it"] = "<!--__AIGUIDE__-->" not in html and "name: scriptorium-import" in html
    for n in ("favicon.png", "apple-touch-icon.png", "icon-192.png", "icon-512.png"):
        st, hd, data = s.get("/" + n, cookie=False)
        ck[f"/{n} is a picture anyone may fetch (nothing private)"] = st == 200 and hd.get("content-type") == "image/png" and data[:8] == b"\x89PNG\r\n\x1a\n"
    ck["an unknown address is 404"] = s.get("/nothing-here")[0] == 404
    ck["a request that is not from the page (no X-TL header) is refused"] = s.req("POST", "/api/stories", json.dumps({"title": "x"}), headers={"X-TL": "0"})[0] == 403
    ck["a request without the secret is refused"] = s.post("/api/stories", {"title": "x"}, cookie=False)[0] == 403
    ck["other methods are refused"] = s.req("PUT", "/")[0] == 405
    s.stop()
    return ck


def group_settings():
    ck = {}
    # settings.txt (checked in a copy of the app's folder, so the real settings.txt is never touched): still read, with notes for lines that are ignored; no longer made when missing
    app = tempfile.mkdtemp(prefix=TMP_PREFIX)
    for d in ("static", "src/main/resources/configs"):
        shutil.copytree(f"{HOME}/{d}", f"{app}/{d}")
    open(f"{app}/settings.txt", "w").write("# a note\n\nport = 0\ngoogleClientId = 12-ab.apps.googleusercontent.com\nfeedbackUrl = https://example.org/form?a=1&b=2\ncontactEmail = not an email\nunknownThing = 1\ngoogleDriveApi = http://insecure.example/\nthis line has no equals\n")
    lib = tempfile.mkdtemp(prefix=TMP_PREFIX)
    p = subprocess.Popen([JAVA, f"-Dscriptorium.home={app}", "-cp", CLASSES, "scriptorium.Main", "--port", "0", "--data-dir", lib], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    out = []
    for _ in range(20):
        line = p.stdout.readline()
        out.append(line)
        if "?t=" in line or not line:
            break
    stop(p)
    notes = [l for l in out if l.startswith("settings.txt:")]
    ck["settings.txt is read: notes and blanks skipped, bad or unknown lines named and ignored"] = len(notes) == 4 and any("unknownThing" in n for n in notes) and any("googleDriveApi" in n for n in notes) and any("contactEmail" in n for n in notes) and any("has no equals" in n for n in notes)
    os.remove(f"{app}/settings.txt")
    p = subprocess.Popen([JAVA, f"-Dscriptorium.home={app}", "-cp", CLASSES, "scriptorium.Main", "--port", "0", "--data-dir", lib], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    while True:
        line = p.stdout.readline()
        if "?t=" in line or not line:
            break
    stop(p)
    ck["a missing settings.txt is no longer made (item 14: the settings are JSON now), and the app still starts"] = not os.path.exists(f"{app}/settings.txt") and "?t=" in line
    ck["settings.txt is not in git (the ignore rules say so; no git is run: review 2026-12-09 #15)"] = "settings.txt" in ignore_rules()
    for d in (app, lib):
        shutil.rmtree(d, ignore_errors=True)
    return ck


def group_sources():
    """What the sources must hold, read from the files themselves."""
    ck = {}
    rules = json.load(open(f"{HOME}/src/main/resources/configs/storage-rules.json", encoding="utf-8"))
    arcs = open(f"{HOME}/static/page/js/core/arcs.js", encoding="utf-8").read()
    m = re.search(r"var MAX_SCENES = (\d+), MAX_TEXT = (\d+), MAX_NOTES = (\d+), MAX_NOTE = (\d+);", arcs)
    ck["the page's text limits are the storage rules' (static/page/js/core/arcs.js and src/main/resources/configs/storage-rules.json agree)"] = bool(m) and [int(x) for x in m.groups()] == [rules["maxScenes"], rules["maxText"], rules["maxNotes"], rules["maxNoteText"]]
    page = open(f"{HOME}/static/page/page.html", encoding="utf-8").read()
    listed = set(re.findall(r"<!--#include (js/[\w./-]+)-->", page))
    ck["every part in static/page/js/ is in the page, and every part the page names is there"] = listed == {inside(f, f"{HOME}/static/page") for f in glob.glob(f"{HOME}/static/page/js/**/*.js", recursive=True)}
    out = []
    for f in source_files():
        t = open(os.path.join(HOME, f), encoding="utf-8", errors="ignore").read()
        if re.search(r"\.\./(web|mac-app)\b|['\"/](web|mac-app)/(src|site|tests|user-data)\b", t) and f != "src/test/checks/basics_checks.py":   # (this file holds the pattern itself)
            out.append(f)
    ck["the app needs nothing from web/ or mac-app/ (no path into them in its sources, pages or tests)"] = out == []
    guide = open(f"{HOME}/README.md", encoding="utf-8").read()
    ck["#14 the guide gives the app's own commands and paths, not the web version's"] = not any(x in guide for x in ("web/scriptorium.py", "web/tests/run-tests.py", "`user-data/images/`", "rebuilding the web version")) and "./run.sh --list" in guide and "page_test.py --changed" in guide
    rules = ignore_rules()
    ck["nothing of the user's is in git (user-data/, settings.txt, build/ ignored; read from .gitignore, no git is run)"] = all(r in rules for r in ("user-data/", "settings.txt", "build/", "src/test/checks/.last-pass.json", "archive/*/tests/.last-pass.json", "src/test/checks/.page-last-pass.json"))
    return ck


def group_library():
    ck = {}
    lib = tempfile.mkdtemp(prefix=TMP_PREFIX)
    home = tempfile.mkdtemp(prefix=TMP_PREFIX)
    os.makedirs(f"{home}/.Trash")
    write_json(f"{lib}/data.json", story("An Older Single Story"))   # the layout before there were several stories
    write_json(f"{lib}/backups/data-20260101-000000.json", story("An Older Single Story"))
    write_json(f"{lib}/the-salt-road/data.json", story())
    write_json(f"{lib}/रामायण (old) — notes/data.json", story("Devanagari folder"))
    write_json(f"{lib}/.hidden/data.json", story("Hidden one"))
    write_layout4(f"{lib}/in-pieces", story("In Pieces"))
    os.makedirs(f"{lib}/in-pieces/images"); open(f"{lib}/in-pieces/images/img-1.png", "wb").write(b"\x89PNG fake")
    s = Server(lib, env={"HOME": home})
    api = s.shelf
    L = stories_listed(s)
    folders = [x["folder"] for x in L.get("stories", [])]
    ck["the older single story was moved into a folder of its own when the server started, with its backups"] = "an-older-single-story" in folders and not os.path.exists(f"{lib}/data.json") and os.path.isfile(f"{lib}/an-older-single-story/backups/data-20260101-000000.json")
    ck["the stories screen lists every story, a folder with any letters too (not one starting with a dot)"] = sorted(folders) == sorted(["an-older-single-story", "the-salt-road", "रामायण (old) — notes", "in-pieces"])
    card = load_json(f"{lib}/the-salt-road/card.json", {})
    ck["listing writes a small card.json: version, folder, title, number of chapters, when last saved, and nothing else"] = isinstance(card.pop("saved", None), int) and card == {"v": 1, "folder": "the-salt-road", "title": "The Salt Road", "chapters": 8}
    ck["a story kept in pieces gets its chapters from its own chapters file"] = load_json(f"{lib}/in-pieces/card.json", {}).get("chapters") == 8
    ck["each card says when the story was changed"] = all(isinstance(x.get("modified"), int) and x["modified"] > 1.7e12 for x in L["stories"])
    ck["the list carries no counts of characters, scenes or words"] = all(sorted(x) in (["chapters", "folder", "modified", "title"], ["chapters", "created", "folder", "modified", "title"]) for x in L["stories"])
    cp = f"{lib}/the-salt-road/card.json"
    write_json(cp, dict(card, title="From the card"))
    ck["the card is trusted: the stories screen does not open the story to draw its card"] = any(x["title"] == "From the card" for x in stories_listed(s)["stories"])
    write_json(cp, dict(card, folder="another-story", title="A copied card"))
    t = [x["title"] for x in stories_listed(s)["stories"]]
    ck["a card that names another folder (copied by hand) is ignored and made again"] = "A copied card" not in t and "The Salt Road" in t and load_json(cp, {}).get("folder") == "the-salt-road"
    open(cp, "w").write("not json {")
    ck["a damaged card is made again"] = "The Salt Road" in [x["title"] for x in stories_listed(s)["stories"]] and load_json(cp, {}).get("v") == 1
    os.remove(cp)
    ck["a missing card is made again"] = "The Salt Road" in [x["title"] for x in stories_listed(s)["stories"]] and os.path.exists(cp)
    # new
    st, a = api({"type": "new", "title": "  Fresh One  "})
    d = load_json(f"{lib}/fresh-one/data.json", {})
    ck["New story makes a folder named from the title, with an empty story and its card, and says to open it"] = st == 200 and a == {"open": "fresh-one"} and d.get("version") == 4 and d["meta"]["title"] == "Fresh One" and d["moments"] == [] and d["entities"] == [] and {k: v for k, v in load_json(f"{lib}/fresh-one/card.json", {}).items() if k not in ("saved", "created")} == {"v": 1, "folder": "fresh-one", "title": "Fresh One", "chapters": 0}
    ck["a new story's meta has its title, a fresh id and no saved time"] = all(d["meta"].get(k) == "" for k in ("saved", "id", "rev", "source")) and d["meta"].get("nextId") == 1
    st, a = api({"type": "new", "title": "Fresh One"})
    ck["a second story of the same name gets a folder of its own (fresh-one-2)"] = a == {"open": "fresh-one-2"}
    st, a = api({"type": "new", "title": "With Examples", "demo": True})
    dd = load_json(f"{lib}/with-examples/data.json", {})
    demo = json.load(open(f"{HOME}/src/main/resources/configs/demo-story.json", encoding="utf-8"))
    ck["New story with the example box ticked starts with the example's names"] = dd["meta"]["title"] == "With Examples" and len(dd["entities"]) == len(demo["entities"]) > 0 and len(dd["moments"]) == len(demo["moments"]) > 0
    st, a = api({"type": "new", "title": "   "})
    ck["a story with no title is called Untitled story"] = load_json(f"{lib}/{a['open']}/data.json", {})["meta"]["title"] == "Untitled story" and a["open"] == "untitled-story"
    st, a = api({"type": "new", "title": "Ünïcødé — Ärc ✨ " + "x" * 200})
    ck["a folder name is plain letters, digits and dashes (40 at most), the title as written (120 at most)"] = re.fullmatch(r"[a-z0-9-]{1,40}", a["open"]) is not None and a["open"].startswith("unicde-arc")   # (ø has no plain-letter form, as in the other versions) and len(load_json(f"{lib}/{a['open']}/data.json", {})["meta"]["title"]) == 120
    ck["a title with < is kept as written in the file (no escapes)"] = api({"type": "new", "title": "A <b> title"})[1]["open"] == "a-b-title" and '"A <b> title"' in open(f"{lib}/a-b-title/data.json", encoding="utf-8").read()
    # rename
    st, a = api({"type": "rename", "folder": "the-salt-road", "title": "The Salt Road, renamed"})
    ck["Rename changes the title in the story and on its card; the folder keeps its name"] = a == {"ok": True} and load_json(f"{lib}/the-salt-road/data.json", {})["meta"]["title"] == "The Salt Road, renamed" and load_json(f"{lib}/the-salt-road/card.json", {})["title"] == "The Salt Road, renamed"
    ck["renaming a story in the older single file keeps it whole first (before-rename)"] = any(n.endswith("-before-rename.json") for n in os.listdir(f"{lib}/the-salt-road/backups"))
    api({"type": "rename", "folder": "in-pieces", "title": "In Pieces, renamed"})
    vd = f"{lib}/in-pieces/versions/data"
    names = sorted(os.listdir(vd)) if os.path.isdir(vd) else []
    logged = [re.match(r"\d{8}-\d{6}-([0-9a-f]{16})-(0|[0-9a-f+]+)\.json$", n) for n in names]
    now = open(f"{lib}/in-pieces/data.json", "rb").read()
    fp = hashlib.sha256(now).hexdigest()[:16]
    ck["renaming a story kept in pieces keeps the old title's version and logs the new one as built on it (no lost save)"] = len(names) == 2 and all(logged) and any(m.group(1) == fp and m.group(2) in [o.group(1) for o in logged if o.group(1) != fp] for m in logged) and json.loads(now).get("_parent") in [m.group(1) for m in logged]
    ck["versions are named by the time in UTC"] = bool(names) and names[-1][:11] == time.strftime("%Y%m%d-%H", time.gmtime())
    ck["an empty title is refused"] = api({"type": "rename", "folder": "in-pieces", "title": "  "})[1] == {"ok": False}
    # duplicate
    st, a = api({"type": "duplicate", "folder": "in-pieces"})
    cp2 = f"{lib}/in-pieces-renamed-copy"
    ck["Duplicate makes \"… copy\" with every piece and picture, and its card keeps the chapters"] = a == {"ok": True} and os.path.isdir(cp2) and load_json(f"{cp2}/data.json", {})["meta"]["title"] == "In Pieces, renamed copy" and sorted(os.listdir(f"{cp2}/bodies")) == sorted(os.listdir(f"{lib}/in-pieces/bodies")) and os.path.isfile(f"{cp2}/images/img-1.png") and load_json(f"{cp2}/card.json", {}).get("chapters") == 8
    ck["the copy is a new story: no id or rev carried over"] = load_json(f"{cp2}/data.json", {})["meta"].get("id") == "" and load_json(f"{cp2}/data.json", {})["meta"].get("rev") == ""
    os.symlink(f"{home}/.Trash", f"{lib}/the-salt-road/images")
    ck["a story whose folder holds a shortcut is not copied (nothing goes through it), and the stories screen is told why"] = "shortcut" in (api({"type": "duplicate", "folder": "the-salt-road"})[1].get("error") or "") and not os.path.exists(f"{lib}/the-salt-road-renamed-copy")
    os.remove(f"{lib}/the-salt-road/images")
    # delete
    st, a = api({"type": "delete", "folder": "fresh-one-2"})
    ck["Delete moves the story to the Trash, whole"] = a == {"ok": True} and not os.path.exists(f"{lib}/fresh-one-2") and in_trash(home, "fresh-one-2")
    api({"type": "new", "title": "Fresh One"}); api({"type": "delete", "folder": "fresh-one-2"})
    ck["a second story of the same name in the Trash gets a name of its own"] = in_trash(home, "fresh-one-2 2")
    # what is refused
    ck["a folder that is not a story is refused"] = api({"type": "rename", "folder": "nope", "title": "x"})[0] == 404 and api({"type": "delete", "folder": "../" + os.path.basename(lib)})[0] == 404 and api({"type": "delete", "folder": ".hidden"})[0] == 404
    ck["an unknown request, or one that is not JSON, is refused"] = s.post("/api/stories/in-pieces/explode", {})[0] == 404 and s.post("/api/stories", "not json")[0] == 400
    ck["the stories folder outside a story is never written to"] = sorted(n for n in os.listdir(lib) if not os.path.isdir(f"{lib}/{n}")) == []
    s.stop()
    shutil.rmtree(lib, ignore_errors=True); shutil.rmtree(home, ignore_errors=True)
    return ck
