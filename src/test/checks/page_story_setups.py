"""What the page tests lay out before they run (setup) and read back after (verify): the story, maps, copies, pieces, lazy loading, saves taking turns, lost saves, presence, the guide, snapshots, suggestions, autosave."""
import copy, glob, hashlib, json, os, re, shutil, socket, subprocess, sys, tempfile, time   # noqa: E401,F401

from page_kit import ROOT, SCRIPTS   # noqa: F401
from storyfixtures import FIXTURE, AREAS, detail_file, split3, split4, disk_stamp, write_layout4, save4, pieces, load_json, pt, story, write_json, write_layout3, write_layout2   # noqa: F401  (one copy of the story helpers: review 2026-12-09 #33)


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


def setup_turns(tmp):   # a story kept in pieces whose lock file says Priya is saving for 20 more seconds (Chrome may need 10 to open on a busy computer)
    write_layout4(f"{tmp}/story", story())
    write_json(f"{tmp}/story/.saving", {"token": "priyas-turn", "by": "Priya", "until": time.time() * 1000 + 20000, "at": "2026-11-23T12:00:00"})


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


def setup_alone(tool, scenes=True):
    """Item 30: a story, with the server started as one add-on on its own (SCRIPTORIUM_TOOL, as the add-on's start.sh does)."""
    def setup(tmp):
        setup_story(tmp)
        if not scenes:   # (as the example story an add-on starts with)
            d = story()
            for en in d["details"].values():
                en.pop("scenes", None)
                en.get("text", {}).pop("plot", None)
            write_json(f"{tmp}/story/data.json", d)
        with open(f"{tmp}/_tool", "w", encoding="utf-8") as f:
            f.write(tool)
    return setup


def verify_alone(tmp):
    return {"the save reached the story's own folder, in the same format": load_json(f"{tmp}/story/data.json", {}).get("meta", {}).get("title") == "Saved alone"}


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


CROWD = ["Élise Marchand", "Zoë Hart", "Renée Vale"] + [f"Deckhand {i:02d}" for i in range(1, 20)]


def setup_crowd(tmp):   # items 4 and 5: 25 in the crew (more than 10 rows), 120 custom filters, a few names with accents
    def m(d):
        for n in CROWD:
            d["entities"].append({"id": n, "name": n, "group": "crew", "role": "", "color": "#64748b"})
        d["filters"] += [{"id": f"fx{i}", "name": f"Watch {i:03d}", "members": ["Mira"]} for i in range(120)]
    write_json(f"{tmp}/story/data.json", story(mutate=m))
