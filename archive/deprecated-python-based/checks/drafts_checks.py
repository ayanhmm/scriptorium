"""Group "drafts" of api_test.py: changing a story through the server, /api/stories/<story>/drafts/… . Edits wait in a draft (Undo included) and
only a save changes the story: the files that changed and no others, someone else's changes merged in, what both changed asked."""
import json
import os
import tempfile

from restore_checks import files_of
from storyfixtures import detail_file, pt, story, write_json, write_layout3, write_layout4


def rich(d):
    d["meta"].update(title="Drafted", id="story0001")
    d["details"]["episode:m1"]["scenes"]["plot"][0]["text"] = "First line\nSecond line\nThird line"


class Tab:
    """One browser tab's draft."""

    def __init__(self, s, folder, by="Tester"):
        self.s, self.at, self.by = s, f"/api/stories/{folder}/drafts", by
        self.opened = s.post(self.at, {"by": by})
        self.id = self.opened[1]["id"]

    def do(self, what, **k):
        return self.s.post(f"{self.at}/{self.id}/{what}", k)

    def thing(self, method, path, **k):
        st, _, data = self.s.req(method, f"{self.at}/{self.id}/{path}", k, headers={"X-TL": "1"})
        return st, json.loads(data.decode("utf-8"))

    def state(self):
        st, _, data = self.s.get(f"{self.at}/{self.id}")
        return st, json.loads(data.decode("utf-8"))

    def save(self, **k):
        return self.do("save", by=self.by, **k)[1]


def load(path):
    return json.load(open(path, encoding="utf-8"))


def text_of(folder, chapter, scene):
    b = load(f"{folder}/bodies/{detail_file('episode:' + chapter)}")
    return pt(b["scenes"]["plot"][scene])


def told(s, path):
    return json.loads(s.get("/api/stories" + path)[2].decode("utf-8"))


def changed(before, folder):
    now = files_of(folder)
    return {p for p in set(before) | set(now) if before.get(p) != now.get(p) and not p.startswith((".", "history/", "backups/", "versions/")) and p != "card.json"}


def drafts_group(Server, prefix):
    ck, lib = {}, tempfile.mkdtemp(prefix=prefix)
    d = story(mutate=rich)
    for f in ("one", "two", "three", "four", "five", "six", "seven"):
        write_layout4(f"{lib}/{f}", d)
    write_layout3(f"{lib}/older", d)
    s = Server(lib)
    try:
        steps(ck, s, lib)
        others(ck, s, lib)
        things(ck, s, lib, d)
        chapters(ck, s, lib, d)
        for_a_page(ck, s, lib)
        s = again(ck, s, lib, Server)
        taken(ck, s)
        refusals(ck, s, lib)
    finally:
        s.stop()
    return ck


def steps(ck, s, lib):
    one, m1 = f"{lib}/one", "bodies/" + detail_file("episode:m1")
    before, t = files_of(one), Tab(s, "one")
    body = load(f"{one}/{m1}")
    base = json.dumps(body)
    sc = next(iter(body["scenes"]["plot"]))
    ck["a new draft has nothing in it"] = (t.opened[0], t.opened[1]["unsaved"], t.opened[1]["undo"]) == (200, 0, 0)
    for n in ("one", "two"):
        body["scenes"]["plot"][sc] = f"Changed {n}"
        st, r = t.do("step", files={m1: json.dumps(body)}, bases={m1: base})
    ck["each step can be undone"] = (st, r["unsaved"], r["undo"], r["redo"]) == (200, 1, 2, 0)
    ck["steps change nothing in the story"] = files_of(one) == before
    r = t.do("undo")[1]
    ck["undo answers the files that are different now"] = json.loads(r["files"][m1])["scenes"]["plot"][sc] == "Changed one" and (r["undo"], r["redo"]) == (1, 1)
    r = t.do("undo")[1]
    ck["undone to the start, nothing is unsaved"] = r["unsaved"] == 0 and t.do("undo")[1]["files"] == {}
    t.do("redo")
    r = t.do("redo")[1]
    ck["redo brings it back"] = json.loads(r["files"][m1])["scenes"]["plot"][sc] == "Changed two"
    ck["what is unsaved is told, with what it was built on"] = set(t.state()[1]["files"]) == {m1} == set(t.state()[1]["bases"])
    ck["and is listed, for a tab that was closed"] = [(x["id"], x["by"], x["files"]) for x in json.loads(s.get("/api/stories/one/drafts")[2])["drafts"]] == [(t.id, "Tester", 1)]
    r = t.save()
    entry = "entries/" + detail_file("episode:m1")
    ck["a save writes the files that changed and no others"] = r.get("ok") is True and set(r["files"]) == {m1, entry} == changed(before, one)
    now, scene = load(f"{one}/{m1}"), next(x for x in load(f"{one}/{entry}")["scenes"]["plot"] if x["id"] == sc)
    ck["the saved file says who, when and what it came from"] = now["_by"] == "Tester" and bool(now["_at"]) and len(now["_parent"]) == 16 and text_of(one, "m1", sc) == "Changed two"
    ck["the scene's count and preview follow its text"] = (scene["words"], scene["preview"]) == (2, "Changed two")
    ck["the first save of a sitting keeps a backup, the next doesn't"] = bool(r["backedUp"])
    ck["after a save nothing is unsaved, and Undo still works"] = (r["unsaved"], r["undo"]) == (0, 2) and t.do("undo")[1]["unsaved"] == 1
    r = t.save()
    ck["an undone change is saved like any other"] = r.get("ok") is True and not r["backedUp"] and text_of(one, "m1", sc) == "Changed one"
    before = files_of(one)
    ck["a save with nothing changed writes nothing"] = t.save()["files"] == {} and changed(before, one) == set()
    t.thing("PUT", "chapters/m1", title="Thrown away")
    ck["a draft thrown away is gone, and the story is as it was"] = t.do("discard")[1]["ok"] and t.state()[0] == 404 and changed(before, one) == set()


def others(ck, s, lib):
    two = f"{lib}/two"
    a, b = Tab(s, "two", "Ann"), Tab(s, "two", "Ben")
    scene = told(s, "/two/scenes")["scenes"][0]
    at = f"scenes/{scene['chapter']}/{scene['id']}"
    a.thing("PUT", at, text="First line, by Ann\nSecond line\nThird line")
    b.thing("PUT", at, text="First line\nSecond line\nThird line, by Ben")
    b.thing("PUT", "chapters/m2", title="By Ben")
    ra, rb = a.save(), b.save()
    ck["two tabs that changed different lines are merged"] = ra["ok"] and rb["ok"] and text_of(two, scene["chapter"], scene["id"]) == "First line, by Ann\nSecond line\nThird line, by Ben"
    ck["and the second is told what came from the first"] = rb["from"] == ["Ann"] and "bodies/" + detail_file("episode:" + scene["chapter"]) in rb["changed"]
    b.do("undo")
    b.do("undo")
    b.save()
    ck["undo then takes back only this tab's own change"] = text_of(two, scene["chapter"], scene["id"]) == "First line, by Ann\nSecond line\nThird line"
    a.thing("PUT", at, text="Ann's\nSecond line\nThird line")
    a.save()
    b.thing("PUT", at, text="Ann's\nSecond line\nThird line")
    b.save()
    a.thing("PUT", at, text="Ann's\nSecond line, mine\nThird line")
    b.thing("PUT", at, text="Ann's\nSecond line, yours\nThird line")
    b.save()
    before, r = files_of(two), a.save()
    m = "bodies/" + detail_file("episode:" + scene["chapter"])
    ck["what both changed is asked, and nothing is written"] = r["ok"] is False and m in r["conflicts"] and changed(before, two) == set()
    theirs = json.loads(r["conflicts"][m]["text"])
    mine = json.loads(a.state()[1]["files"][m])
    a.do("step", files={m: json.dumps(mine)}, bases={m: json.dumps(theirs)})
    r = a.save(merged={m: []})
    ck["once settled (built on theirs), it is saved"] = r.get("ok") is True and text_of(two, scene["chapter"], scene["id"]) == "Ann's\nSecond line, mine\nThird line"


def things(ck, s, lib, d):
    t, three = Tab(s, "three"), f"{lib}/three"
    before = files_of(three)
    st, r = t.thing("POST", "chapters", title="Extra", after="m1")
    new = r["id"]
    who, place = d["entities"][0]["id"], d["places"][0]["id"]
    st2, sc = t.thing("POST", f"scenes/{new}", title="Opening", text="Hello there")
    oks = [t.thing("POST", "positions", character=who, chapter=new, place=place)[0], t.thing("PUT", f"characters/{who}", name="Renamed One")[0],
           t.thing("PUT", f"chapters/{new}/texts/summary", text="What happens")[0], t.thing("PUT", "title", title="New title")[0],
           t.thing("POST", "locations", name="The pier")[0], t.thing("DELETE", f"locations/{d['places'][1]['id']}")[0]]
    ck["chapters, scenes, positions, names, texts, locations and the title can be changed"] = [st, st2] + oks == [200] * 8
    ck["(still nothing in the story itself)"] = files_of(three) == before
    r = t.save()
    chapters = [x["id"] for x in told(s, "/three/chapters")["chapters"]]
    ck["a chapter added after another is there"] = r.get("ok") is True and chapters[:2] == ["m1", new] and told(s, f"/three/scenes/{new}/{sc['id']}")["text"] == "Hello there"
    whole = json.dumps([json.loads(text) for p, text in files_of(three).items() if p.split("/")[0] in ("data.json", "index", "chart", "entries", "bodies")])
    ck["a new name is changed everywhere"] = not any(f'"{k}": {json.dumps(who)}' in whole for k in ("id", "e", "h", "a", "b")) and '"Renamed One"' in whole
    ck["a location taken away leaves no position behind"] = '"p": ' + json.dumps(d["places"][1]["id"]) not in whole
    ck["what isn't there is not found"] = t.thing("PUT", "chapters/none", title="x")[0] == 404 and t.thing("POST", "nonsense")[0] == 404
    st, r = t.thing("POST", "characters", name="Renamed One")
    ck["a name that is taken is refused, saying so"] = st == 400 and "taken" in r["error"]
    st, r = t.thing("PUT", "chapters/m1", colour="red")
    st2, r2 = t.thing("POST", "relationships", a="Renamed One", b="Nobody here", label="Knows")
    ck["a field a chapter doesn't have, or a relationship with no one, is refused, never dropped in silence"] = (st, st2) == (400, 400) and "colour" in r["error"] and t.state()[1]["unsaved"] == 0
    st, r = t.thing("DELETE", f"chapters/{new}")
    r = t.save()
    left = [p for p in files_of(three) if detail_file("episode:" + new) in p and not p.startswith((".", "history/", "backups/"))]
    ck["a chapter taken away takes its files with it"] = r.get("ok") is True and left == [] and new not in [x["id"] for x in told(s, "/three/chapters")["chapters"]]
    t.do("undo")
    t.save()
    ck["and Undo brings them back, text and all"] = told(s, f"/three/scenes/{new}/{sc['id']}")["text"] == "Hello there"
    o = Tab(s, "older")
    o.thing("PUT", "chapters/m1", title="From the older layout")
    r = o.save()
    ck["a story of an older layout is split at its first save"] = r.get("ok") is True and load(f"{lib}/older/data.json")["meta"]["layout"] == 4 and told(s, "/older/chapters")["chapters"][0]["title"] == "From the older layout"


def chapters(ck, s, lib, d):
    """What a chapter moved or taken away means for the rest, as on the page."""
    t = Tab(s, "six")
    arc, link = d["arcs"][0], d["links"][0]   # (m1 to m3; from a scene of m1 to m7)
    t.thing("PUT", f"scenes/{link['a']['m']}/{link['a']['s']}", text=f"She lights [the lamp](#f:{link['id']}) again")
    t.thing("PUT", "chapters/m3", after="m5")
    t.save()
    now = told(s, "/six/chapters")
    ck["a chapter moved away leaves its arc with the chapters that were in it"] = [x["id"] for x in now["chapters"]][2:5] == ["m4", "m5", "m3"] and next((x["from"], x["to"]) for x in now["arcs"] if x["id"] == arc["id"]) == ("m1", "m2")
    t.thing("DELETE", "chapters/m7")
    r = t.save()
    now = told(s, "/six/chapters")
    ck["a chapter taken away takes its callbacks along, and the words tied to them become plain text"] = r["ok"] and link["id"] not in json.dumps(told(s, "/six/connections")) and told(s, f"/six/scenes/{link['a']['m']}/{link['a']['s']}")["text"] == "She lights the lamp again"
    t.thing("DELETE", "chapters/m1")
    t.save()
    ck["an arc that began on it begins on the next one"] = next((x["from"], x["to"]) for x in told(s, "/six/chapters")["arcs"] if x["id"] == arc["id"]) == ("m2", "m2")
    ck["a name is taken in any capitals"] = t.thing("POST", "characters", name=d["entities"][0]["id"].upper())[0] == 400


def again(ck, s, lib, Server):
    t = Tab(s, "four")
    t.thing("PUT", "chapters/m1", title="Kept")
    t.thing("PUT", "chapters/m1", title="Kept twice")
    before, _ = t.do("undo")[1], s.stop()
    with open(f"{lib}/.drafts/four/{t.id}.log", "a", encoding="utf-8") as f:
        f.write('\n{"op":"step","files":{"ind')   # (stopped in the middle of a line)
    s = t.s = Server(lib)
    st, r = t.state()
    ck["a draft is still there after a restart, Undo and all"] = st == 200 and {k: r[k] for k in ("unsaved", "undo", "redo")} == {k: before[k] for k in ("unsaved", "undo", "redo")} == {"unsaved": 1, "undo": 1, "redo": 1}
    t.thing("PUT", "chapters/m1", title="After")
    s.stop()
    s = t.s = Server(lib)
    ck["a last line cut short costs nothing that comes after it"] = t.state()[1]["undo"] == 2 and t.save()["ok"] and told(s, "/four/chapters")["chapters"][0]["title"] == "After"
    return s


def taken(ck, s):
    """A closed tab's edits, taken over by another: the same draft under a new id."""
    t = Tab(s, "four")
    t.thing("PUT", "chapters/m2", title="Left")
    t.thing("PUT", "chapters/m2", title="Left again")
    old, was = t.id, t.state()[1]
    st, r = t.do("take")
    ck["a draft can be taken over under a new id, whole"] = st == 200 and r["id"] != old and (r["unsaved"], r["undo"]) == (was["unsaved"], was["undo"])
    ck["the old id is gone, for a tab that still had it"] = t.state()[0] == 404 and t.do("take")[0] == 404
    t.id = r["id"]
    ck["the steps came along"] = t.state()[1]["files"] == was["files"] and t.state()[1]["steps"] == was["steps"] and [x["id"] for x in told(s, "/four/drafts")["drafts"]] == [t.id]
    ck["thrown away, it is gone"] = t.do("discard")[0] == 200 and told(s, "/four/drafts")["drafts"] == []


def for_a_page(ck, s, lib):
    """What a page needs when it opens with a draft, and after it saved or merged by itself."""
    t, m = Tab(s, "seven"), "index/chapters.json"
    base = load(f"{lib}/seven/{m}")
    base = json.dumps({k: v for k, v in base.items() if k[0] != "_"})
    one, two = base.replace("The harbour at dusk", "One"), base.replace("The harbour at dusk", "Two")
    t.do("step", files={m: one}, bases={m: base})
    t.do("step", files={m: two}, bases={m: base})
    t.do("undo")
    r = t.state()[1]
    titles = [json.loads(x[m])["moments"][0]["title"] for x in r["steps"]]
    ck["a page that opens gets every step, the redone ones too"] = titles == ["The harbour at dusk", "One", "Two"] and (r["undo"], r["redo"]) == (1, 1) and r["stale"] == []
    o = Tab(s, "seven", "Other")
    o.thing("PUT", "chapters/m2", title="By another")
    o.save()
    ck["and is told which files someone else has changed since"] = t.state()[1]["stale"] == [m]
    r = t.do("all", steps=[{m: base}, {m: one}], now=1, bases={m: one})
    log = open(f"{lib}/.drafts/seven/{t.id}.log", encoding="utf-8").read().splitlines()
    ck["the page's own copy can replace it, and its log begins again"] = r[0] == 200 and (r[1]["unsaved"], r[1]["undo"], r[1]["redo"]) == (0, 1, 0) and len(log) == 2 and t.state()[0] == 200
    ck["(only story files are taken)"] = t.do("all", steps=[{"../x.json": "{}"}], now=0, bases={})[0] == 400 and t.do("all")[0] == 400


def refusals(ck, s, lib):
    t, five = Tab(s, "five"), f"{lib}/five"
    at, before = f"/api/stories/five/drafts/{t.id}", files_of(five)
    bad = [t.do("step", files={"../../x.json": "{}"})[0], t.do("step", files={"data.json": "not JSON"})[0], t.do("step")[0], t.thing("PUT", "scenes/m1/none", text="x")[0]]
    ck["a file outside the story, or that isn't one, is refused"] = bad == [400, 400, 400, 404]
    ck["nothing is changed without the page's header or the secret"] = [s.req("PUT", at + "/chapters/m1", {"title": "x"})[0], s.req("DELETE", at + "/chapters/m1", {}, headers={"X-TL": "1"}, cookie=False)[0], s.post(at + "/save", {}, cookie=False)[0]] == [403] * 3
    ck["PUT and DELETE without a story change nothing"] = [s.req(m, "/api/stories", {"title": "x"}, headers={"X-TL": "1"})[0] for m in ("PUT", "DELETE")] == [405, 405]
    ck["a draft is found only by its own id, in its own story"] = s.get("/api/stories/four/drafts/" + t.id)[0] == 404 and s.get("/api/stories/five/drafts/..%2Fx")[0] == 404
    t.thing("PUT", "chapters/m1", title="Late")
    held = s.post("/api/test/call/five", {"op": "begin", "paths": [], "bases": {}, "writer": "Other"})[1]
    r = t.save()
    ck["while someone else is saving, it is asked to wait"] = bool(held.get("lock")) and r["ok"] is False and bool(r.get("busy")) and changed(before, five) == set()
    s.post("/api/test/call/five", {"op": "unlock", "lock": held["lock"]})
    ck["and then saves"] = t.save().get("ok") is True
    names = json.loads(s.get("/api/stories/five/backups")[2])["backups"]
    t.thing("PUT", "chapters/m1", title="Before the restore")
    done = s.post("/api/test/call/five", {"op": "restore", "name": names[0]["name"], "writer": "Other"})[1]
    before = files_of(five)
    ck["a draft from before a restore can't save over it"] = done.get("ok") is True and t.save()["ok"] is False and changed(before, five) == set() and t.state()[0] == 404
