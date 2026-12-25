"""Group "pages" of api_test.py: each view of a story is a page of its own, /story/<name>/<view>, with only its own code; old links go on to
them; the read-only copy stays one file with every view. (What the pages do in a browser: scripts/pages1.js.)"""
import json
import re
import shutil
import tempfile
import urllib.parse

from storyfixtures import story, write_layout4

OWN = {"chart": "renderChart", "scenes": "buildBoard", "connections": "buildRel", "writing": "enterWriting", "map": "buildMap"}   # a function of each view's own code
NEEDS = {"chart": "timeline-chart", "scenes": "scene-board", "connections": "connections", "writing": "writing-desk", "map": "maps"}


def told(page):
    """What the page is told about itself (var SERVER)."""
    return json.JSONDecoder().raw_decode(page[page.index("var SERVER = ") + len("var SERVER = "):])[0]


def pages_group(Server, prefix):
    ck, lib, name = {}, tempfile.mkdtemp(prefix=prefix), "Récit d'été"
    write_layout4(f"{lib}/tale", story())
    write_layout4(f"{lib}/{name}", story())
    s = Server(lib)

    def get(path):
        st, hd, data = s.get(path)
        return st, {k.lower(): v for k, v in dict(hd).items()}.get("location"), data.decode("utf-8")

    chart, q, odd = (302, "/story/tale/chart"), urllib.parse.quote(name), urllib.parse.quote("A&B é")
    try:
        pages = {v: get("/story/tale/" + v) for v in [*OWN, "table"]}
        ck["every view has its page"] = all(st == 200 and "The Salt Road" in t for st, _, t in pages.values())
        has = {v: {k for k, f in OWN.items() if f"function {f}(" in t} for v, (_, _, t) in pages.items()}
        ck["each page has the code of its own view and of no other"] = has == {**{v: {v} for v in OWN}, "table": set()}
        about = {v: told(t) for v, (_, _, t) in pages.items()}
        ck["a page is told which view it is, and which add-on each view needs"] = all(a["view"] == v and {k: x["addon"] for k, x in a["views"].items()} == NEEDS for v, a in about.items())
        ck["an add-on's own view is told with its name and picture, for the left menu of the other pages"] = all(a["views"]["map"]["name"] == "Map" and "<path" in a["views"]["map"]["icon"] for a in about.values())
        st, _, t = get("/story/tale")
        ck["the story's own address goes on to the view chosen in Site Settings (this browser keeps the choice)"] = st == 200 and "location.replace(" in t and 'story = "tale"' in t and len(t) < 3000
        ck["an old link goes to that view's page, with what it opens"] = get("/story/tale?view=scenes&open=char.Mira&tab=notes")[:2] == (302, "/story/tale/scenes?open=char.Mira&tab=notes")
        ck["also with accents, and words that need writing out"] = get(f"/story/{q}?view=table&open=char.{odd}")[:2] == (302, f"/story/{q}/table?open=char.{odd}")
        ck["a view there is not goes to the chart"] = all(get("/story/tale" + x)[:2] == chart for x in ("/nowhere", "?view=nowhere", "/table/more"))
        ck["a story there is not has no pages"] = get("/story/nope/chart")[0] == 404 and get("/story/nope")[0] == 404
        st, _, t = get("/settings?part=saving&back=/story/tale/chart")
        ck["Site Settings is a page of its own, told where the stories are and whose saves they will be, and nothing of a story"] = st == 200 and "SITE_SETTINGS" in t and '"root":' in t.replace(": ", ":") and '"writer":' in t.replace(": ", ":") and "The Salt Road" not in t and not any(f"function {f}(" in t for f in OWN.values())
        ck["a story's page no longer holds the settings' own code"] = "function flagsCall(" in t and not any("function flagsCall(" in x for _, _, x in pages.values())
        ck["Site Settings needs the secret"] = s.get("/settings", cookie=False)[0] == 401
        ck["the pages need the secret"] = s.get("/story/tale/chart", cookie=False)[0] == 401 and s.get("/story/tale", cookie=False)[0] == 401
        st, _, copy = s.req("POST", "/api/viewable/tale", story())
        ck["the read-only copy is one file with every view"] = st == 200 and all(f"function {f}(" in copy.decode("utf-8") for f in OWN.values()) and "var SERVER = null" in copy.decode("utf-8")
        s.post("/api/feature-flags", {"id": "maps", "on": False})
        ck["a view turned off has no page, and the others no longer name it"] = get("/story/tale/map")[:2] == chart and "map" not in told(get("/story/tale/chart")[2])["views"]
    finally:
        s.stop()
        shutil.rmtree(lib, ignore_errors=True)
    return ck
