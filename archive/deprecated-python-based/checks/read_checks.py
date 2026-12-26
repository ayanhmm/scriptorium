"""Group "read_api" of api_test.py: reading a story thing by thing, GET /api/stories/… . The same story kept in every layout must be told
the same way; what is damaged, missing or behind a shortcut is said so; and reading changes nothing on disk. (That the answers are what
the page itself works out: scripts/api_read1.js.)"""
import json
import os
import shutil
import tempfile
import urllib.parse

from restore_checks import files_of
from storyfixtures import detail_file, story, write_json, write_layout2, write_layout3, write_layout4

LONG = "नमकीन रास्ते की लालटेन वाली लड़की और उसका भाई"   # (its file's name is too long once encoded: named by its small hash)
TEXT = "One two\nthree ⟦b⟧four⟦/b⟧ [five six](#n:n1)\n⟦dn⟧Mira⟦/dn⟧seven"


def rich(d):
    d["meta"]["title"] = "Told whole"
    d["entities"] += [{"id": LONG, "name": LONG, "group": "crew", "role": ""}, {"id": "A/B 50% #?", "name": "A/B 50% #?", "group": "crew", "role": ""}]
    d["details"]["char:A/B 50% #?"] = {"text": {"premise": "Slashes"}, "notes": [], "images": [], "scenes": {}, "appears": []}
    sc = d["details"]["episode:m1"]["scenes"]["plot"]
    sc[0]["text"] = TEXT
    sc[0]["snaps"] = [{"id": "q1", "name": "Before", "at": "2026-11-01T10:00:00", "title": "Old", "text": "Older words"}]
    d["maps"] = [{"id": "mp1", "name": "The coast", "w": 1600, "h": 1000, "shapes": [], "pins": []}]


def ask(s, path, **k):
    st, hd, data = s.get("/api/stories" + path, **k)
    return st, json.loads(data.decode("utf-8")) if "json" in hd.get("content-type", "") else None


def order(x):
    return json.dumps(x, sort_keys=True)


def quote(x):
    return urllib.parse.quote(x, safe="")


def read_group(Server, prefix):
    ck, lib = {}, tempfile.mkdtemp(prefix=prefix)
    d = story(mutate=rich)
    write_json(f"{lib}/one/data.json", d)
    write_layout2(f"{lib}/two", d)
    write_layout3(f"{lib}/three", d)
    write_layout4(f"{lib}/four", d)
    write_json(f"{lib}/four/bodies/char--x.d2f6a1b000000000.json", {"key": "char:Nobody", "text": {"premise": "not in the story"}})
    entry = f"{lib}/four/entries/{detail_file('episode:m1')}"   # (as the page counts them: the fixture's own counting is simpler)
    m1 = json.load(open(entry, encoding="utf-8"))
    for x in m1["scenes"]["plot"]:   # no counts, as in a story an agent wrote: they are counted when asked for
        x.pop("words"), x.pop("preview")
    write_json(entry, m1)
    write_json(f"{lib}/old/data.json", {"version": 2, "moments": []})
    s = Server(lib)
    try:
        before = {f: files_of(f"{lib}/{f}") for f in ("one", "two", "three", "four")}
        everything = ["", "/chapters", "/scenes", "/characters", "/belongings", "/locations", "/positions", "/connections", "/storylines", "/maps", "/settings"]
        everything += ["/chapters/" + m["id"] for m in d["moments"]] + [f"/scenes/{k.split(':')[1]}/{x['id']}" for k, e in d["details"].items() for x in (e.get("scenes") or {}).get("plot", [])]
        everything += ["/characters/" + quote(e["id"]) for e in d["entities"]] + ["/belongings/" + quote(w["id"]) for w in d["weapons"]] + ["/locations/" + p["id"] for p in d["places"]]
        told = {f: {p: ask(s, f"/{f}{p}") for p in everything} for f in before}
        for f in told:   # (kept in pieces, positions are in a file per chapter: their order between chapters is not the one file's)
            for k in ("characters", "belongings"):
                told[f]["/positions"][1][k].sort(key=order)
        ck["every address of a story answers"] = all(st == 200 for f in told for st, _ in told[f].values())
        for f, what in (("two", "layout 2"), ("three", "layout 3"), ("four", "pieces")):
            ck[f"a story kept as {what} is told as the same story in one file is"] = told[f] == told["one"]
        t = {p: r[1] for p, r in told["four"].items()}
        ck["the overview counts everything"] = {k: t[""][k] for k in ("title", "chapters", "characters", "belongings", "locations", "maps")} == {"title": "Told whole", "chapters": 8, "characters": 10, "belongings": 2, "locations": 8, "maps": 1}
        ck["the lists hold what the story's do, in its order"] = t["/characters"]["items"] == d["entities"] and t["/belongings"]["items"] == d["weapons"] and t["/locations"]["items"] == d["places"] and t["/storylines"]["storylines"] == d["plotlines"]
        ck["groups come with the things they are for"] = {g["kind"] for g in t["/characters"]["groups"]} == {"char"}
        ck["chapters come in reading order, numbered, with their arcs"] = [(c["id"], c["number"]) for c in t["/chapters"]["chapters"]] == [(m["id"], i + 1) for i, m in enumerate(d["moments"])] and t["/chapters"]["arcs"] == d["arcs"]
        ck["positions and connections are the story's"] = t["/positions"] == {"characters": sorted(d["keys"], key=order), "belongings": sorted(d["wkeys"], key=order)} and t["/connections"] == {"callbacks": d["links"], "relationships": d["relations"], "places": d["relpos"]}
        first = t["/scenes"]["scenes"][0]
        ck["a scene in the list has its words and preview, not its text"] = first["words"] == 9 and first["preview"].startswith("One two  ·  three four five six  ·  Mira :: seven") and "text" not in first and "snaps" not in first
        one = t["/scenes/m1/s1"]
        ck["one scene has its whole text and its snapshots"] = one["text"] == TEXT and one["snaps"][0]["text"] == "Older words" and one["chapter"] == "m1"
        ck["a chapter has what is written on it and who is where in it"] = t["/chapters/m1"]["details"]["scenes"]["plot"][0]["text"] == TEXT and t["/chapters/m1"]["details"]["notes"] == d["details"]["episode:m1"]["notes"] and t["/chapters/m1"]["positions"] == [k for k in d["keys"] if k["m"] == "m1"]
        ck["a name with a slash, a percent sign and a # is found"] = t["/characters/" + quote("A/B 50% #?")]["details"]["text"] == {"premise": "Slashes"}
        ck["reading changes nothing on disk"] = before == {f: files_of(f"{lib}/{f}") for f in before}
        ck["the list of stories is the stories screen's"] = {x["folder"] for x in ask(s, "")[1]["stories"]} >= {"one", "two", "three", "four"}

        ck["what is not there is a 404, said in JSON"] = all(ask(s, p)[0] == 404 and ask(s, p)[1].get("error") for p in ("/nobody", "/four/chapters/m99", "/four/characters/Nobody", "/four/scenes/m1/s99", "/four/scenes/m1", "/four/tigers", "/four/maps/mp1", "/%2e%2e", "/..%2ffour"))
        st, _, data = s.get("/api/stories/four", cookie=False)
        ck["without the secret: 401, in JSON"] = st == 401 and "error" in json.loads(data)
        ck["not for another website's page"] = s.get("/api/stories/four", headers={"Origin": "http://example.com"})[0] == 403
        ck["not changed by a POST"] = s.post("/api/stories/four/chapters", {})[0] == 404
        st, r = ask(s, "/old")
        ck["a story from an older version says so"] = st == 500 and "older version" in r["error"]

        # written by hand, or by an agent: told as the page shows it once open, with what every story has filled in
        bare = {"data.json": {"version": 4, "meta": {"layout": 4, "title": "By hand"}}, "index/chapters.json": {"moments": [{"id": "m1", "title": "Episode 1"}, {"id": "m2"}]}, "index/cast.json": {"entities": [{"id": "Mira", "group": "nowhere"}]},
                "entries/episode--m1.json": {"key": "episode:m1", "scenes": {"plot": [{"id": "s1", "title": "First"}, {"id": "s2", "title": "Second"}]}}, "bodies/episode--m1.json": {"key": "episode:m1", "scenes": {"plot": {"s1": "One two three", "s2": [{"id": "a", "t": "Four"}]}}}}
        for p, o in bare.items():
            write_json(f"{lib}/bare/{p}", o)
        kept = files_of(f"{lib}/bare")
        b = {p: ask(s, "/bare" + p)[1] for p in ("", "/chapters", "/scenes", "/characters", "/locations", "/settings")}
        ck["a story written by hand has the usual groups, columns and locations"] = b["/characters"]["items"][0]["group"] == "main" and [c["id"] for c in b["/settings"]["columns"]["char"]][:2] == ["premise", "aliases"] and [p["name"] for p in b["/locations"]["items"]] == ["Not born", "Dead"]
        ck["… its scenes a time in the story, in reading order, and their words counted"] = [(x["t"], x["words"]) for x in b["/scenes"]["scenes"]] == [(1, 3), (2, 1)] and b[""]["words"] == 4
        ck["… its chapters today's name"] = [c["title"] for c in b["/chapters"]["chapters"]] == ["Chapter 1", ""]
        ck["… and it is still as it was on disk"] = kept == files_of(f"{lib}/bare")
        write_json(f"{lib}/bare/chart/m1.json", {"keys": [{"e": "Nobody", "m": "m1", "p": ""}], "wkeys": []})
        st, r = ask(s, "/bare")
        ck["a story that can't be opened says why"] = st == 500 and "a position points at something that does not exist" in r["error"]
        os.remove(f"{lib}/bare/chart/m1.json")
        write_json(f"{lib}/bare/index/chapters.json", {"moments": [{"id": "m1"}], "arcs": []})
        write_json(f"{lib}/bare/entries/episode--m1.json", {"key": "episode:m1", "scenes": {"plot": [{"id": f"s{i}", "title": ""} for i in range(61)]}})
        r = ask(s, "/bare")[1]
        ck["what is past a limit is said to be left out"] = r["scenes"] == 60 and r["leftOut"] == ["there are 61 scenes in chapter 1 (at most 60)"] and "leftOut" not in t[""]

        rel = "bodies/" + detail_file("episode:m1")
        kept = open(f"{lib}/four/{rel}", encoding="utf-8").read()
        open(f"{lib}/four/{rel}", "w", encoding="utf-8").write(kept[:40])
        st, r = ask(s, "/four/chapters/m1")
        ck["a damaged text is said to be damaged, never told as empty"] = st == 500 and rel in r["error"] and ask(s, "/four/scenes/m1/s1")[0] == 500
        ck["… and the rest of the story still answers"] = ask(s, "/four/chapters")[0] == 200 and ask(s, "/four/chapters/m2")[0] == 200
        open(f"{lib}/four/{rel}", "w", encoding="utf-8").write(kept)

        save = s.post("/api/test/call/four", {"op": "begin", "paths": ["index/places.json"], "bases": {}, "writer": "Tester", "restored": ""})[1]
        ck["(a save's turn doesn't stop reading)"] = save.get("ok") is not True or ask(s, "/four")[0] == 200
        write_json(f"{lib}/four/versions/{rel[:-5]}/20261201-101010-0123456789abcdef-0.json", {"key": "episode:m1", "_by": "Asha", "_at": "2026-12-01T10:10:10"})
        st, r = ask(s, "/four/history/" + quote("bodies") + "/" + quote(detail_file("episode:m1")))
        ck["a file's kept versions are listed, and one can be read"] = st == 200 and [v["by"] for v in r["versions"]] == ["Asha"] and "Asha" in ask(s, f"/four/history/{rel}/{r['versions'][0]['name']}")[1]["text"]
        ck["history is only of the story's own files"] = ask(s, "/four/history/..%2f..%2fone/data.json/x")[0] == 404 and ask(s, "/four/history")[0] == 404
        write_layout4(f"{lib}/four/backups/data-20261101-090000", d)
        ck["the backups are listed"] = [b["name"] for b in ask(s, "/four/backups")[1]["backups"]] == ["data-20261101-090000"]
        if os.name != "nt":
            os.rename(f"{lib}/four/bodies", f"{lib}/outside")
            os.symlink(f"{lib}/outside", f"{lib}/four/bodies")
            st, r = ask(s, "/four/scenes/m1/s1")
            ck["nothing is read through a shortcut"] = "One two" not in json.dumps(r)
    finally:
        s.stop()
        shutil.rmtree(lib, ignore_errors=True)
    return ck
