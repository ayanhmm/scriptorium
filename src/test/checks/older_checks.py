"""Groups "mac_web", "maps" and "dec24" of api_test.py: fixes ported from the Mac app and website review, the maps add-on, and the review of 2026-12-24."""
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



def group_mac_web():
    """The server side of the 2026-12-09 Mac app and web review's fixes, as the Python server has them (each check fails on the code before its fix)."""
    ck = {}
    lib = tempfile.mkdtemp(prefix=TMP_PREFIX)
    outside = tempfile.mkdtemp(prefix=TMP_PREFIX)
    # 22: a split story whose data.json can't be read this instant
    write_layout4(f"{lib}/half", story()); open(f"{lib}/half/data.json", "w").write("{ being written")
    # 23: a version folder that is a shortcut; the suggestions folder a shortcut
    write_layout4(f"{lib}/tale", story())
    os.makedirs(f"{outside}/vers"); write_json(f"{outside}/vers/20991231-000000-0123456789abcdef-0.json", {"_by": "OUTSIDE SECRET", "meta": {"title": "OUTSIDE SECRET"}})
    os.makedirs(f"{lib}/tale/versions"); os.symlink(f"{outside}/vers", f"{lib}/tale/versions/data")
    os.makedirs(f"{outside}/sugg/tale/aset"); write_json(f"{outside}/sugg/tale/aset/data.json", {"version": 4, "meta": {"title": "OUTSIDE SET"}})
    # 25: a shortcut deep inside an old backup
    write_layout4(f"{lib}/bk", story()); os.makedirs(f"{lib}/bk/backups/data-20260101-120000/entries"); os.symlink("/etc/hosts", f"{lib}/bk/backups/data-20260101-120000/entries/x.json")
    # 26: stories in one file with 61 whole-story backups already
    for f in ("old-split", "old-rename"):
        write_json(f"{lib}/{f}/data.json", story("Old"))
        for i in range(61):
            write_json(f"{lib}/{f}/backups/data-20200101-0000{i:02d}.json", {"n": i})
    # 39: a story in pieces whose data.json and card are old
    write_layout4(f"{lib}/dated", story("Dated"))
    write_json(f"{lib}/dated/card.json", {"v": 1, "folder": "dated", "title": "Dated", "chapters": 8, "saved": 1000}); os.utime(f"{lib}/dated/data.json", (1, 1))
    s = Server(lib)
    call = lambda f, m: s.post(f"/api/test/call/{urllib.parse.quote(f)}", m)[1]
    st, a = s.shelf({"type": "new", "title": "Agent suggestions"})
    ck["#38 a story titled \"Agent suggestions\" gets a folder of its own, not the suggestions folder"] = st == 200 and a.get("open") not in (None, "agent-suggestions")
    if os.path.lexists(f"{lib}/agent-suggestions"):   # (on code without #38's fix the new story took the name: moved aside, so the checks below still run)
        shutil.move(f"{lib}/agent-suggestions", f"{outside}/taken-name")
    os.symlink(f"{outside}/sugg", f"{lib}/agent-suggestions")   # (made after #38, so its folder name is free then)
    b = call("half", {"op": "begin", "paths": [], "bases": {}, "fresh": True, "writer": "Late"})
    ck["#22 a fresh save on a split story whose data.json can't be read this instant is refused, and its pieces stay"] = b.get("ok") is False and "index/cast.json" in (b.get("conflicts") or {}) and os.path.isfile(f"{lib}/half/index/cast.json")
    vl, one = s.versions("tale", "data.json"), json.loads(s.get("/api/stories/tale/history/data.json/20991231-000000-0123456789abcdef-0.json")[2])
    ck["#23 History never lists or reads versions through a version folder that is a shortcut"] = "OUTSIDE SECRET" not in json.dumps(vl) and "20991231" not in json.dumps(vl) and (one or {}).get("text") is None
    sets, got = s.post("/api/stories/tale/addons/suggestions", {})[1], s.post("/api/stories/tale/addons/suggestion", {"name": "aset"})[1]
    ck["#23 suggestions in an agent-suggestions folder that is a shortcut are neither listed nor read"] = "OUTSIDE SET" not in json.dumps(sets) and got.get("ok") is False
    b1 = call("bk", {"op": "begin", "paths": [], "bases": {}, "writer": "A"}); call("bk", {"op": "end", "lock": b1.get("lock")})
    os.makedirs(f"{outside}/vers2"); os.makedirs(f"{lib}/bk/versions/bodies", exist_ok=True); os.symlink(f"{outside}/vers2", f"{lib}/bk/versions/bodies/char--Mira")
    b2 = call("bk", {"op": "begin", "paths": [], "bases": {}, "writer": "A"})
    ck["#25 a shortcut deep inside an old backup no longer stops a save; one in place of a version folder still does"] = b1.get("ok") is True and b2.get("ok") is False and "shortcut" in (b2.get("error") or "")
    b = call("old-split", {"op": "begin", "paths": [], "bases": {}, "fresh": True, "writer": "A"}); call("old-split", {"op": "end", "lock": b.get("lock")})
    kept = [n for n in os.listdir(f"{lib}/old-split/backups") if n.endswith(".json")]
    ck["#26 the whole-story backup before the first save into pieces is kept, and only the newest 60 such backups stay"] = b.get("ok") is True and len(kept) == 60 and any(n.endswith("-before-split.json") for n in kept)
    r1, r2 = s.shelf({"type": "rename", "folder": "old-rename", "title": "Renamed once"})[1], s.shelf({"type": "rename", "folder": "old-rename", "title": "Renamed twice"})[1]
    kept = [n for n in os.listdir(f"{lib}/old-rename/backups") if n.endswith(".json")]
    ck["#26 two renames in the same second keep two before-rename backups (named apart), and only the newest 60 stay"] = r1.get("ok") and r2.get("ok") and len(kept) == 60 and len([n for n in kept if "-before-rename" in n]) == 2
    before = [x for x in stories_listed(s)["stories"] if x["folder"] == "dated"][0]["modified"]
    b = call("dated", {"op": "begin", "paths": [], "bases": {}, "writer": "A"}); call("dated", {"op": "end", "lock": b.get("lock"), "card": {"title": "Dated", "chapters": 8}})
    after = [x for x in stories_listed(s)["stories"] if x["folder"] == "dated"][0]["modified"]
    ck["#39 after a save the stories screen shows the save's time (the card keeps it), though data.json was not written"] = before < 1e12 and after > 1.7e12 and isinstance(load_json(f"{lib}/dated/card.json", {}).get("saved"), int)
    s.stop()
    os.remove(f"{lib}/agent-suggestions")   # 40: a set over the limit, in a real suggestions folder
    os.makedirs(f"{lib}/agent-suggestions/dated/huge/bodies"); write_json(f"{lib}/agent-suggestions/dated/huge/data.json", {"version": 4, "meta": {"title": "Huge"}})
    for i in range(7):
        open(f"{lib}/agent-suggestions/dated/huge/bodies/x{i}.json", "w").write('{"a": "' + "x" * 9_000_000 + '"}')
    s = Server(lib)
    call = lambda f, m: s.post(f"/api/test/call/{urllib.parse.quote(f)}", m)[1]
    r = s.post("/api/stories/dated/addons/suggestion", {"name": "huge"})[1]
    ck["#40 a set of suggestions over 60 MB is refused with a message, never handed back cut short"] = r.get("ok") is False and "60 MB" in (r.get("error") or "")
    s.stop()
    shutil.rmtree(lib, ignore_errors=True); shutil.rmtree(outside, ignore_errors=True)
    return ck


def group_maps():
    """The maps add-on (2026-12-09): a story's maps are one more of its small files, index/maps.json, saved, sent to the page and kept like the others."""
    ck = {}
    lib = tempfile.mkdtemp(prefix=TMP_PREFIX)
    write_layout4(f"{lib}/tale", story())
    m = {"maps": [{"id": "m1", "name": "World", "w": 1600, "h": 1000, "shapes": [{"id": "s1", "l": "land", "k": "rect", "x": 0, "y": 0, "w": 10, "h": 10, "fill": "#a8c98a", "stroke": "#333333", "sw": 0}]}]}
    s = Server(lib)
    call = lambda op: s.post("/api/test/call/tale", op)[1]
    b = call({"op": "begin", "paths": ["index/maps.json"], "bases": {"index/maps.json": None}, "writer": "A"})
    w = call({"op": "write", "path": "index/maps.json", "text": json.dumps(m), "lock": b.get("lock")})
    bad = call({"op": "write", "path": "index/atlas.json", "text": json.dumps(m), "lock": b.get("lock")})
    call({"op": "end", "lock": b.get("lock")})
    ck["a story's maps are saved as index/maps.json, one of its own files"] = b.get("ok") is True and w.get("ok") is True and load_json(f"{lib}/tale/index/maps.json", {}).get("maps", [{}])[0].get("name") == "World"
    ck["a file in index/ that is not one of the story's is still refused"] = bad.get("ok") is False and not os.path.exists(f"{lib}/tale/index/atlas.json")
    page = s.get("/story/tale/chart")[2].decode("utf-8")
    ck["the page is sent the maps with the rest of the story"] = '\\"index/maps.json\\"' in page or '"index/maps.json"' in page
    w2 = call({"op": "begin", "paths": ["index/maps.json"], "bases": {"index/maps.json": w.get("stamp")}, "writer": "A"})
    m["maps"][0]["name"] = "World, redrawn"
    w3 = call({"op": "write", "path": "index/maps.json", "text": json.dumps(m), "lock": w2.get("lock")})
    call({"op": "end", "lock": w2.get("lock")})
    hist = s.versions("tale", "index/maps.json")
    ck["its earlier versions are kept for History, like every file's"] = w3.get("ok") is True and len(hist) >= 2
    s.stop()
    # the symbol packs: read from the add-on's own user-map-symbols/ folder, only with the secret, never through a shortcut
    adds = tempfile.mkdtemp(prefix=TMP_PREFIX)
    for n in os.listdir(f"{HOME}/user-additional-features"):
        if os.path.isfile(f"{HOME}/user-additional-features/{n}/addon.json"):
            shutil.copytree(f"{HOME}/user-additional-features/{n}", f"{adds}/{n}")
    outside = tempfile.mkdtemp(prefix=TMP_PREFIX)
    write_json(f"{outside}/secret.json", {"name": "OUTSIDE PACK", "categories": []})
    os.makedirs(f"{adds}/maps/user-map-symbols", exist_ok=True)   # (there on this app; made, empty, on code without the add-on, so the checks still run)
    os.symlink(f"{outside}/secret.json", f"{adds}/maps/user-map-symbols/linked.json")
    open(f"{adds}/maps/user-map-symbols/notes.txt", "w").write("not a pack")
    s = Server(lib, env={"SCRIPTORIUM_ADDONS": adds})
    st, sym = s.get("/api/maps/symbols")[0], s.get("/api/maps/symbols")[2]
    j = json.loads(sym or b"{}") if st == 200 else {}
    names = [p["file"] for p in j.get("packs") or []]
    ck["the map desk is sent the symbol packs (one .json file each, as they are)"] = st == 200 and "map-symbols.json" in names and "Mountain" in json.dumps(j)
    ck["a pack that is a shortcut, or a file that is not a pack, is left out and named"] = "linked.json" not in names and "OUTSIDE PACK" not in json.dumps(j) and set(j.get("skipped") or []) >= {"linked.json", "notes.txt"}
    ck["the packs need the secret, like everything but the website"] = s.get("/api/maps/symbols", cookie=False)[0] == 401
    s.stop()
    shutil.rmtree(lib, ignore_errors=True); shutil.rmtree(adds, ignore_errors=True); shutil.rmtree(outside, ignore_errors=True)
    return ck


def group_dec24():
    """Fixes from the review of 2026-12-24: a request too large is answered, options with nothing after them are explained, a rename is nobody's save, names in any language."""
    ck = {}
    lib = tempfile.mkdtemp(prefix=TMP_PREFIX)
    write_layout4(f"{lib}/tale", story())
    d = load_json(f"{lib}/tale/data.json", {})
    d.update({"_by": "Priya", "_at": "2026-01-02T03:04:05"})
    write_json(f"{lib}/tale/data.json", d)
    s = Server(lib)
    try:
        st, ans = s.post("/api/test/call/tale", "x" * 31_000_000)
    except OSError as e:   # the connection broke before the answer
        st, ans = 0, {"error": str(e)}
    ck["a request larger than 30 MB is answered (Too large), not cut off"] = st == 413 and isinstance(ans, dict) and ans.get("error") == "Too large."
    s.shelf({"type": "rename", "folder": "tale", "title": "Renamed here"})
    d = load_json(f"{lib}/tale/data.json", {})
    ck["a story renamed on the stories screen is not put down as a save by whoever saved it last"] = (d.get("meta") or {}).get("title") == "Renamed here" and not d.get("_by") and str(d.get("_at", "")) > "2026-01-02T03:04:05"
    s.stop()
    for args, says in ((["--port"], "--port needs"), (["--port", "abc"], "--port needs a number"), (["--port", "70000"], "--port needs a number"), (["--data-dir"], "--data-dir needs"), (["--viewable", "--story"], "--viewable needs")):
        r = subprocess.run([starter(HOME), *args], capture_output=True, text=True, env=dict(os.environ, SCRIPTORIUM_DATA_DIR=lib, SCRIPTORIUM_CLASSES=CLASSES), timeout=60)
        ck[f"{' '.join(args)}: one line that says what is missing, not a Java error"] = r.returncode == 2 and says in r.stderr and "Exception" not in r.stderr
    s = Server(lib, env={"JAVA_TOOL_OPTIONS": "-Duser.language=tr -Duser.country=TR"})
    gif = "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
    got = s.post("/api/image/tale", {"ext": "GIF", "data": gif})
    ck["a picture named .GIF is taken on a computer set to Turkish too"] = got[0] == 200 and isinstance(got[1], dict) and bool(got[1].get("name") or got[1].get("ok"))
    s.stop()
    shutil.rmtree(lib, ignore_errors=True)
    return ck
