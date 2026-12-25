#!/usr/bin/env python3
"""The page checks of Scriptorium in Java: each test starts the Java server on a scratch stories folder (a copy of the small invented story in
src/test/checks/fixtures/salt-road.json), opens the page in a headless Google Chrome (src/test/checks/browser-run.js), runs the scripts in src/test/checks/scripts/ inside it,
and reads back what they found and what ended up on disk. Your own stories are never touched.

    python3 src/test/checks/page_test.py --changed   only the tests of the files changed since they last passed (everything once in a while)
    python3 src/test/checks/page_test.py             everything
    python3 src/test/checks/page_test.py -k stories  only the tests whose name contains "stories"
    python3 src/test/checks/page_test.py --keep      keep the scratch folders (their paths are printed)
    python3 src/test/checks/page_test.py --files a b …   the tests page-map.json gives these files (GitHub's runs on a PR; --list only says which)

Needs Node 22 and Google Chrome. The server's own checks are src/test/checks/api_test.py.
"""
import copy, glob, hashlib, json, os, re, shutil, socket, subprocess, sys, tempfile, time


ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
SCRIPTS = f"{ROOT}/src/test/checks/scripts"
CHROME = os.environ.get("SCRIPTORIUM_CHROME") or "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
CLASSES = os.path.join(tempfile.gettempdir(), "scriptorium-java-classes-page")   # this runner's own build (review 2026-12-09 #10: api_test.py builds its own, so the two never swap each other's)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from testkit import map_entry   # noqa: E402
import restore_page_checks   # noqa: E402  (File ▸ Restore a Previous Version… in a browser)
from storyfixtures import FIXTURE, AREAS, detail_file, split3, split4, disk_stamp, write_layout4, save4, pieces, load_json, pt, story, write_json, write_layout3, write_layout2   # noqa: E402,F401  (one copy of the story helpers: review 2026-12-09 #33)


def setup_story(tmp):
    write_json(f"{tmp}/story/data.json", story())


def setup_bad_colour(tmp):   # review 2026-12-09 mac/web #10: a story that fails validation (a character listed twice), with arc and mini-icon colours that carry a cursor:url(…)
    def m(d):
        d["entities"].append(dict(d["entities"][1]))   # (Tomas twice: the story fails validation and opens as it is)
        d["arcs"][0]["color"] = "#ffffff;cursor:url(https://example.invalid/x.png),auto"
        d["entities"][0]["miniColor"] = "#ffffff;cursor:url(https://example.invalid/y.png),auto"
    write_json(f"{tmp}/story/data.json", story(mutate=m))


def setup_maps_hand(tmp):   # maps add-on: a story in pieces whose index/maps.json was written by hand, with things the page must not take as they are
    write_layout4(f"{tmp}/story", story())
    write_json(f"{tmp}/story/index/maps.json", {"maps": [{"id": "m1", "name": "Hand made", "w": 1600, "h": 1000, "trace": {"f": "../outside.png"}, "shapes": [
        {"id": "a", "l": "land", "k": "rect", "x": 0, "y": 0, "w": 10, "h": 10, "fill": "#ffffff;cursor:url(https://example.invalid/x.png),auto", "stroke": "red"},
        {"id": "a", "l": "land", "k": "ellipse", "cx": 1, "cy": 1, "rx": 1, "ry": 1},
        {"id": "b", "l": "routes", "k": "path", "p": [[0, 0], [10, 10]], "st": "lava", "stroke": "url(#x)"},
        {"id": "c", "l": "labels", "k": "label", "x": 50, "y": 50, "t": "<img src=x onerror=alert(1)>", "fill": "#000000"},
        {"id": "d", "l": "land", "k": "script"}]}]})


def setup_maps_without(tmp):   # maps add-on taken out, on a story that has a map
    setup_without("maps")(tmp)
    d = json.load(open(f"{tmp}/story/data.json", encoding="utf-8"))
    d["maps"] = [{"id": "m1", "name": "World", "w": 1600, "h": 1000, "shapes": [
        {"id": "s1", "l": "water", "k": "rect", "x": 0, "y": 0, "w": 1600, "h": 1000, "fill": "#8fbcdc", "stroke": "#333333", "sw": 0},
        {"id": "s2", "l": "land", "k": "path", "p": [[100, 100], [500, 120], [400, 400]], "c": True, "s": True, "st": "", "fill": "#a8c98a", "stroke": "#333333", "sw": 0}]}]
    write_json(f"{tmp}/story/data.json", d)


def verify_maps1(tmp):
    m = (load_json(f"{tmp}/story/index/maps.json", {}).get("maps") or [{}])[0]
    sh = m.get("shapes") or []
    kinds = [(x.get("k"), x.get("c"), x.get("st")) for x in sh]
    return {
        "the map is kept in the story's own file, index/maps.json, with its name": m.get("name") == "Kingdom of Salt",
        "each shape as its kind and points (a rectangle, a closed region, a river, a road, an ellipse, a label…), not as a picture": ("rect", None, None) in kinds and ("path", True, "") in kinds and ("path", False, "river") in kinds and ("path", False, "road") in kinds and any(k[0] == "ellipse" for k in kinds) and any(k[0] == "label" for k in kinds),
        "the line taken away with Delete is gone": len(sh) == 8,
        "every colour is a plain #rrggbb": all(re.fullmatch(r"#[0-9a-f]{6}", x.get("stroke", "")) and (x.get("fill") == "none" or re.fullmatch(r"#[0-9a-f]{6}", x.get("fill", ""))) for x in sh),
    }


def verify_maps3(tmp):
    m = (load_json(f"{tmp}/story/index/maps.json", {}).get("maps") or [{}])[0]
    f = (m.get("trace") or {}).get("f") or ""
    p = f"{tmp}/story/images/{f}"
    w = h = 0
    if f and os.path.isfile(p):
        head = open(p, "rb").read(32)
        if head[:8] == b"\x89PNG\r\n\x1a\n":
            w, h = int.from_bytes(head[16:20], "big"), int.from_bytes(head[20:24], "big")
    return {
        "the picture is in the story's images/ folder": bool(f) and os.path.isfile(p),
        "a 5000 × 2000 picture was made 4000 × 1600 (4000 pixels at most), its shape kept": (w, h) == (4000, 1600),
        "the map says which picture lies under it, and that it is hidden for now": (m.get("trace") or {}).get("on") is False,
    }


def verify_maps_without(tmp):
    d = verify_saved_without(tmp)
    m = (load_json(f"{tmp}/story/index/maps.json", {}).get("maps") or [{}])[0]
    d["the story's map is kept in index/maps.json, whole, though the add-on is out"] = m.get("name") == "World" and len(m.get("shapes") or []) == 2
    return d


def setup_maps_realm(tmp):   # maps add-on: a story with a map ready made: its locations pinned, a road from the harbour to the salt road bending far north, a border, a traced picture
    d = story()
    spots = {"p1": (0.1, 0.5), "p2": (0.9, 0.5), "p3": (0.5, 0.85), "p4": (0.3, 0.2), "p5": (0.7, 0.2), "p6": (0.95, 0.95)}
    d["maps"] = [{"id": "realm", "name": "Old realm", "w": 1600, "h": 1000, "trace": {"f": "scan.png", "on": True, "op": 0.3},
                  "pins": [{"id": f"pin{k}", "place": k, "x": x, "y": y} for k, (x, y) in spots.items()],
                  "shapes": [{"id": "land", "l": "land", "k": "rect", "x": 40, "y": 40, "w": 1520, "h": 920, "fill": "#a8c98a", "stroke": "#333333", "sw": 0},
                             {"id": "road", "l": "routes", "k": "path", "p": [[160, 500], [800, 60], [1440, 500]], "c": False, "s": True, "st": "road", "fill": "none", "stroke": "#8a6a45", "sw": 5},
                             {"id": "border", "l": "borders", "k": "path", "p": [[800, 40], [800, 960]], "c": False, "s": False, "st": "border", "fill": "none", "stroke": "#8e3b46", "sw": 2.5}]}]
    write_json(f"{tmp}/story/data.json", d)


def setup_maps_packs(tmp):   # maps add-on: the app's add-ons, plus a pack that tries what a pack must not do, and one that can't be read
    setup_without()(tmp)
    sym = f"{tmp}/_addons/maps/user-map-symbols"
    trap = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><script>window.__trapRan=true</script><image href="https://example.invalid/x.png"/><foreignObject><div>x</div></foreignObject><text>hi</text><path d="M0 0 L100 100" fill="url(#x)" stroke="#ff0000" onclick="window.__trapRan=true"/></svg>'
    write_json(f"{sym}/test-traps.json", {"name": "Test traps", "order": 9, "categories": [{"name": "Traps", "viewBox": "0 0 100 100", "symbols": [{"name": "Trap", "svg": trap}]}]})
    open(f"{sym}/broken.json", "w").write("{ not json")


def verify_maps4(tmp):
    ms = load_json(f"{tmp}/story/index/maps.json", {}).get("maps") or []
    w = next((m for m in ms if m.get("name") == "World"), {}); t = next((m for m in ms if m.get("name") == "Harbour Town"), {})
    wp = {p["place"]: p for p in w.get("pins") or []}
    return {
        "the pins are kept with each map, as fractions, the harbour's opening the town's map": wp.get("p1", {}).get("to") == t.get("id") and wp.get("p1", {}).get("x") == 0.5 and "p5" in wp,
        "the same location has its own pin on the town's map": [p["place"] for p in t.get("pins") or []] == ["p1"],
    }


def verify_maps5(tmp):
    j = load_json(f"{tmp}/story/index/maps.json", {})
    syms = [x for m in j.get("maps") or [] for x in m.get("shapes") or [] if x.get("k") == "sym"]
    text = json.dumps(j)
    return {
        "your piece is kept with the maps (index/maps.json)": [p.get("name") for p in j.get("mapPieces") or []] == ["Pass and trap"],
        "the symbols are kept as plain shapes: nothing of the trap's script, link, event or url(…)": len(syms) >= 2 and not re.search(r"script|onclick|url\(|example\.invalid|foreignObject", text),
    }


def setup_stale_copy(tmp):   # what older versions left in a story folder: an automatic read-only copy
    write_json(f"{tmp}/story/data.json", story())
    open(f"{tmp}/story/story.html", "w", encoding="utf-8").write("<html>an old automatic copy</html>")
    open(f"{tmp}/story/timeline.html", "w", encoding="utf-8").write("<html>an older one</html>")


def verify_viewcopy(tmp):
    import glob as g
    files = g.glob(f"{tmp}/story/*-viewable-*.html")   # (downloaded by the browser, under the name the page gives it)
    html = open(files[0], encoding="utf-8").read() if files else ""
    return {
        "the File menu command makes one viewable copy named after the story": len(files) == 1 and "viewable-copy-test-viewable-" in files[0],
        "the copy is the page with the changed story inside, read-only": "Viewable copy test" in html and "var SERVER = null;" in html and "</html>" in html,
        "a save left no story.html or timeline.html, and removed the old ones": not os.path.exists(f"{tmp}/story/story.html") and not os.path.exists(f"{tmp}/story/timeline.html"),
        "the save changed the title, so it wrote the story's card (version, folder, title, chapters, when saved)": (lambda c: isinstance(c.pop("saved", None), (int, float)) and c == {"v": 1, "folder": "story", "title": "Viewable copy test", "chapters": 8})(json.load(open(f"{tmp}/story/card.json", encoding="utf-8")) if os.path.exists(f"{tmp}/story/card.json") else {}),
        "the save itself reached data.json": json.load(open(f"{tmp}/story/data.json", encoding="utf-8"))["meta"]["title"] == "Viewable copy test",
    }


def setup_pieces(tmp):   # a story already kept in pieces; one piece carries a mark that only a rewrite would remove
    write_layout4(f"{tmp}/story", story())
    f = f"{tmp}/story/bodies/{detail_file('episode:m2')}"
    write_json(f, dict(json.load(open(f, encoding="utf-8")), marker="untouched"))
    for i in range(60):   # 60 whole-story backups already there: the folder copy this visit's first save makes must not push any of them out
        write_json(f"{tmp}/story/backups/data-2000{i:04d}-000000.json", {"version": 4})


def verify_pieces(tmp):
    st = f"{tmp}/story"
    def piece(rel):
        try:
            return json.load(open(f"{st}/{rel}", encoding="utf-8"))
        except (OSError, ValueError):
            return None
    body = lambda k: piece(f"bodies/{detail_file(k)}") or {}
    data = piece("data.json") or {}
    bks = [n for n in os.listdir(f"{st}/backups") if os.path.isdir(f"{st}/backups/{n}")] if os.path.isdir(f"{st}/backups") else []   # folder copies
    snap = f"{st}/backups/{bks[0]}" if len(bks) == 1 else ""
    whole_bks = [n for n in os.listdir(f"{st}/backups") if n.endswith(".json")] if os.path.isdir(f"{st}/backups") else []
    mira_versions = sorted(os.listdir(f"{st}/versions/bodies/char--Mira")) if os.path.isdir(f"{st}/versions/bodies/char--Mira") else []
    kept_mira = [json.load(open(f"{st}/versions/bodies/char--Mira/{n}", encoding="utf-8")) for n in mira_versions]
    old_mira = next((v for v in kept_mira if v.get("_by") == "Someone"), {})
    new_mira = next((v for v in kept_mira if v.get("_by") == "Tester"), {})
    return {
        "the folder copy trims only older folder copies: the 60 whole-story backups already there all stay": len(whole_bks) == 60 and len(bks) == 1,
        "a changed piece was rewritten, saying who saved it and when": pt(body("char:Mira").get("text", {}).get("premise")) == "Pieces premise" and body("char:Mira").get("_by") == "Tester" and bool(body("char:Mira").get("_at")),
        "a new piece was written (its description in entries/ and its text in bodies/)": pt(body("char:Tomas").get("text", {}).get("premise")) == "A new entry" and (piece(f"entries/{detail_file('char:Tomas')}") or {}).get("key") == "char:Tomas",
        "a piece that was deleted in the page is gone from disk, both its description and its text": piece(f"bodies/{detail_file('episode:m3')}") is None and piece(f"entries/{detail_file('episode:m3')}") is None,
        "pieces that did not change were left exactly as they were (a mark in one is still there; the others still say who saved them before)": (piece(f"bodies/{detail_file('episode:m2')}") or {}).get("marker") == "untouched" and (piece("index/places.json") or {}).get("_by") == "Someone" and (piece("chart/m1.json") or {}).get("_by") == "Someone",
        "data.json holds only the title and settings (layout 4), and says the title changed": data.get("meta", {}).get("layout") == 4 and data["meta"].get("title") == "Pieces edited" and not any(k in data for k in ("moments", "entities", "places", "keys", "details")) and "saved" not in data["meta"] and "rev" not in data["meta"],
        "each replaced piece was kept as an earlier version, with who saved it then": bool(old_mira) and pt(old_mira.get("text", {}).get("premise")) != "Pieces premise",
        "every saved version is kept, the new one too, named by its fingerprint and the version it was built on": len(mira_versions) == 2 and pt(new_mira.get("text", {}).get("premise")) == "Pieces premise" and any(re.match(r"^[0-9]{8}-[0-9]{6}-[0-9a-f]{16}-[0-9a-f]{16}\.json$", n) for n in mira_versions) and new_mira.get("_parent") == hashlib.sha256(open(f"{st}/versions/bodies/char--Mira/" + next(n for n in mira_versions if json.load(open(f"{st}/versions/bodies/char--Mira/" + n, encoding="utf-8")).get("_by") == "Someone"), "rb").read()).hexdigest()[:16],
        "the first save of a visit kept one copy of the story as it was on disk, made by the app as a folder of its files (nothing large sent from the page), and no before-split copy": bool(snap) and os.path.isdir(snap) and "before-split" not in bks[0] and not any("before-split" in n for n in whole_bks) and json.load(open(f"{snap}/data.json", encoding="utf-8"))["meta"]["title"] == "The Salt Road" and os.path.exists(f"{snap}/bodies/{detail_file('episode:m3')}") and os.path.exists(f"{snap}/index/cast.json"),
    }


def setup_lazy(tmp):   # a story kept in pieces; two bodies carry a mark that only a rewrite would remove
    write_layout4(f"{tmp}/story", story())
    for k in ("episode:m1", "episode:m2"):
        f = f"{tmp}/story/bodies/{detail_file(k)}"
        write_json(f, dict(json.load(open(f, encoding="utf-8")), marker="untouched"))


def verify_lazy(tmp):
    st = f"{tmp}/story"
    def piece(rel):
        try:
            return json.load(open(f"{st}/{rel}", encoding="utf-8"))
        except (OSError, ValueError):
            return None
    body = lambda k: piece(f"bodies/{detail_file(k)}") or {}
    chapters = (piece("index/chapters.json") or {}).get("moments") or []
    return {
        "on disk: texts that were never read are left exactly as they were": body("episode:m1").get("marker") == "untouched" and body("episode:m2").get("marker") == "untouched" and "lantern" in (pt(body("episode:m1").get("text", {}).get("premise")) or ""),
        "on disk: an entry deleted before it was read is gone, its description, text and snapshots too": all(piece(f"{d}/{detail_file('episode:m3')}") is None for d in ("entries", "bodies", "snaps")),
        "on disk: the change made after reading is saved, and the chapter's new title": pt(body("char:Mira").get("text", {}).get("premise")) == "Lazy premise" and any(m.get("title") == "Lazy title" for m in chapters),
        "on disk: descriptions of unread scenes keep their word counts": isinstance(((piece(f"entries/{detail_file('episode:m2')}") or {}).get("scenes", {}).get("plot") or [{}])[0].get("words"), int),
    }


def verify_paras(tmp):
    st = f"{tmp}/story"
    m1 = json.load(open(f"{st}/bodies/{detail_file('episode:m1')}", encoding="utf-8"))
    s1 = m1["scenes"][list(m1["scenes"])[0]]["s1"]
    return {
        "on disk: a saved text is a list of paragraphs with ids, and both people's paragraphs are in it": isinstance(s1, list) and all(isinstance(p, dict) and p.get("id") and "t" in p for p in s1) and pt(s1).startswith("My A again\nTheir A\nTheir B\n") and pt(s1).endswith("(their end)") and "fall very silent" in pt(s1),
        "on disk: a text nobody changed stays as it was written": isinstance(json.load(open(f"{st}/bodies/{detail_file('episode:m2')}", encoding="utf-8"))["text"]["premise"], str),
    }


def setup_turns(tmp):   # a story kept in pieces whose lock file says Priya is saving for a few more seconds
    write_layout4(f"{tmp}/story", story())
    write_json(f"{tmp}/story/.saving", {"token": "priyas-turn", "by": "Priya", "until": time.time() * 1000 + 10000, "at": "2026-11-23T12:00:00"})


def setup_found(tmp):   # a save that another save replaced, and an iCloud-style conflicted copy, next to a story kept in pieces
    write_layout4(f"{tmp}/story", story())
    st, mb = f"{tmp}/story", detail_file("char:Mira")[:-5]
    cur = open(f"{st}/bodies/{mb}.json", "rb").read(); fp0 = hashlib.sha256(cur).hexdigest()[:16]
    os.makedirs(f"{st}/versions/bodies/{mb}")
    open(f"{st}/versions/bodies/{mb}/20261101-090000-{fp0}-0.json", "wb").write(cur)
    lost = json.loads(cur); lost["text"]["premise"] = "A premise from a lost save"; lost["_by"], lost["_at"], lost["_parent"] = "Priya", "2026-11-23T10:00:00", fp0
    lt = json.dumps(lost, indent=1).encode(); fpx = hashlib.sha256(lt).hexdigest()[:16]
    open(f"{st}/versions/bodies/{mb}/20261123-100000-{fpx}-{fp0}.json", "wb").write(lt)
    cp = json.loads(cur); cp["text"]["backstory"] = "From the copy on the other computer"; cp["_by"], cp["_at"], cp["_parent"] = "Sam", "2026-11-23T10:05:00", fp0
    write_json(f"{st}/bodies/{mb} 2.json", cp)


def verify_found(tmp):
    st, mb = f"{tmp}/story", detail_file("char:Mira")[:-5]
    m = json.load(open(f"{st}/bodies/{mb}.json", encoding="utf-8"))
    return {
        "on disk: the lost save's change and the copy's change are both in the file, which says it brought both back": pt(m["text"].get("premise")) == "A premise from a lost save" and "From the copy" in (pt(m["text"].get("backstory")) or "") and len(m.get("_merged") or []) == 2,
        "on disk: the conflicted copy is gone, kept with the file's versions": not os.path.exists(f"{st}/bodies/{mb} 2.json") and any("From the copy" in open(f"{st}/versions/bodies/{mb}/{n}", encoding="utf-8").read() for n in os.listdir(f"{st}/versions/bodies/{mb}")),
    }


def setup_pieces4(tmp):   # a story kept in pieces (layout 4), last saved by someone called Someone
    write_layout4(f"{tmp}/story", story())


def verify_merge4(tmp):
    st = f"{tmp}/story"
    mira = json.load(open(f"{st}/bodies/{detail_file('char:Mira')}", encoding="utf-8"))
    m1 = json.load(open(f"{st}/bodies/{detail_file('episode:m1')}", encoding="utf-8"))
    tid = list(m1["scenes"])[0]
    snaps = json.load(open(f"{st}/snaps/{detail_file('episode:m1')}", encoding="utf-8")) if os.path.exists(f"{st}/snaps/{detail_file('episode:m1')}") else {}
    sn = ((snaps.get("scenes") or {}).get(tid) or {}).get("s1") or []
    return {
        "on disk: their change to one field and yours to another in the same file are both kept": pt(mira["text"].get("backstory")) == "Their backstory",
        "on disk: keeping both paragraphs keeps yours, then theirs below it, in the scene's text": (pt(m1["scenes"][tid]["s1"]) or "").startswith("My lantern scene\nTheir lantern scene\n\nThe gulls"),
    }


def setup_presence(tmp):   # a story kept in pieces that Priya has open (changing chapter 1, saved two minutes ago), and a window closed long ago
    write_layout4(f"{tmp}/story", story())
    now = int(time.time() * 1000)
    write_json(f"{tmp}/story/.presence/priyaWin01.json", {"id": "priyaWin01", "name": "Priya Nair", "editing": ["episode:m1"], "open": "episode:m1", "saved": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() - 120)), "t": now})
    write_json(f"{tmp}/story/.presence/goneWin001.json", {"id": "goneWin001", "name": "Old Window", "editing": [], "open": "", "saved": None, "t": now - 600000})


def verify_presence(tmp):
    pd = f"{tmp}/story/.presence"
    mine = [json.load(open(f"{pd}/{n}", encoding="utf-8")) for n in os.listdir(pd) if n not in ("priyaWin01.json", "goneWin001.json")] if os.path.isdir(pd) else []
    return {"on disk: leaving took this window's presence file away; the others' stay until they are an hour old": mine == [] and os.path.exists(f"{pd}/priyaWin01.json")}


def setup_guide(tmp):   # the example whole-story file in the AI import guide, saved as a new story's data.json, as the guide tells an agent to
    md = open(f"{ROOT}/static/page/ai-guide.md", encoding="utf-8").read()   # (the guide for AI agents, as the page has it)
    ex = re.search(r"```json\n(.*?)```", md, re.S).group(1)
    os.makedirs(f"{tmp}/story", exist_ok=True)
    with open(f"{tmp}/story/data.json", "w", encoding="utf-8") as f:
        f.write(ex)


def setup_snaps(tmp):   # a story kept in pieces whose first scene already has one snapshot on disk
    d = story()
    sc0 = d["details"]["episode:m1"]["scenes"]; tid0 = list(sc0)[0]
    sc0[tid0][0]["snaps"] = [{"id": "q1", "name": "First go", "at": "2026-11-01 10:00", "title": sc0[tid0][0]["title"], "text": "An earlier draft of the lantern scene."}]
    write_layout4(f"{tmp}/story", d)


def verify_snaps(tmp):
    p = f"{tmp}/story/snaps/{detail_file('episode:m1')}"
    sn = json.load(open(p, encoding="utf-8")) if os.path.exists(p) else {}
    names = [x.get("name") for t in (sn.get("scenes") or {}).values() for l in t.values() for x in l]
    return {"on disk: the snapshots file holds the old snapshot and both new ones, in order": names == ["First go", "Second go", "Third go"]}


def setup_suggest(tmp):   # a story, and beside it what an AI agent suggests for it (in agent-suggestions/, never in the story)
    d = story()
    write_layout4(f"{tmp}/story", d)
    ag = copy.deepcopy(d)
    ag["entities"].append({"id": "Elda", "group": ag["entities"][0]["group"], "role": "the lighthouse keeper"})
    ag["entities"] = [e for e in ag["entities"] if e["id"] != "Pip"]
    ag["keys"] = [k for k in ag["keys"] if k.get("e") != "Pip"]
    ag["places"].append({"id": "p90", "name": "The lighthouse cellar", "group": ""})
    ag["keys"].append({"e": "Elda", "m": "m1", "p": "p90"})
    ag.setdefault("relations", []).append({"id": "r90", "a": "Mira", "b": "Tomas", "label": "sister of"})
    ag["details"]["char:Elda"] = {"text": {"premise": "Keeps the light."}}
    sc = ag["details"]["episode:m1"]["scenes"]; tid = list(sc)[0]
    sc[tid][0]["text"] = "AGENT REWROTE THIS LINE\n" + "\n".join(sc[tid][0]["text"].split("\n")[1:])
    for k in list(ag["details"]):
        if k.startswith("char:Pip"):
            del ag["details"][k]
    write_json(f"{tmp}/agent-suggestions/story/salt-plan/data.json", ag)   # this story's folder is "story"
    write_json(f"{tmp}/agent-suggestions/story/salt-plan/about.json", {"summary": "Added Elda and her cellar.", "questions": ["Is Pip the same person as the boy in chapter 2?"]})
    write_json(f"{tmp}/agent-suggestions/another-story/decoy/data.json", dict(ag, meta={"title": "Decoy for another story"}))   # another story's suggestions: never shown here
    write_json(f"{tmp}/agent-suggestions/loose-set/data.json", dict(ag, meta={"title": "Loose set"}))   # not in any story's folder: never shown


def verify_suggest(tmp):
    st = f"{tmp}/story"
    cast = json.load(open(f"{st}/index/cast.json", encoding="utf-8"))
    return {"on disk: nothing was written to the story without Save, and the suggestions are left as they were": "Elda" not in json.dumps(cast) and os.path.exists(f"{tmp}/agent-suggestions/story/salt-plan/data.json")}


def verify_autosave(tmp):
    mira = json.load(open(f"{tmp}/story/bodies/{detail_file('char:Mira')}", encoding="utf-8"))
    return {"on disk: the saves wrote the changes": pt(mira["text"].get("premise")) in ("Autosave first change", "Autosave second change", "Autosave third change")}


def setup_review(tmp):   # a story kept in pieces whose character Mira's text file is damaged (not UTF-8 text)
    write_layout4(f"{tmp}/story", story())
    with open(f"{tmp}/story/bodies/{detail_file('char:Mira')}", "wb") as f:
        f.write(b'{"key": "char:Mira", "text": {"premise": "\xff\xfe broken"}}')


def verify_review(tmp):
    raw = open(f"{tmp}/story/bodies/{detail_file('char:Mira')}", "rb").read()
    md = [open(f, encoding="utf-8").read() for f in glob.glob(f"{tmp}/story/*.md")]   # (downloaded by the browser)
    return {"on disk: the Markdown manuscript keeps a writer's own <words>": any("<whisper>" in t for t in md),
            "on disk: the damaged text file was left exactly as it was (never written over with an empty text)": raw == b'{"key": "char:Mira", "text": {"premise": "\xff\xfe broken"}}'}


DAMAGED_M3 = b'{"key": "episode:m3", "text": {"premise": [{"id": "p1", "t": "cut sho'


def setup_review2(tmp):   # a story kept in pieces whose chapter 3 text file was cut short (still UTF-8, no longer JSON)
    write_layout4(f"{tmp}/story", story())
    with open(f"{tmp}/story/bodies/{detail_file('episode:m3')}", "wb") as f:
        f.write(DAMAGED_M3)


def verify_review2(tmp):
    st, src = f"{tmp}/story", story()["details"]
    body = lambda k: load_json(f"{st}/bodies/{detail_file(k)}", {})
    first = lambda k, f: (src[k]["text"][f] or "")[:30]
    m1 = body("episode:m1"); s1 = (m1.get("scenes") or {}).get("plot") or {}
    return {
        "on disk: the renamed character's text is in its new file, and the old file is gone": first("char:Mira", "premise") in (pt(body("char:Mirabel").get("text", {}).get("premise")) or "") and not os.path.exists(f"{st}/bodies/{detail_file('char:Mira')}"),
        "on disk: the renamed belonging's text is in its new file": first("weapon:Silver compass", "powers") in (pt(body("weapon:Old compass").get("text", {}).get("powers")) or ""),
        "on disk: the damaged text file was left exactly as it was": open(f"{st}/bodies/{detail_file('episode:m3')}", "rb").read() == DAMAGED_M3,
        "on disk: the 70,000-character scene was saved whole": any(len(pt(v) or "") == 70000 for v in s1.values()),
    }


def verify_review3(tmp):
    src = story()["details"]["episode:m2"]["text"]["premise"][:30]
    m2 = load_json(f"{tmp}/story/bodies/{detail_file('episode:m2')}", {})
    return {"on disk: after Import a Copy, undo and save, chapter 2's text (never opened) is still there": src in (pt(m2.get("text", {}).get("premise")) or "")}


def setup_review5(tmp):   # a story kept in pieces where Tomas has a text of his own too
    def more(d):
        d["details"]["char:Tomas"] = {"text": {"premise": "Tomas own text, kept through a rename."}}
    write_layout4(f"{tmp}/story", story(mutate=more))


def verify_review5(tmp):
    st = f"{tmp}/story"
    body = lambda k: load_json(f"{st}/bodies/{detail_file(k)}", {})
    src = story()["details"]
    return {
        "the belonging deleted unread and brought back by Undo has its text on disk": src["weapon:Silver compass"]["text"]["powers"][:30] in (pt(body("weapon:Silver compass").get("text", {}).get("powers")) or ""),
        "after renaming Tomas onto the deleted Mira's name, Tomas's own file is gone (his text went with him: see the next check)": "char--Tomas.json" not in os.listdir(f"{st}/bodies"),
        "the rename by capitals only left the character's files on disk, under the new name, with the text": "char--MIRA.json" in os.listdir(f"{st}/entries") and "char--MIRA.json" in os.listdir(f"{st}/bodies") and "Tomas own text" in (pt(body("char:MIRA").get("text", {}).get("premise")) or ""),
    }


DAMAGED_CHART = b'{"keys": [{"e": "Mira", "m": "m1", "p": "pl'


def setup_review6(tmp):   # a story kept in pieces with a damaged chart file and a description whose key is __proto__
    write_layout4(f"{tmp}/story", story())
    with open(f"{tmp}/story/chart/m1.json", "wb") as f:
        f.write(DAMAGED_CHART)
    write_json(f"{tmp}/story/entries/char--Zzz.json", {"key": "__proto__", "text": {"t1": "not a story entry"}, "appears": []})


def verify_review6(tmp):
    st = f"{tmp}/story"
    vd = f"{st}/versions/chart/m1"
    kept = any(open(os.path.join(vd, n), "rb").read() == DAMAGED_CHART for n in os.listdir(vd)) if os.path.isdir(vd) else False
    mira = load_json(f"{st}/bodies/{detail_file('char:Mira')}", {})
    whole_again = isinstance(load_json(f"{st}/chart/m1.json"), dict)
    return {
        "the damaged chart file is kept among its earlier versions, and the chapter's file is whole again": kept and whole_again,
        "Mira's text (never opened) is still on disk after Import a Copy, undo and save": story()["details"]["char:Mira"]["text"]["premise"][:30] in (pt(mira.get("text", {}).get("premise")) or ""),
    }


def setup_review7(tmp):   # a story kept in pieces whose bodies/ folder cannot be written to (a save fails part way)
    write_layout4(f"{tmp}/story", story())
    os.chmod(f"{tmp}/story/bodies", 0o555)


def verify_review7(tmp):
    os.chmod(f"{tmp}/story/bodies", 0o755)   # (so the scratch folder can be removed)
    return {}


def verify_fix_merge(tmp):
    ch = {m["id"]: m.get("title") for m in (load_json(f"{tmp}/story/index/chapters.json", {}).get("moments") or [])}
    return {"both renames of the automatic merge are on disk (Priya's chapter 3, mine chapter 4)": ch.get("m3") == "Priya renamed three" and ch.get("m4") == "I renamed four"}


def setup_fix_open(tmp):   # a story kept in pieces whose callback links go past the limit (601)
    def many(d):
        d["links"] = [{"id": f"lk{i}", "a": {"m": "m1"}, "b": {"m": "m2"}, "note": ""} for i in range(601)]
    write_layout4(f"{tmp}/story", story(mutate=many))


def verify_fix_open(tmp):
    return {"all 601 callback links are still on disk (nothing was written over them)": len(load_json(f"{tmp}/story/index/links.json", {}).get("links") or []) == 601}


def verify_fix_sugg(tmp):
    rewritten = [n for n in os.listdir(f"{tmp}/story/bodies") if (load_json(f"{tmp}/story/bodies/{n}", {}) or {}).get("_by") != "Someone"]
    return {"applying one suggestion and saving rewrote at most a couple of text files, not every one": len(rewritten) <= 2}


def setup_fix_links(tmp):   # a story kept in pieces with a shortcut among its texts, and its presence folder a shortcut to another folder
    write_layout4(f"{tmp}/story", story())
    os.makedirs(f"{tmp}/outside/other-app")
    open(f"{tmp}/outside/private.txt", "w").write("PRIVATE")
    old = f"{tmp}/outside/other-app/settings.json"; open(old, "w").write("{}"); os.utime(old, (1, 1))
    os.symlink(f"{tmp}/outside/private.txt", f"{tmp}/story/bodies/char--Zed.json")
    os.symlink(f"{tmp}/outside/other-app", f"{tmp}/story/.presence")


def verify_fix_links(tmp):
    copied = any("PRIVATE" in open(os.path.join(d, n), errors="ignore").read() for d, _, fs in os.walk(f"{tmp}/story/backups") for n in fs if not os.path.islink(os.path.join(d, n))) if os.path.isdir(f"{tmp}/story/backups") else False
    return {"nothing was copied through the shortcut into backups": not copied,
            "presence wrote and cleared nothing through the shortcut in place of its folder": os.listdir(f"{tmp}/outside/other-app") == ["settings.json"]}


def setup_fix_restore_whole(tmp):   # a story kept in pieces, and a whole-story backup of it as it is now
    write_layout4(f"{tmp}/story", story())
    write_json(f"{tmp}/story/backups/data-20260101-120000.json", story())


def setup_old_fix1(tmp):   # a story kept in pieces with "<!--<script>" in a scene
    def scripty(d):
        d["details"]["episode:m1"]["scenes"]["plot"][0]["text"] = "She wrote <!--<script> on the wall, and left."
    write_layout4(f"{tmp}/story", story(mutate=scripty))


def verify_old_fix1(tmp):
    st = f"{tmp}/story"
    long_files = [n for n in os.listdir(f"{st}/entries") if n.startswith("char--x.")]
    names = sorted(n for d, _, fs in os.walk(f"{st}/versions") for n in fs if re.match(r"\d{8}-\d{6}", n))
    return {"the long name's files have a short name (its fingerprint), and its key inside": len(long_files) == 1 and load_json(f"{st}/entries/{long_files[0]}", {}).get("key", "").startswith("char:गंगापुत्र"),
            "the Mac app names versions by the time in UTC": bool(names) and max(names)[:11] == time.strftime("%Y%m%d-%H", time.gmtime())}


def setup_lost_scene(tmp):   # a lost save of chapter 1's description that renamed its first scene
    write_layout4(f"{tmp}/story", story())
    st, en = f"{tmp}/story", detail_file("episode:m1")[:-5]
    cur = open(f"{st}/entries/{en}.json", "rb").read(); fp0 = hashlib.sha256(cur).hexdigest()[:16]
    os.makedirs(f"{st}/versions/entries/{en}")
    open(f"{st}/versions/entries/{en}/20261101-090000-{fp0}-0.json", "wb").write(cur)
    lost = json.loads(cur); lost["scenes"]["plot"][0]["title"] = "A title from a lost save"; lost["_by"], lost["_at"], lost["_parent"] = "Priya", "2026-11-23T10:00:00", fp0
    lt = json.dumps(lost, indent=1).encode(); fpx = hashlib.sha256(lt).hexdigest()[:16]
    open(f"{st}/versions/entries/{en}/20261123-100000-{fpx}-{fp0}.json", "wb").write(lt)


def verify_old_fix4(tmp):
    return {"nothing half restored is left beside the story": not os.path.exists(f"{tmp}/story/.restoring"),
            "the refused restore changed nothing on disk (no restore began: no before-restore copy, the title as it was)": not [n for n in os.listdir(f"{tmp}/story/backups") if "before-restore" in n] and load_json(f"{tmp}/story/data.json", {}).get("meta", {}).get("title") != "Old Version"}


def setup_old_fix_lib(tmp):   # stories in folders with a Devanagari name and one starting with a dot; one story kept in pieces, saved twice (its data.json has versions)
    write_layout4(f"{tmp}/lib/split", story("Split Story"))
    write_json(f"{tmp}/lib/रामायण (old) — the owner's/data.json", story("Rāmāyaṇa notes"))
    write_json(f"{tmp}/lib/.hidden/data.json", story("Hidden one"))
    for v in ("Split Story", "Split Story"):   # two saves of data.json, each logged as built on the one before
        storyfiles.save(f"{tmp}/lib/split", "data.json", lambda o: o["meta"].__setitem__("note", v + str(time.time())))
    storyfiles.write_card(f"{tmp}/lib/split", "split", "Split Story", 8)


def verify_old_fix_lib(tmp):
    copies = [d for d in os.listdir(f"{tmp}/lib") if d.startswith("split-story-copy") or d.endswith("copy")]
    card = load_json(f"{tmp}/lib/{copies[0]}/card.json", {}) if copies else {}
    return {"a copy (Mac app) of a story kept in pieces keeps its number of chapters on its card": card.get("chapters") == 8,
            "renaming a story (Mac app) leaves no lost save behind": load_json(f"{tmp}/lib/split/data.json", {}).get("meta", {}).get("title") == "Split Story renamed" and storyfiles.lost_saves(f"{tmp}/lib/split", "data.json") == []}


def setup_two_windows(tmp):   # review 2026-12-09 #1: the story is one file when the page opens it; a few seconds later another window has saved it into pieces, with Zed
    setup_story(tmp)
    import threading
    def other_window():
        time.sleep(6)
        d = story()
        d["entities"].append({"id": "Zed", "group": d["entities"][0]["group"], "role": "added by the other window"})
        d["details"]["char:Zed"] = {"text": {"premise": "Only the other window knows Zed."}}
        write_layout4(f"{tmp}/story", d, by="Other window")
    threading.Thread(target=other_window, daemon=True).start()


def verify_two_windows(tmp):
    d = load_json(f"{tmp}/story/data.json", {})
    mira = load_json(f"{tmp}/story/bodies/" + detail_file("char:Mira"), {})
    return {"#1 the other window's character is still in the story (its pieces were not cleared)": os.path.isfile(f"{tmp}/story/entries/" + detail_file("char:Zed")) and "Zed" in json.dumps(load_json(f"{tmp}/story/index/cast.json", {})),
            "#1 the late window's own change is saved too": "Written in the late window" in json.dumps(mira),
            "the story is in pieces": d.get("meta", {}).get("layout") == 4}


def setup_without(*ids, lib=False):
    """A story (or, lib, a stories folder), with every add-on of the app's own folder except these (they are taken out)."""
    def setup(tmp):
        if lib:
            write_json(f"{tmp}/lib/the-salt-road/data.json", story())
        else:
            setup_story(tmp)
        os.makedirs(f"{tmp}/_addons")
        for n in os.listdir(f"{ROOT}/user-additional-features"):
            j = f"{ROOT}/user-additional-features/{n}/addon.json"
            if os.path.isfile(j) and json.load(open(j, encoding="utf-8"))["id"] not in ids:
                shutil.copytree(f"{ROOT}/user-additional-features/{n}", f"{tmp}/_addons/{n}")
    return setup


def verify_saved_without_storylines(tmp):
    d = verify_saved_without(tmp)
    d["the story's storylines are still on disk, untouched"] = len(load_json(f"{tmp}/story/index/storylines.json", {}).get("plotlines") or []) == len(story().get("plotlines") or []) > 0
    return d


def verify_saved_without(tmp):
    return {"the save reached the disk": load_json(f"{tmp}/story/data.json", {}).get("meta", {}).get("title", "").startswith("Saved without the ")}


def setup_layout2(tmp):   # a story in the layout before this one: data.json an index, one file per entry in details/
    write_layout2(f"{tmp}/story", story())


def verify_layout2(tmp):
    st = f"{tmp}/story"
    data = json.load(open(f"{st}/data.json", encoding="utf-8"))
    bks = [n for n in os.listdir(f"{st}/backups") if "before-split" in n] if os.path.isdir(f"{st}/backups") else []
    whole = json.load(open(f"{st}/backups/{bks[0]}", encoding="utf-8")) if len(bks) == 1 else {}
    return {
        "its first save converted it to layout 4: details/ gone, every area and chapter in its own file, every entry's text in bodies/": data["meta"].get("layout") == 4 and data["meta"]["title"] == "Converted" and not os.path.exists(f"{st}/details") and sorted(os.listdir(f"{st}/bodies")) == sorted(detail_file(k) for k in story()["details"]) and sorted(os.listdir(f"{st}/index")) == sorted(p.split("/")[1] for p, _ in AREAS) and len(os.listdir(f"{st}/chart")) > 0 and len(os.listdir(f"{st}/entries")) == len(story()["details"]),
        "the story as it was is kept once, whole (details inside, no layout mark)": len(bks) == 1 and whole.get("meta", {}).get("title") == "The Salt Road" and len(whole.get("details", {})) == len(story()["details"]) and "layout" not in whole.get("meta", {}),
    }


def setup_split_restore(tmp):   # a story kept in pieces, and an older whole-story backup of it
    write_layout4(f"{tmp}/story", story())
    write_json(f"{tmp}/story/backups/data-20260101-120000.json", story("Old Version", lambda d: d["entities"].pop()))


def verify_split_restore(tmp):
    ix = json.load(open(f"{tmp}/story/data.json", encoding="utf-8"))
    kept = [n for n in os.listdir(f"{tmp}/story/backups") if "before-restore" in n]
    before = f"{tmp}/story/backups/{kept[0]}" if len(kept) == 1 else ""
    return {
        "restoring a whole-story backup puts it back as data.json (the old layout, no layout mark) and clears the pieces": ix["meta"]["title"] == "Old Version" and "layout" not in ix["meta"] and "details" in ix and not any(os.path.exists(f"{tmp}/story/{d}") for d in ("details", "bodies", "snaps", "entries", "index", "chart")),
        "what was there is kept first, as a folder copy of its files": bool(before) and os.path.isdir(before) and json.load(open(f"{before}/data.json", encoding="utf-8"))["meta"]["title"] == "The Salt Road" and os.path.isdir(f"{before}/bodies"),
    }


def setup_restore_folder(tmp):   # a story kept in pieces, and a folder copy of it as it is now (the page then saves twice before restoring it)
    write_layout4(f"{tmp}/story", story())
    write_layout4(f"{tmp}/story/backups/data-20260101-120000", story())


def setup_split_library(tmp):   # a library with one story kept in pieces
    write_layout4(f"{tmp}/lib/split", story("Split Story"))


def verify_split_library(tmp):
    copies = [d for d in os.listdir(f"{tmp}/lib") if d == "split-story-copy"]
    cp = copies[0] if copies else ""
    vers = os.listdir(f"{tmp}/lib/split/versions/data") if os.path.isdir(f"{tmp}/lib/split/versions/data") else []
    kept = [load_json(f"{tmp}/lib/split/versions/data/{v}", {}) for v in sorted(vers)]
    old = next((k for k in kept if k.get("meta", {}).get("title") == "Split Story"), {})
    data = json.load(open(f"{tmp}/lib/split/data.json", encoding="utf-8"))
    return {
        "copying a story kept in pieces copies every piece folder": bool(cp) and all(sorted(os.listdir(f"{tmp}/lib/{cp}/{d}")) == sorted(os.listdir(f"{tmp}/lib/split/{d}")) for d in ("bodies", "entries", "index", "chart")),
        "renaming it keeps the pieces layout and changes only data.json": data["meta"].get("layout") == 4 and data["meta"]["title"] == "Renamed Pieces" and os.path.isdir(f"{tmp}/lib/split/bodies"),
        # (since 2026-12-08 the new data.json is also kept, as built on the old one, so it is never found as a lost save: two versions)
        "renaming keeps the title's earlier version (who saved it then) instead of a whole copy, and the new one as built on it": len(vers) == 2 and old.get("_by") == "Someone" and any(re.search(r"-[0-9a-f]{16}-[0-9a-f]{16}\.json$", v) for v in vers),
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
        "a story with no card gets one: version, folder, title, number of chapters (and when saved, once saved), nothing else": sorted(k for k in a if k != "saved") == ["chapters", "folder", "title", "v"] and a.get("folder") == "alpha" and a.get("title") == "Alpha" and a.get("chapters") == 8,
        "a card that is right is left as it was": b == {"v": 1, "folder": "bravo", "title": "Bravo from the card", "chapters": 8},
        "a card that names another folder is rewritten from the story": {k: v for k, v in c.items() if k != "saved"} == {"v": 1, "folder": "charlie", "title": "Charlie", "chapters": 8},
        "the story files themselves were not changed by listing": json.load(open(f"{tmp}/lib/bravo/data.json", encoding="utf-8"))["meta"]["title"] == "Bravo",
    }


def verify_savebtn(tmp):
    d = json.load(open(f"{tmp}/story/data.json", encoding="utf-8"))
    return {
        "what was saved with the Save button is on disk": d["meta"]["title"] == "First change",
        "an old single-file story was saved into pieces (layout 4): areas, chapters' charts, descriptions and text each in their own files, and the old file was kept (before-split)": d["meta"].get("layout") == 4 and "details" not in d and sorted(os.listdir(f"{tmp}/story/bodies")) == sorted(detail_file(k) for k in story()["details"]) and json.load(open(f"{tmp}/story/index/chapters.json", encoding="utf-8")).get("_by") == "Tester" and any("before-split" in n for n in os.listdir(f"{tmp}/story/backups")),
        "a change that was not saved is not on disk, however long the page waited": d["meta"]["title"] != "Second change, never saved",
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
    ("folding sections start folded: scenes and side notes in the panel, the entire script", "story", setup_story, ["fold1.js"], None),
    ("one order for the chart, the scenes board and the writing desk", "story", setup_split, ["order.js"], None),
    ("a story kept in pieces opens whole and saves only what changed", "story", setup_pieces, ["pieces1.js"], verify_pieces),
    ("lazy loading: text is read when needed, never written or lost unread", "story", setup_lazy, ["lazy1.js"], verify_lazy),
    ("texts not used for 10 minutes are let go (not on screen, not changed)", "story", setup_pieces4, ["idle1.js"], None),
    ("autosave every 2, 5 or 10 minutes, when chosen, and a warning when it fails", "story", setup_pieces4, ["autosave1.js"], verify_autosave),
    ("lazy loading: texts not used lately are let go, undo history has a size limit", "story", setup_pieces4, ["lazy2.js"], None),
    ("several people: merging, conflicts, undo of your own changes, ids, history", "story", setup_pieces4, ["merge4.js"], verify_merge4),
    ("paragraphs: ids that follow the words, paragraph merges, reviewing your changes", "story", setup_pieces4, ["paras1.js"], verify_paras),
    ("compare: any saved version with the text now or another version, snapshots line by line", "story", setup_pieces4, ["compare1.js"], None),
    ("who else has the story open: faces in the top bar, marked chapters, a warning in the details panel", "story", setup_presence, ["presence1.js"], verify_presence),
    ("the AI import guide: its example story opens as written, and Help has the guide", "story", setup_guide, ["guide1.js"], None),
    ("snapshots: read when needed, saved with Save, let go and read back intact, never let go while unsaved", "story", setup_snaps, ["snaps1.js"], verify_snaps),
    ("agent suggestions: every change listed to keep or leave, texts line by line, nothing written until Save", "story", setup_suggest, ["suggest1.js"], verify_suggest),
    ("fixes from the code review: a damaged text file is never written over, own <words> kept in exports, ⌘J leaves the writing desk", "story", setup_review, ["review1.js"], verify_review),
    ("fixes from the third review: renaming an unread entry keeps its text, a damaged text stays unread, long texts are never cut", "story", setup_review2, ["review2.js"], verify_review2),
    ("fixes from the third review: Import a Copy, then undo, then save keeps texts never opened", "story", setup_pieces4, ["review3.js"], verify_review3),
    ("fixes from the third review: a save that does not go through while leaving the story keeps you on it (Mac app)", "story", setup_pieces4, ["review4.js"], None),
    ("fixes from the fourth review: delete then undo keeps the text, renaming onto a deleted name, renaming by capitals only, limits refuse instead of cutting", "story", setup_review5, ["review5.js"], verify_review5),
    ("fixes from the fourth review (medium): undo across Import a Copy, a damaged chart file, a key that is not an entry’s", "story", setup_review6, ["review6.js"], verify_review6),
    ("fixes from the fourth review (low): a save that fails part way while leaving keeps you on the story (Mac app)", "story", setup_review7, ["review7.js"], verify_review7),
    ("tests for the fourth review's merge fixes: no save while the merge window is open, comments survive, a text changed since opening, an automatic merge does not stop leaving", "story", setup_pieces4, ["fix_merge1.js", "fix_merge2.js"], verify_fix_merge),
    ("tests for the fourth review's fixes with a damaged text: no endless reads, the refusal says what and why, a premise not read yet", "story", setup_review2, ["fix_damaged1.js"], None),
    ("tests for the fourth review's page fixes: limits refuse, colours, a queued leave, one report, four reads at a time, the note limit, no reading again, keyboard and screen readers", "story", setup_pieces4, ["fix_page1.js"], None),
    ("tests for the fourth review: a story past a limit opens with saving off", "story", setup_fix_open, ["fix_open1.js"], verify_fix_open),
    ("tests for the fourth review: applying agent suggestions writes only what changed", "story", setup_suggest, ["fix_sugg1.js"], verify_fix_sugg),
    ("tests for the fourth review: a second leave request keeps the first (Mac app)", "story", setup_split_restore, ["fix_leave1.js", "fix_leave2.js"], None),
    ("tests for the fourth review: shortcuts in a story's folder (Mac app)", "story", setup_fix_links, ["fix_links1.js"], verify_fix_links),
    ("tests for the fourth review: restoring a whole-story backup brings no lost saves back (Mac app)", "story", setup_fix_restore_whole, ["fix_restore_whole1.js", "fix_restore_whole2.js"], None),
    ("tests for the 2026-12-01 review's fixes: <!--<script> in a text, a long name, the other writer's order, menus and the board by keyboard", "story", setup_old_fix1, ["old_fix1.js"], verify_old_fix1),   # (it runs here too: review 2026-12-09 #28)
    ("tests for the 2026-12-01 review: a whole copy with a damaged text refuses", "story", setup_review2, ["old_fix2.js"], None),
    ("tests for the 2026-12-01 review: a lost save that renamed a scene counts as a change", "story", setup_lost_scene, ["old_fix3.js"], None),
    ("tests for the 2026-12-01 review: a restore while someone saves is refused (Mac app)", "story", setup_split_restore, ["old_fix4.js"], verify_old_fix4),
    ("tests for the 2026-12-01 review on the stories screen: folder names, the card's button, a copy's chapters, renaming (Mac app)", "lib", setup_old_fix_lib, ["old_fix_lib1.js", "old_fix_lib2.js"], verify_old_fix_lib),
    ("saves take turns, and a save replaced at the same moment is merged back", "story", setup_turns, ["turns1.js"], None),
    ("lost saves and conflicted copies are found on opening and merged back", "story", setup_found, ["found1.js"], verify_found),
    ("a story in the older pieces layout is converted by its first save", "story", setup_layout2, ["layout2.js"], verify_layout2),
    ("restoring a version of a story kept in pieces", "story", setup_split_restore, ["restore_split1.js", "restore_split2.js"], verify_split_restore),
    ("restoring a folder copy: the saves it replaced are not brought back as lost saves", "story", setup_restore_folder, ["restore_folder1.js", "restore_folder2.js"], None),
    ("copying and renaming a story kept in pieces", "lib", setup_split_library, ["splitlib1.js", "splitlib2.js", "splitlib3.js"], verify_split_library),
    ("saving only when the Save button is pressed", "story", setup_story, ["savebtn.js"], verify_savebtn),
    ("review 2026-12-09 #1: a new story saved from two windows keeps both windows' work", "story", setup_two_windows, ["review_fresh1.js"], verify_two_windows),
    ("without the scene board add-on: its places say to contact the app administrator, the rest works", "story", setup_without("scene-board"), ["noaddon_board.js"], verify_saved_without),
    ("without the connections page add-on: its places say to contact the app administrator, the rest works", "story", setup_without("connections"), ["noaddon_connections.js"], verify_saved_without),
    ("without the writing desk add-on: its places say to contact the app administrator, the rest works", "story", setup_without("writing-desk"), ["noaddon_writing.js"], verify_saved_without),
    ("without the storylines add-on: its places say to contact the app administrator, the rest works", "story", setup_without("storylines"), ["noaddon_storylines.js"], verify_saved_without_storylines),
    ("without the pictures add-on: its places say to contact the app administrator, the rest works", "story", setup_without("pictures"), ["noaddon_pictures.js"], verify_saved_without),
    ("without the AI agents add-on: its places say to contact the app administrator, the rest works", "story", setup_without("ai-agents"), ["noaddon_ai.js"], verify_saved_without),
    ("without the AI agents add-on, on the stories screen: Import a story says to contact the app administrator", "lib", setup_without("ai-agents", lib=True), ["noaddon_ai_lib.js"], None),
    ("without the timeline chart add-on: its place says to contact the app administrator, the rest works", "story", setup_without("timeline-chart"), ["noaddon_chart.js"], verify_saved_without),
    ("locations reorder only when asked (toolbar button)", "story", setup_story, ["rowsbtn.js"], None),
    ("light or dark from Site Settings", "story", setup_story, ["theme1.js"], None),
    ("legend and help only on the chart", "story", setup_story, ["legend.js"], None),
    ("viewable application copy (File menu), no automatic story.html", "story", setup_stale_copy, ["viewcopy.js"], verify_viewcopy),
    ("pictures: captions first, fetched on Fetch image", "story", setup_story, ["pictures.js"], None),
    ("split scene wise (chart)", "story", setup_split, ["split.js"], None),
    ("old column name is upgraded", "story", setup_old_column, ["migration.js"], None),
    ("restore a previous version", "story", setup_restore, ["restore1.js", "restore2.js"], verify_restore),
    ("maps: the map desk: a new map, every tool, fill, move, reshape, layers, undo and redo, saved as index/maps.json", "story", setup_story, ["maps1.js"], verify_maps1),
    ("maps: a hand-written index/maps.json is checked: colours, unknown shapes, a label's markup, a picture's name", "story", setup_maps_hand, ["maps2.js"], None),
    ("maps: Trace a picture: a large picture is made smaller, kept in images/, and laid under the map", "story", setup_story, ["maps3.js"], verify_maps3),
    ("maps: Places: pins dragged on, one per location on each map, renamed with the location, moved, opened; a pin that opens another map, and back", "story", setup_story, ["maps4.js"], verify_maps4),
    ("maps: Symbols from the packs, cleaned; your own pieces kept and stamped", "story", setup_maps_packs, ["maps5.js"], verify_maps5),
    ("maps: Journeys: the characters move chapter by chapter, along a road drawn between two pins, as the chart shows them", "story", setup_maps_realm, ["maps6.js"], None),
    ("maps: ⬇ SVG and ⬇ PNG save the map as a picture", "story", setup_maps_realm, ["maps7.js"], None),
    ("the left menu, Site Settings and the addresses in a story", "story", setup_story, ["shell1.js"] + ["shell3.js"] * 16, None),
    ("the left menu, Site Settings and the addresses on the stories screen", "lib", setup_library, ["shell2.js"], None),
    ("without the maps add-on: the left menu has no Map, and the story keeps its maps when it saves", "story", setup_maps_without, ["noaddon_maps.js"], verify_maps_without),
    ("stories screen cards come from card.json", "lib", setup_cards, ["cards.js"], verify_cards),
    ("stories screen", "lib", setup_library, [f"stories{i}.js" for i in range(1, 7)], verify_library),
    ("several folders (Mac app)", "multi", setup_two_libraries, [f"multi{i}.js" for i in range(1, 9)], verify_multi),
    ("new story and examples", "lib", setup_empty_library, [f"newstory{i}.js" for i in range(1, 5)], verify_new),
    ("tests for the 2026-12-24 review: deleted twice, Undo still brings the text back", "story", setup_pieces4, ["dec24_undo1.js"], None),
    ("tests for the 2026-12-24 review: the map desk (double-click, cancelled drags, a traced picture's map, long lines)", "story", setup_story, ["dec24_maps1.js"], None),
    ("tests for the 2026-12-24 review: the shortcuts shown are the ones that work", "story", setup_story, ["dec24_keys1.js"], None),
    ("tests for the 2026-12-24 review: away from a Mac the shortcuts are written with Alt (Linux)", "story", setup_story, ["dec24_keys2.js"], None),
    ("tests for the 2026-12-24 review: away from a Mac the shortcuts are written with Alt (Windows)", "story", setup_story, ["dec24_keys3.js"], None),
    ("tests for the 2026-12-24 review: what is removed leaves nothing pointing at it", "story", setup_story, ["dec24_removed1.js"], None),
    ("tests for the 2026-12-24 review: storylines, scenes moved between chapters, ＋ Scene on an unread chapter", "story", setup_pieces4, ["dec24_scenes1.js"], None),
    ("each view of a story is a page of its own (pages and APIs, step 4)", "story", setup_pieces4, ["pages1.js"], None),
    ("unsaved edits and Undo go along from page to page (pages and APIs, step 4)", "story", setup_pieces4, ["draft_page1.js"] * 7, None),
    ("the same for a story still kept in one file", "story", setup_story, ["draft_page2.js"] * 3, None),
    ("reading a story by its addresses (/api/stories/…) tells it as the page has it", "story", setup_pieces4, ["api_read1.js"], None),
    ("tests for the 2026-12-24 review: removing a column counts unread texts, Save pressed twice", "story", setup_pieces4, ["dec24_unread1.js"], None),
    ("tests for the 2026-12-24 review: smaller ones (a cancelled card drag, a filter that is gone, a pin after an undo)", "story", setup_story, ["dec24_small1.js"], None),
    ("tests for the 2026-12-24 review: seen by hand (the map fits its window, menu lines, the Editing strip, a narrow window)", "story", setup_story, ["dec24_look1.js"], None),
    ("tests for the 2026-12-24 review: see-through pictures, and closing the large picture", "story", setup_story, ["dec24_pictures1.js"], None),
    ("tests for the 2026-12-09 mac/web review #2: a merge window keeps a text read while it was open", "story", setup_pieces4, ["review_merge_now1.js"], None),
    ("tests for the 2026-12-09 mac/web review #5: Apply refuses when the story changed while the suggestions were open", "story", setup_suggest, ["review_sugg_now1.js"], None),
    ("tests for the 2026-12-09 mac/web review #6: moving a chapter in Chapters… keeps every arc", "story", setup_story, ["review_chap_move1.js"], None),
    ("tests for the 2026-12-09 mac/web review #7: undo with the Chapters window open does not cut it off from the story", "story", setup_story, ["review_undo_dlg1.js"], None),
    ("tests for the 2026-12-09 mac/web review #8: names and lines like \"constructor\" save", "story", setup_story, ["review_proto1.js"], None),
    ("tests for the 2026-12-09 mac/web review #10: unchecked arc and mini-icon colours never reach a style", "story", setup_bad_colour, ["review_colour1.js"], None),
    ("tests for the 2026-12-09 mac/web review #19: a link and a scene move made from the keyboard", "story", setup_story, ["review_keyboard1.js"], None),
    ("tests for the 2026-12-09 mac/web review #21: the suggestions list names each change and keeps the keyboard in place", "story", setup_suggest, ["review_sugg_a11y1.js"], None),
    ("tests for the 2026-12-09 mac/web review #37: names for screen readers (icon buttons, search, cast rows)", "story", setup_story, ["review_a11y1.js"], None),
    ("tests for the 2026-12-09 mac/web review #30, #33, #34, #36: long links refused, Esc in Search, the desk without its chapter, long messages", "story", setup_story, ["review_page_low1.js"], None),
] + restore_page_checks.TESTS


def with_prelude(tmp, name):
    """A test script as the app runs it, one file for each page it visits: the shared helpers (src/test/checks/prelude.js) first, then the script inside its own block
    (so it may define its own variant of a helper). A script that goes from page to page has a line "// ==== next page" between the parts, each ending by going on;
    what stands above a line "// ==== on every page" goes in front of each part."""
    text, helpers = open(f"{SCRIPTS}/{name}", encoding="utf-8").read(), open(f"{ROOT}/src/test/checks/prelude.js", encoding="utf-8").read()
    head, mark, rest = text.partition("// ==== on every page\n")
    if not mark:
        head, rest = "", text
    made = []
    for i, part in enumerate(rest.split("// ==== next page\n")):
        made.append(f"{tmp}/_{i}_{name}")
        with open(made[-1], "w", encoding="utf-8") as f:
            f.write(helpers + "{\n" + head + part + "\n}\n")
    return made


# Page checks that test the Mac app itself (its window, menus, file chooser and folders), not the page: the Mac app's own checks.
# A check is the Mac app's when its name says so, or when its scripts talk to the Mac app directly (window.webkit). WEB_SKIP: others, with the reason.
WEB_SKIP = {}


# Checks of the keys the page shows, which differ with the kind of computer: each says which one the page takes this one for (navigator.platform),
# so it finds the same on a Mac, on Linux (GitHub) and on Windows.
PLATFORM = {"dec24_keys1.js": "MacIntel", "dec24_keys2.js": "Linux x86_64", "dec24_keys3.js": "Win32"}


def mac_only(name, scripts):
    return "(Mac app)" in name or name in WEB_SKIP or any("webkit.messageHandlers" in open(f"{SCRIPTS}/{x}", encoding="utf-8").read() for x in scripts)


def run_java(tmp, kind, scripts):
    """Runs the scripts in the page in a headless Chrome, as the Mac app runs them in its test mode, against the Java server on the test's own folder:
    a story test serves tmp (the story folder "story", and agent-suggestions/ beside it); a library test serves tmp/lib. Downloads go into the story's folder."""
    import re as _re
    data = tmp if kind == "story" else f"{tmp}/lib"
    os.makedirs(f"{tmp}/_home/.Trash", exist_ok=True)
    sk = socket.socket(); sk.bind(("127.0.0.1", 0)); port = sk.getsockname()[1]; sk.close()
    env = dict(os.environ, SCRIPTORIUM_DATA_DIR=data, SCRIPTORIUM_CLASSES=CLASSES, SCRIPTORIUM_WRITER="Tester", HOME=f"{tmp}/_home")
    if os.path.isdir(f"{tmp}/_addons"):   # a test that lays out its own add-ons folder (one taken out, say) runs with it
        env["SCRIPTORIUM_ADDONS"] = f"{tmp}/_addons"
    proc = subprocess.Popen([f"{ROOT}/run.sh", "--port", str(port), "--no-open"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env=env)
    token = ""
    while True:
        line = proc.stdout.readline()
        if not line:
            return {}, "the Java server did not start"
        m = _re.search(r":(\d+)/\?t=([\w-]+)", line)
        if m:   # (the port the server really took, from its link: review 2026-12-09 #32)
            port, token = int(m.group(1)), m.group(2)
            break
    try:
        os.makedirs(f"{tmp}/_downloads", exist_ok=True)
        job = {"chrome": CHROME, "origin": f"http://127.0.0.1:{port}", "token": token, "start": "/story/story" if kind == "story" else "/",
               "scripts": [p for s in scripts for p in with_prelude(tmp, s)], "downloads": f"{tmp}/_downloads", "platform": PLATFORM.get(scripts[0]), "timeout": 120}
        write_json(f"{tmp}/_job.json", job)
        try:
            out = subprocess.run(["node", f"{ROOT}/src/test/checks/browser-run.js", f"{tmp}/_job.json"], capture_output=True, text=True, timeout=150).stdout
        except subprocess.TimeoutExpired:
            return {}, "timed out"
    finally:
        proc.terminate()
        try:
            proc.wait(5)
        except subprocess.TimeoutExpired:
            proc.kill()
    for n in os.listdir(f"{tmp}/_downloads"):   # what the page downloaded (exports, copies) goes where the Mac app saves it: the story's folder
        if not n.endswith(".crdownload") and kind == "story" and os.path.isdir(f"{tmp}/story"):
            shutil.move(f"{tmp}/_downloads/{n}", f"{tmp}/story/{n}")
    found, problem = {}, None
    for line in out.splitlines():
        if line.startswith("NOTE "):
            try:
                found.update(json.loads(line[5:]))
            except ValueError:
                pass
    i = out.rfind("success(")
    if i >= 0:
        body = out[i + len("success("):].split("\n", 1)[0].rstrip().rstrip(")")
        try:
            found.update(json.loads(body).get("checks", {}))
        except ValueError:
            pass   # a script that ended by leaving the page returns plain text
    for bad in ("TEST SCRIPT FAILED", "FATAL", "TIMEOUT"):
        if bad in out:
            problem = next(l for l in out.splitlines() if bad in l)
    return found, problem


FULL_EVERY_RUNS, FULL_EVERY_DAYS = 10, 7   # the owner: mostly only the tests of what changed, everything once in a while (after 10 such runs, or a week)
LAST_PASS = f"{ROOT}/src/test/checks/.page-last-pass.json"   # each source file's fingerprint when the tests last passed with it (not in git)
LAST_FULL = f"{ROOT}/src/test/checks/.page-last-full.json"   # when everything last ran, and how many --changed runs since (not in git)


def source_files():
    """The files whose changes the page checks cover: the page (static/), the server (src/) and these tests, as {relative path: sha256}."""
    import hashlib
    out = {}
    for top in ("src", "static", "user-additional-features"):
        for d, dirs, files in os.walk(f"{ROOT}/{top}"):
            dirs[:] = [x for x in dirs if x not in ("__pycache__", "img", "video", "icons", "user-data")]   # (review 2026-12-09 #13: src/test/checks/fixtures/ counts: every test starts from it)
            for n in files:
                if n.startswith(".") or n.endswith((".pyc", ".png", ".jpg", ".mp4", ".webp")):
                    continue
                full = os.path.join(d, n)
                out[os.path.relpath(full, ROOT)] = hashlib.sha256(open(full, "rb").read()).hexdigest()
    out["run.sh"] = hashlib.sha256(open(f"{ROOT}/run.sh", "rb").read()).hexdigest()   # (it builds and starts every server the tests use)
    return out


def changed_selection(now):
    """--changed: what to run for the files changed since the tests last passed (now: the files as fingerprinted before anything ran). Answers (changed files,
    scripts to run, groups to run, run everything?)."""
    last = load_json(LAST_PASS, None)
    if not isinstance(last, dict):
        return sorted(now), set(), set(), True   # never passed here yet: everything
    changed = sorted(p for p in set(now) | set(last) if now.get(p) != last.get(p))
    return (changed,) + selection_for(changed)


def selection_for(changed):
    """(scripts, groups, everything?) for these changed files, from page-map.json. A file the map does not know runs everything."""
    tm = load_json(f"{ROOT}/src/test/checks/page-map.json", {})
    groups, files = tm.get("groups", {}), tm.get("files", {})
    scripts, flags, full = set(), set(), False
    def add(v):
        nonlocal full
        if v == "@all":
            full = True
        elif v.startswith("@"):
            flags.add(v[1:])
        elif v in groups:
            for x in groups[v]:
                add(x)
        else:
            scripts.add(v)
    for p in changed:
        if p.startswith("src/test/checks/scripts/") and p.endswith(".js"):
            scripts.add(os.path.basename(p))
        elif map_entry(p, files) is not None:   # (review 2026-12-09 #8: an empty entry means nothing to run, never a crash)
            for v in map_entry(p, files):
                add(v)
        else:
            full = True   # a file the map does not know: everything, so nothing is skipped by accident
    return scripts, flags, full


def write_record(failed_scripts):
    """GitHub's runs keep the scripts of the tests that failed, so the next push to the same PR reruns them (SCRIPTORIUM_TEST_RECORD: the folder)."""
    d = os.environ.get("SCRIPTORIUM_TEST_RECORD")
    if d:
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, "page-failed.txt"), "w", encoding="utf-8").write("".join(f"src/test/checks/scripts/{x}\n" for x in sorted(set(failed_scripts))))


def main():
    keep = "--keep" in sys.argv
    pick = sys.argv[sys.argv.index("-k") + 1].lower() if "-k" in sys.argv else ""
    tested = source_files()   # the files as they are tested: what a pass records (review 2026-12-09 #11)
    given = [a for a in sys.argv[sys.argv.index("--files") + 1:] if not a.startswith("--")] if "--files" in sys.argv else None
    if given is not None:   # GitHub's runs on a pull request: the tests page-map.json gives its changed files (--list: only say which)
        scripts, flags, full = selection_for(given)
        names = [t[0] for t in TESTS if not mac_only(t[0], t[3]) and ("app" in flags or set(t[3]) & scripts)]
        print(f"Files ({len(given)}): " + ", ".join(given[:12]) + (" …" if len(given) > 12 else ""))
        print("Page checks: " + ("everything (a shared file, or one page-map.json does not know)" if full else (f"{len(names)}: " + ", ".join(names) if names else "none for these files")))
        if "--list" in sys.argv:
            return 0
        if not full and not names:
            write_record([])
            return 0
    r = subprocess.run([f"{ROOT}/run.sh", "--build-only"], capture_output=True, text=True, env=dict(os.environ, SCRIPTORIUM_CLASSES=CLASSES))
    if r.returncode != 0:
        sys.exit("The Java did not build:\n" + r.stdout + r.stderr)
    only = None   # --changed or --files: (scripts, groups) to run; None runs what -k picks (or everything)
    if given is not None:
        only = None if full else (scripts, flags)
    elif "--changed" in sys.argv:
        changed, scripts, flags, full = changed_selection(tested)
        lf = load_json(LAST_FULL, {}) or {}
        due = lf.get("runs", 0) >= FULL_EVERY_RUNS or time.time() - lf.get("at", 0) > FULL_EVERY_DAYS * 86400
        if not changed and not due:
            print("Nothing changed since the tests last passed: nothing to run.")
            return 0
        if due and not full:
            full = True
            print(f"Time for a full run (everything runs once in a while: after {FULL_EVERY_RUNS} runs of only the changed files' tests, or {FULL_EVERY_DAYS} days).")
        print(f"Changed since the tests last passed ({len(changed)}): " + ", ".join(changed[:12]) + (" …" if len(changed) > 12 else ""))
        if full:
            print("Running everything (a shared file changed, or one the test map does not know).\n")
        else:
            only = (scripts, flags)
            print("Running only their tests: " + ", ".join(sorted(scripts) + ["@" + f for f in sorted(flags)]) + "\n")
    wanted = lambda group, word: (only is None and (not pick or word in pick)) or (only is not None and (group in only[1] or "app" in only[1] and group == "app"))
    failed = total = 0
    for d in glob.glob(os.path.join(tempfile.gettempdir(), "scriptorium-test-*")) + glob.glob(os.path.join(tempfile.gettempdir(), "scriptorium-chrome-*")):
        if time.time() - os.path.getmtime(d) > 600:   # what earlier runs left behind (stopped part way): review 2026-12-09 #31
            subprocess.run(["chmod", "-R", "u+rwx", d], capture_output=True)
            shutil.rmtree(d, ignore_errors=True)
    skipped, failed_scripts = [], []
    for name, kind, setup, scripts, verify in TESTS:
        if only is None and pick and pick not in name.lower():
            continue
        if mac_only(name, scripts):
            skipped.append(name)
            continue
        if only is not None and "app" not in only[1] and not (set(scripts) & only[0]):
            continue
        tmp = tempfile.mkdtemp(prefix="scriptorium-test-")
        try:   # (the scratch folder goes whatever happens, unless --keep: review 2026-12-09 #31)
            setup(tmp)
            found, problem = run_java(tmp, kind, scripts)
            if verify:
                try:
                    found.update({"on disk: " + k: v for k, v in verify(tmp).items()})
                except (OSError, ValueError, KeyError, IndexError, TypeError) as e:   # what the page left is not what the check expects: a failure, not a stop
                    found["on disk: the checks could read what the page left (" + type(e).__name__ + ": " + str(e)[:120] + ")"] = False
        except BaseException:
            if not keep:
                subprocess.run(["chmod", "-R", "u+rwx", tmp], capture_output=True)
                shutil.rmtree(tmp, ignore_errors=True)
            raise
        bad = [k for k, v in found.items() if not v]
        if problem or not found:
            bad.append(problem or "no results came back")
        total += len(found); failed += len(bad)
        if bad:
            failed_scripts += scripts
        print(("PASS " if not bad else "FAIL ") + f"{name}  ({len(found)} checks)")
        for b in bad:
            print("     ✗ " + b)
        if keep:
            print("     kept: " + tmp)
        else:
            subprocess.run(["chmod", "-R", "u+rwx", tmp], capture_output=True)
            shutil.rmtree(tmp, ignore_errors=True)
    if only is None and given is None and (not pick or "runner" in pick):   # the runner itself (review 2026-12-09 #12): a script error is reported, whatever its words
        tmp = tempfile.mkdtemp(prefix="scriptorium-test-")
        try:
            setup_story(tmp)
            open(f"{SCRIPTS}/_runner_error.js", "w").write("throw new Error(\"Cannot read properties of null (reading 'getContext')\");\n")
            found, problem = run_java(tmp, "story", ["_runner_error.js"])
        finally:
            os.remove(f"{SCRIPTS}/_runner_error.js")
            shutil.rmtree(tmp, ignore_errors=True)
        bad = [] if problem and "TEST SCRIPT FAILED" in problem and "getContext" in problem else ["#12 a script error whose words mention a context is reported as a failure, not taken for a page change"]
        total += 1; failed += len(bad)
        print(("PASS " if not bad else "FAIL ") + "the runner reports every script error  (1 check)")
        for b in bad:
            print("     ✗ " + b)
    if skipped:
        print(f"(left to the Mac app's checks: {len(skipped)} tests of its own window, menus and folders)")
    print(f"\n{total - failed} of {total} checks passed" + ("" if not failed else f", {failed} failed"))
    write_record(failed_scripts)
    if given is not None:   # a pick from given files proves too little to count as "passed" here
        return 1 if failed else 0
    # all passed: remembered, so --changed next time runs only what changed after this (a run picked with -k proves too little to count)
    if not failed and total and not pick:
        now, last = tested, load_json(LAST_PASS, None)
        if only is None or not isinstance(last, dict):
            keep_hashes = now
        else:
            keep_hashes = dict(last); keep_hashes.update({p: now[p] for p in changed if p in now}); [keep_hashes.pop(p, None) for p in changed if p not in now]
        json.dump(keep_hashes, open(LAST_PASS, "w"), indent=0, sort_keys=True)
    if not pick and total:   # counted for "once in a while": a full run starts the count again, a partial one adds to it
        lf = load_json(LAST_FULL, {}) or {}
        json.dump({"at": time.time(), "runs": 0} if only is None and not failed else {"at": lf.get("at", 0), "runs": lf.get("runs", 0) + 1}, open(LAST_FULL, "w"))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
