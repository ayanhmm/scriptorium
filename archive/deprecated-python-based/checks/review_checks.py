"""Groups "review" and "review2" of api_test.py: fixes from the 2026-12-09 review (each check fails on the code before its fix)."""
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



def group_review():
    """Fixes from the 2026-12-09 review, seen from outside (each check fails on the code before its fix)."""
    ck = {}
    lib = tempfile.mkdtemp(prefix=TMP_PREFIX)
    home = tempfile.mkdtemp(prefix=TMP_PREFIX)
    os.makedirs(f"{home}/.Trash")
    s = Server(lib, env={"HOME": home})
    call = lambda f, m: s.post(f"/api/test/call/{f}", m)[1]
    # 1. a "fresh" save on a story another window has split since: refused, every file listed, nothing removed
    write_layout4(f"{lib}/split", story("Split"))
    before = sorted(inside(os.path.join(d, n), f"{lib}/split") for d, _, fs in os.walk(f"{lib}/split") for n in fs)
    b = call("split", {"op": "begin", "paths": [], "bases": {}, "fresh": True, "writer": "Late tab"})
    after = sorted(inside(os.path.join(d, n), f"{lib}/split") for d, _, fs in os.walk(f"{lib}/split") for n in fs)
    ck["#1 a first save from a page opened before another window split the story is refused, with every piece to merge, and nothing is removed"] = b.get("ok") is False and "entries/" + detail_file("char:Mira") in (b.get("conflicts") or {}) and "data.json" in (b.get("conflicts") or {}) and after == before and not os.path.exists(f"{lib}/split/.saving")
    st, a = s.post("/api/save/split", {"files": {}, "removed": [], "bases": {}, "fresh": True})
    ck["(2026-12-09 mac/web #27) the older one-request save the page never used is gone (404), and the story's pieces stay"] = st == 404 and os.path.isdir(f"{lib}/split/entries")
    # 3. the first save of a story still in one file keeps that file whole first
    write_json(f"{lib}/single/data.json", story("Single"))
    whole = open(f"{lib}/single/data.json", encoding="utf-8").read()
    b = call("single", {"op": "begin", "paths": [], "bases": {}, "fresh": True, "writer": "A"})
    call("single", {"op": "end", "lock": b.get("lock")})
    kept = [n for n in os.listdir(f"{lib}/single/backups")] if os.path.isdir(f"{lib}/single/backups") else []
    ck["#3 the first save into pieces of a one-file story keeps it whole first (a before-split backup), even when the page doesn't ask"] = b.get("ok") is True and any(n.endswith("-before-split.json") for n in kept) and json.load(open(f"{lib}/single/backups/" + [n for n in kept if n.endswith("-before-split.json")][0], encoding="utf-8"))["meta"]["title"] == "Single"
    # 4. nothing is written through a shortcut folder: rename, dropping a conflicted copy, pictures
    outside = tempfile.mkdtemp(prefix=TMP_PREFIX)
    write_layout4(f"{lib}/linked", story("Linked"))
    os.symlink(outside, f"{lib}/linked/versions")
    st, a = s.shelf({"type": "rename", "folder": "linked", "title": "Linked, renamed"})
    write_json(f"{lib}/linked/data 2.json", load_json(f"{lib}/linked/data.json", {}))
    r = call("linked", {"op": "dropCopy", "copy": "data 2.json"})
    os.makedirs(f"{outside}/pics"); open(f"{outside}/pics/secret.png", "wb").write(b"\x89PNG secret")
    write_layout4(f"{lib}/pics", story("Pics")); os.symlink(f"{outside}/pics", f"{lib}/pics/images")
    stp, ap = s.post("/api/image/pics", {"ext": "png", "data": "iVBORw0KGgo="})
    sti = s.get("/img/pics/secret.png")[0]
    ck["#4 renaming a story whose versions/ folder is a shortcut is refused, and says why"] = "shortcut" in (a.get("error") or "") and load_json(f"{lib}/linked/data.json", {})["meta"]["title"] == "Linked"
    ck["#4 dropping a conflicted copy there is refused too"] = r.get("ok") is False and "shortcut" in r.get("error", "") and os.path.exists(f"{lib}/linked/data 2.json")
    ck["#4 a story whose images/ folder is a shortcut neither takes nor sends pictures through it"] = stp == 400 and sti == 404 and sorted(os.listdir(f"{outside}/pics")) == ["secret.png"]
    ck["#4 nothing was written outside the story"] = os.listdir(outside) == ["pics"]
    # 5. rename, duplicate and delete take the story's turn: refused while someone saves
    write_layout4(f"{lib}/busy", story("Busy"))
    b = call("busy", {"op": "begin", "paths": [], "bases": {}, "writer": "Priya"})
    rn = s.shelf({"type": "rename", "folder": "busy", "title": "Renamed while Priya saves"})[1]
    du = s.shelf({"type": "duplicate", "folder": "busy"})[1]
    de = s.shelf({"type": "delete", "folder": "busy"})[1]
    ck["#5 while someone is saving a story, Rename, Duplicate and Delete wait their turn and say who is saving"] = all("Priya is saving this story" in (x.get("error") or "") for x in (rn, du, de)) and load_json(f"{lib}/busy/data.json", {})["meta"]["title"] == "Busy" and not os.path.exists(f"{lib}/busy-copy") and os.path.isdir(f"{lib}/busy")
    call("busy", {"op": "end", "lock": b.get("lock")})
    rn2 = s.shelf({"type": "rename", "folder": "busy", "title": "Renamed after"})[1]
    de2 = s.shelf({"type": "delete", "folder": "busy"})[1]
    ck["#5 once the save is over they go ahead, and leave no turn held behind"] = rn2 == {"ok": True} and de2 == {"ok": True} and in_trash(home, "busy") and not os.path.exists(f"{home}/.Trash/busy/.saving")
    # 6. a story too large for the memory gets an answer, and the server goes on (here with a small ceiling); with the normal ceiling it is fine
    big = story("Big")
    big["details"]["char:Mira"]["text"]["premise"] = "Mira’s note. " * 1_700_000   # about 20 MB, with a curly quote (two bytes a letter inside Java)
    body = json.dumps(big, ensure_ascii=False)
    s.stop()
    small = Server(lib, env={"HOME": home, "SCRIPTORIUM_HEAP": "96m"})
    t0 = time.time()
    try:
        st6 = small.req("POST", "/api/viewable/linked", body)[0]
    except OSError:
        st6 = None
    ck["#6 a story too large for the memory the server may use is answered (507), not left hanging"] = st6 == 507 and time.time() - t0 < 15
    ck["#6 and the server goes on answering"] = small.get("/")[0] == 200
    small.stop()
    s = Server(lib, env={"HOME": home})
    st7, hd7, b7 = s.req("POST", "/api/viewable/linked", body)
    ck["#6 with the normal memory ceiling a 20 MB story is fine"] = st7 == 200 and len(b7) > 20_000_000
    s.stop()
    shutil.rmtree(lib, ignore_errors=True); shutil.rmtree(home, ignore_errors=True); shutil.rmtree(outside, ignore_errors=True)
    return ck


def group_review2():
    """Fixes from the 2026-12-09 review, the Low ones (each check fails on the code before its fix)."""
    ck = {}
    lib = tempfile.mkdtemp(prefix=TMP_PREFIX)
    outside = tempfile.mkdtemp(prefix=TMP_PREFIX)
    write_layout4(f"{lib}/tale", story())
    tests = "".join(open(f, encoding="utf-8").read() for f in sorted(glob.glob(f"{HOME}/archive/deprecated-python-based/checks/*.py") + glob.glob(f"{HOME}/src/test/checks/*.py")) if not f.endswith("/map_check.py"))   # (the runners and every group file; map_check.py is the map tool the workflow runs, not a check, and lists the files git knows)
    git_call, git_ignore = '["' + 'git"', "check" + "-ignore"   # (built up, so this line doesn't find itself)
    ck["#15 the checks never run git"] = git_call not in tests and git_ignore not in tests
    # 32: a port that is taken: the server takes another, and the checks follow the link it prints
    busy = socket.socket(); busy.bind(("127.0.0.1", 0)); busy.listen(1); taken = busy.getsockname()[1]
    s = Server(lib, port=taken)
    ck["#32 when the port asked for is taken, the checks talk to the port the server really took"] = s.port != taken and s.get("/")[0] == 200
    busy.close()
    call = lambda f, m: s.post(f"/api/test/call/{f}", m)[1]
    # 16: JSON: only real hex escapes and 0-9 digits; half an emoji kept as an escape
    w = call("tale", {"op": "begin", "paths": ["bodies/char--New.json"], "bases": {}, "writer": "A"})
    r = call("tale", {"op": "write", "path": "bodies/char--New.json", "text": '{"key": "char:New", "x": "\\u+041"}', "lock": w.get("lock")})
    call("tale", {"op": "end", "lock": w.get("lock")})
    ck["#16 a file with a \\u escape that isn't four hex digits is refused (the other versions couldn't read it)"] = r.get("ok") is False and not os.path.exists(f"{lib}/tale/bodies/char--New.json")
    write_json(f"{lib}/fine/data.json", story("Fine"))
    os.makedirs(f"{lib}/odd-digit"); open(f"{lib}/odd-digit/data.json", "w", encoding="utf-8").write('{"version": 4, "meta": {"title": "Odd", "n": 1.٣}}')
    st, _, body = s.get("/")
    ck["#16 one story with a damaged data.json (a non-Latin digit) doesn't stop the stories screen listing the others"] = st == 200 and b"Fine" in body
    st, a = s.shelf({"type": "new", "title": "Half \ud83d"[:-1] + "\ud83d"})
    raw = open(f"{lib}/{a.get('open', 'x')}/data.json", encoding="utf-8", errors="surrogatepass").read() if st == 200 else ""
    ck["#16 half of an emoji in a title is kept as an escape, never turned into ?"] = "\\ud83d" in raw and '"Half ?' not in raw
    # 17: a folder named with __DATA__
    write_json(f"{lib}/notes__DATA__/data.json", story("Underscores"))
    page = s.get("/story/notes__DATA__/chart")[2].decode("utf-8")
    ck["#17 a story folder named “notes__DATA__” opens: the page is filled in one pass"] = '"story": "notes__DATA__"' in page and page.count('<script id="data" type="application/json">{') == 1
    # 21: reads never follow a shortcut
    open(f"{outside}/secret.json", "w").write('{"key": "char:Zed", "text": {"premise": "OUTSIDE SECRET"}}')
    os.symlink(f"{outside}/secret.json", f"{lib}/tale/bodies/char--Zed.json")
    r = call("tale", {"op": "read", "path": "bodies/char--Zed.json"})
    ck["#21 a story's file that is a shortcut is not read through"] = "OUTSIDE SECRET" not in json.dumps(r)
    os.remove(f"{lib}/tale/bodies/char--Zed.json")
    os.symlink(f"{lib}/fine", f"{lib}/linked-story")
    ck["#21 a story folder that is a shortcut is not a story"] = s.get("/story/linked-story")[0] == 404
    # 22: one presence file that can't be removed doesn't stop presence
    pd = f"{lib}/tale/.presence"; os.makedirs(pd, exist_ok=True)
    open(f"{pd}/oldWindow01.json", "w").write('{"id": "oldWindow01", "t": 1}'); os.utime(f"{pd}/oldWindow01.json", (1, 1))
    write_json(f"{pd}/priyaWin01.json", {"id": "priyaWin01", "name": "Priya", "t": int(time.time() * 1000)})
    os.chmod(pd, 0o555)
    try:
        r = call("tale", {"op": "presence"})
    finally:
        os.chmod(pd, 0o755)
    ck["#22 a stale presence file that can't be removed is skipped; the others are still listed"] = r.get("ok") is True and [p.get("name") for p in r.get("people", [])] == ["Priya"]
    # 25: a title cut at 120 characters is never cut through an emoji
    st, a = s.shelf({"type": "new", "title": "x" * 119 + "\U0001F600" + "tail"})
    t = load_json(f"{lib}/{a.get('open', 'x')}/data.json", {}).get("meta", {}).get("title", "")
    ck["#25 a title cut at 120 characters keeps whole characters (an emoji is never turned into ?)"] = t == "x" * 119 + "\U0001F600"
    # 26: clips answer byte ranges
    st, hd, body = s.req("GET", "/video/board.mp4", headers={"Range": "bytes=0-1"}, cookie=False)
    ck["#26 the front page's clips answer part requests (Safari asks for them)"] = st == 206 and len(body) == 2 and hd.get("content-range", "").startswith("bytes 0-1/") and hd.get("accept-ranges") == "bytes"
    st, hd, body = s.req("GET", "/video/board.mp4", headers={"Range": "bytes=0-99999999999999999999"}, cookie=False)
    ck["a byte range too big for a number is answered 416, not a server error"] = st == 416 and hd.get("content-range", "").startswith("bytes */")
    s.stop()
    # 24: folder names the same whatever the Mac's language
    s = Server(lib, env={"JAVA_TOOL_OPTIONS": "-Duser.language=tr -Duser.country=TR"})
    ck["#24 with Turkish as the language, “Istanbul Ideas” still gets the folder istanbul-ideas"] = s.shelf({"type": "new", "title": "Istanbul Ideas"})[1].get("open") == "istanbul-ideas"
    s.stop()
    # 18, 19, 20: broken add-ons are left out and the app starts; a part listed twice goes in once
    s = Server(lib, env={"SCRIPTORIUM_ADDONS": f"{HOME}/src/test/checks/fixtures/addons"})
    page = s.get("/story/tale/chart")[2].decode("utf-8")
    m = re.search(r"var ADDONS = (\{[^;]*\});", page)
    on = json.loads(m.group(1)) if m else {}
    out = "".join(s.lines)
    ck["#18 the app starts with broken add-ons around, and leaves each out with a note (a closing script tag, a closing style tag, Java that fails to start, Java that doesn't build)"] = on == {"scene-board": True} and all(x in out for x in ("bad-script: the page part", "bad-style: the page part", "bad-start: left out (its server part failed to start", "bad-build: left out until it is complete"))
    ck["a page part that mentions __DATA__ or __SERVER__ is left out with a note, and the app still starts (it used to stop)"] = "bad-marker: the page part" in out and '"maps"' not in m.group(1) and s.get("/story/tale")[0] == 200
    ck["#19 a page part listed twice goes into the page once"] = page.count("window.__testAddon = ADDONS['scene-board'] === true;") == 1
    ck["#20 a style part holding </style is refused (it would end the page's styles)"] = ".x { color: red; }" not in page
    s.stop()
    src = java_sources()
    ck["#27 a viewable copy made without an add-on says so (no administrator to contact)"] = "This copy was made without" in open(f"{HOME}/static/page/js/core/opening.js", encoding="utf-8").read() and "This copy was made without the timeline chart" in open(f"{HOME}/static/page/js/chart/drawing.js", encoding="utf-8").read()
    ck["#34 no dead code (recordReplaced, pieceBytes) and one rule for “has it changed”"] = "recordReplaced" not in src and "pieceBytes" not in src and "== null ? base != null" not in src
    ck["#35 the core keeps no writing-desk styles, and App's comment says what needs the secret"] = "wrjump" not in page_css() and "except the icons and the website's pages" in src
    shutil.rmtree(lib, ignore_errors=True); shutil.rmtree(outside, ignore_errors=True)
    # 30: run.sh rebuilds when a source's content changes, whatever its date
    app = tempfile.mkdtemp(prefix=TMP_PREFIX)
    for d in ("src", "static"):
        shutil.copytree(f"{HOME}/{d}", f"{app}/{d}")
    shutil.copy(f"{HOME}/run.sh", f"{app}/run.sh"); os.makedirs(f"{app}/user-additional-features")
    cls = f"{app}/classes"
    b1 = subprocess.run([f"{app}/run.sh", "--build-only"], capture_output=True, text=True, env=dict(os.environ, SCRIPTORIUM_CLASSES=cls))
    f = f"{app}/src/main/java/scriptorium/config/StorageRules.java"
    open(f, "a").write("\n// a change saved with an old date\n"); os.utime(f, (1, 1))
    b2 = subprocess.run([f"{app}/run.sh", "--build-only"], capture_output=True, text=True, env=dict(os.environ, SCRIPTORIUM_CLASSES=cls))
    ck["#30 run.sh builds again when a source changes, even if the file's date is older than the last build"] = "Building" in b1.stdout and "Building" in b2.stdout
    # 31: the clean-up can remove a scratch folder a test left unreadable
    junk = tempfile.mkdtemp(prefix=TMP_PREFIX); os.makedirs(f"{junk}/locked"); os.chmod(f"{junk}/locked", 0o000); os.utime(junk, (1, 1))
    sweep()
    ck["#31 the clean-up removes old scratch folders, unreadable parts too"] = not os.path.exists(junk)
    shutil.rmtree(app, ignore_errors=True)
    return ck
