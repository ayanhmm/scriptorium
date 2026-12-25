"""Group "window" of api_test.py: what an open window asks the server for. Saving a page's draft when the page merges by itself
(merge: false), and the addresses of the files, the people, the lost saves, the backups and the stories screen."""
import json
import os
import tempfile

from drafts_checks import Tab, changed, load, told
from restore_checks import files_of
from storyfixtures import detail_file, pt, story, write_json, write_layout4

CHAPTERS = "index/chapters.json"


def plain(path):
    """A file as a page has it: without who saved it and when."""
    return {k: v for k, v in load(path).items() if not k.startswith("_")}


def stamps(s, folder, *paths):
    return s.post(f"/api/stories/{folder}/stamps", {"paths": list(paths)})[1]["stamps"]


def telling(ck, s, lib):
    """merge: false: someone else's changes are told, never merged by the server."""
    one = f"{lib}/one"
    t, o = Tab(s, "one"), Tab(s, "one", "Priya")
    base = plain(f"{one}/{CHAPTERS}")
    mine = json.loads(json.dumps(base)); mine["moments"][0]["title"] = "Mine"
    o.thing("PUT", "chapters/m2", title="By Priya")
    o.save()
    t.do("step", files={CHAPTERS: json.dumps(mine)}, bases={CHAPTERS: json.dumps(base)})
    before, r = files_of(one), t.save(merge=False)
    told_ = r.get("conflicts") or {}
    ck["a page that merges by itself is told what someone else changed, even what could be merged, and nothing is written"] = r["ok"] is False and list(told_) == [CHAPTERS] and changed(before, one) == set()
    now = {k: v for k, v in json.loads(told_[CHAPTERS]["text"]).items() if not k.startswith("_")}
    ck["it is told the file's words, stamp and fingerprint"] = now["moments"][1]["title"] == "By Priya" and told_[CHAPTERS]["stamp"] == stamps(s, "one", CHAPTERS)[CHAPTERS] and len(told_[CHAPTERS]["fp"]) == 16
    both = json.loads(json.dumps(now)); both["moments"][0]["title"] = "Mine"
    other = lambda o: {k: [dict(reversed(list(x.items()))) for x in v] if isinstance(v, list) else v for k, v in reversed(list(o.items()))}   # the same, its fields in another order
    t.do("all", steps=[{CHAPTERS: json.dumps(other(now))}, {CHAPTERS: json.dumps(other(both))}], now=1, bases={CHAPTERS: json.dumps(other(now))})
    r = t.save(merge=False)
    ck["once merged it is saved, whatever order the page writes the fields in"] = r.get("ok") is True and [x["title"] for x in told(s, "/one/chapters")["chapters"]][:2] == ["Mine", "By Priya"]


def scenes(ck, s, lib):
    two, entry, body = f"{lib}/two", "entries/" + detail_file("episode:m2"), "bodies/" + detail_file("episode:m2")
    t, o = Tab(s, "two"), Tab(s, "two", "Priya")
    was = plain(f"{two}/{body}")
    knows = stamps(s, "two", entry, body)
    new = o.thing("POST", "scenes/m2", title="Hers", text="Priya wrote this scene.")[1]["id"]
    o.save()
    mine = json.loads(json.dumps(was)); mine["text"]["premise"] = [{"id": "pmine1", "t": "Mine"}]
    t.do("step", files={body: json.dumps(mine)}, bases={body: json.dumps(was)})
    r = t.save(merge=False)
    ck["with a chapter's text comes the list of its scenes, so a new scene's words are never dropped"] = sorted(r.get("conflicts") or {}) == [body, entry] and new in r["conflicts"][entry]["text"]
    r = t.save()
    ck["(merged by the server, both are kept)"] = r["ok"] and pt(load(f"{two}/{body}")["text"]["premise"]) == "Mine" and "Priya wrote" in json.dumps(load(f"{two}/{body}")["scenes"])
    # a file the page read after someone changed it: it writes it anyway ("force"), but only once it has seen what is there
    a, now = Tab(s, "two"), stamps(s, "two", entry, body)
    a.thing("PUT", "chapters/m1", title="Something else")
    r = a.save(merge=False, force={entry: knows[entry]})
    ck["a file the page knows to be older than the one on disk is told too"] = list(r.get("conflicts") or {}) == [entry]
    r = a.save(merge=False, force={entry: now[entry]})
    ck["and is written once it knows it, changed or not"] = r.get("ok") is True and entry in r["files"]


def opened_before(ck, s, lib):
    """Pages opened before something big happened to the story."""
    late = Tab(s, "three")   # (three is still one file)
    o = Tab(s, "three", "Priya")
    o.thing("POST", "characters", name="Zed")
    o.save()
    late.thing("PUT", "chapters/m1", title="Late")
    r = late.save(merge=False, fresh=True)
    ck["a page that opened a story while it was one file is told every file once it is in pieces"] = CHAPTERS in (r.get("conflicts") or {}) and "Zed" in r["conflicts"]["index/cast.json"]["text"]
    four = f"{lib}/four"
    x = Tab(s, "four", "Priya")
    x.thing("PUT", "chapters/m1", title="Saved")
    x.save()
    name = json.loads(s.get("/api/stories/four/backups")[2])["backups"][0]["name"]
    st, r = s.post(f"/api/stories/four/backups/{name}/restore", {"writer": "Priya"})
    ck["a backup is restored at its own address"] = st == 200 and r == {"ok": True} and told(s, "/four/chapters")["chapters"][0]["title"] != "Saved"
    before = files_of(four)
    mine = plain(f"{four}/{CHAPTERS}"); base = json.dumps(mine); mine["moments"][0]["title"] = "From the old window"
    for mark, saves in (("", False), (None, True)):   # the mark its page was opened with: none, when it was opened before the restore; not given: opened now
        id_ = s.post("/api/stories/four/drafts", {"by": "Tester"} if mark is None else {"by": "Tester", "restored": mark})[1]["id"]
        s.post(f"/api/stories/four/drafts/{id_}/step", {"files": {CHAPTERS: json.dumps(mine)}, "bases": {CHAPTERS: base}})
        st, r = s.post(f"/api/stories/four/drafts/{id_}/save", {"by": "Tester", "merge": False})
        ck["a window opened after a restore saves" if saves else "a window opened before a restore can't save over it, even with a draft it began afterwards"] = r["ok"] is saves and (changed(before, four) != set()) is saves


def addresses(ck, s, lib):
    one, at = f"{lib}/one", "/api/stories/one"
    get = lambda path: (lambda r: (r[0], json.loads(r[2])))(s.get(at + path))
    st, f = get("/files/" + CHAPTERS)
    ck["a file of the story is read at its own address: words, stamp, fingerprint"] = st == 200 and f["ok"] and json.loads(f["text"]) == load(f"{one}/{CHAPTERS}") and f["stamp"] == stamps(s, "one", CHAPTERS)[CHAPTERS] and len(f["fp"]) == 16
    ck["one that isn't there has no words; one outside the story is refused"] = get("/files/entries/char--Nobody.json")[1]["text"] is None and get("/files/..%2Ftwo%2Fdata.json")[1]["ok"] is False and get("/files/backups/x.json")[1]["ok"] is False
    write_json(f"{one}/{CHAPTERS[:-5]} (Priya's conflicted copy 2026-12-25).json", dict(load(f"{one}/{CHAPTERS}"), arcs=[]))
    lost = get("/lost")[1]
    name = (lost.get("copies") or [{}])[0].get("copy", "")
    copy = "/lost/" + name.replace("/", "%2F").replace(" ", "%20")
    ck["copies a syncing service left are listed, read, and let go of"] = bool(name) and lost["lost"] == [] and json.loads(get(copy)[1]["text"])["arcs"] == [] and json.loads(s.req("DELETE", at + copy, "", headers={"X-TL": "1"})[2]) == {"ok": True} and get("/lost")[1]["copies"] == []
    ck["(let go of only with the page's header)"] = s.req("DELETE", at + "/lost/x")[0] == 403
    me = {"id": "abcd1234abcd1234", "name": "Sam"}
    seen = s.post(at + "/people", {"me": me})[1], s.post(at + "/people", {"me": dict(me, id="1234abcd1234abcd", name="Priya")})[1]
    ck["who else has the story open is told, and a window that closes is gone from the list"] = [p["name"] for p in seen[1]["people"]].count("Sam") == 1 and s.post(at + "/people", {"me": me, "leave": True})[1]["ok"] and os.listdir(f"{one}/.presence") == ["1234abcd1234abcd.json"]
    ck["the old addresses are gone"] = [s.post(p, {"op": "read", "path": CHAPTERS, "paths": []})[0] for p in ("/api/call/one", "/api/versions/one", "/api/version/one", "/api/library")] == [404] * 4
    ck["what isn't there is not found"] = [s.get(at + "/nonsense")[0], s.post(at + "/lost", {})[0], s.post(at + "/addons/nonsense", {})[0], s.get("/api/stories/nope/files/data.json")[0]] == [404] * 4


def window_group(Server, prefix):
    ck, lib = {}, tempfile.mkdtemp(prefix=prefix)
    for name in ("one", "two", "four"):
        write_layout4(f"{lib}/{name}", story(name.title()))
    write_json(f"{lib}/three/data.json", story("Three"))
    s = Server(lib)
    for part in (telling, scenes, opened_before, addresses):
        part(ck, s, lib)
    s.stop()
    plainly = Server(lib, env={"SCRIPTORIUM_CHECKS": ""})
    ck["a server not started for the checks has no single steps of a save"] = plainly.post("/api/test/call/one", {"op": "checks"})[0] == 404
    plainly.stop()
    return ck
