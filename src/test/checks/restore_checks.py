"""Group "restore" of api_test.py: File ▸ Restore a Previous Version… on the server. The list of backups, restoring both kinds and
coming back through the -before-restore copy, shortcuts, the save turn, the oldest of 60 backups, no lost saves afterwards, and a
second window that opened the story before the restore. (What a failure or a stop part way leaves: restore_repair_checks.py.)"""
import json
import os
import re
import shutil
import tempfile

from storyfixtures import disk_stamp, load_json, story, write_json, write_layout4

STORY_ITEMS = ("data.json", "index", "chart", "entries", "bodies", "snaps", "details")


def files_of(folder):
    """Every story file of a story folder (data.json and the piece folders), {path: bytes}: what a restore may change."""
    out = {}
    for top in STORY_ITEMS:
        p = os.path.join(folder, top)
        if os.path.isfile(p):
            out[top] = open(p, "rb").read()
        for d, _, fs in os.walk(p) if os.path.isdir(p) else ():
            for n in fs:
                out[os.path.relpath(os.path.join(d, n), folder).replace(os.sep, "/")] = open(os.path.join(d, n), "rb").read()
    return out


def chapters(title, n):
    """The fixture story with its first n chapters."""
    return story(title, lambda d: d.update(moments=d["moments"][:n]))


def op(s, folder, m):
    return s.post("/api/test/call/" + folder, m)[1]


def page_mark(s, folder):
    """The restore mark the story page is given (SERVER.restored), as a window that opens it now gets it."""
    html = s.get("/story/" + folder + "/chart")[2].decode("utf-8")
    m = re.search(r"var SERVER = (\{.*?\});", html)
    return json.loads(m.group(1)).get("restored") if m else None


def save(s, folder, path, files):
    """One save as the page makes it: begin, write each file, end. Answers begin's answer."""
    bases = {rel: disk_stamp(path, rel) for rel in files}
    b = op(s, folder, {"op": "begin", "paths": list(files), "bases": bases, "writer": "Tester", "restored": page_mark(s, folder)})
    for rel, o in files.items() if b.get("ok") else ():
        op(s, folder, {"op": "write", "path": rel, "text": json.dumps(o), "lock": b["lock"], "base": bases[rel]})
    if b.get("ok"):
        op(s, folder, {"op": "end", "lock": b["lock"]})
    return b


def listed(s, folder):
    r = json.loads(s.get(f"/api/stories/{folder}/backups")[2] or b"{}")
    return {b["name"]: b for b in r["backups"]} if "backups" in r else None


def restore_group(Server, prefix):
    ck = {}
    lib = tempfile.mkdtemp(prefix=prefix)
    tale, old = f"{lib}/tale", f"{lib}/old"
    write_layout4(tale, chapters("Tale now", 8))
    write_layout4(f"{tale}/backups/data-20261101-090000", chapters("Tale in November", 3))
    write_json(f"{tale}/backups/data-20261210-120000.json", chapters("Tale whole, December", 5))
    write_layout4(f"{tale}/backups/data-20261205-080000-before-restore", chapters("Tale before a restore", 4))
    write_json(f"{tale}/backups/data-20261215-100000.json", {"version": 2, "moments": []})   # a format the app can't open
    write_json(f"{tale}/backups/data-20261216-100000.json", dict(chapters("x", 2), meta={"title": "index", "layout": 3}))   # an index alone
    os.makedirs(f"{tale}/backups/data-20261217-100000")   # a folder copy with no data.json
    write_layout4(f"{tale}/backups/data-20261218-100000", chapters("damaged", 2))
    open(f"{tale}/backups/data-20261218-100000/entries/episode--m1.json", "w").write("{not json")
    write_layout4(f"{tale}/backups/data-notadate", chapters("no date", 2))
    write_layout4(f"{tale}/backups/data-20261219-100000", chapters("shortcut inside", 2))
    write_json(f"{tale}/backups/data-20260101-000000.json", chapters("old-looking name", 1))
    os.utime(f"{tale}/backups/data-20260101-000000.json", (2000000000, 2000000000))   # changed last of all: still listed by its name's date
    write_json(f"{old}/data.json", chapters("Old layout now", 6))
    write_json(f"{old}/backups/data-20261201-100000.json", chapters("Old layout earlier", 2))
    write_layout4(f"{old}/backups/data-20261202-100000", chapters("Old as pieces", 7))
    os.symlink(f"{old}/backups", f"{tale}/backups/data-20261219-100000/index/elsewhere")
    s = Server(lib)
    got = listed(s, "tale") or {}
    ck["the list: the folder copies and whole-story files that can be opened, newest first by the dates in their names"] = list(got) == ["data-20261210-120000.json", "data-20261205-080000-before-restore", "data-20261101-090000", "data-20260101-000000.json"]
    b1, b2 = got.get("data-20261101-090000", {}), got.get("data-20261210-120000.json", {})
    ck["each says its date, chapters, characters and words, and whether it was kept before a restore"] = b1.get("date") == "2026-11-01T09:00" and b1.get("chapters") == 3 and b1.get("characters") == 8 and b1.get("words", 0) > 0 and b2.get("chapters") == 5 and b2.get("kind") == "file" and b2.get("words", 0) > 0 and got.get("data-20261205-080000-before-restore", {}).get("beforeRestore") is True and b1.get("beforeRestore") is False
    ck["left out: damaged, other formats, no data.json, no date in the name, a shortcut inside"] = not any(n in got for n in ("data-20261215-100000.json", "data-20261216-100000.json", "data-20261217-100000", "data-20261218-100000", "data-notadate", "data-20261219-100000"))
    before = files_of(tale)
    bad = [op(s, "tale", {"op": "restore", "name": n}) for n in ("../old/backups/data-20261201-100000.json", "data-20261219-100000", "data-20261215-100000.json", "/etc/passwd", "backups/data-20261101-090000", "", 5, None)]
    ck["a name with a path, or not in the story's own list, is refused and nothing changes"] = all(r.get("ok") is False and r.get("error") for r in bad) and files_of(tale) == before
    r = op(s, "tale", {"op": "restore", "name": "data-20261101-090000"})
    ck["with a shortcut anywhere in the backups folder, a restore is refused and nothing changes"] = r.get("ok") is False and "shortcut" in (r.get("error") or "") and files_of(tale) == before
    shutil.rmtree(f"{tale}/backups/data-20261219-100000")
    os.symlink(f"{old}/backups/data-20261201-100000.json", f"{tale}/backups/data-20261220-100000.json")
    ck["a backup that is itself a shortcut is not listed"] = "data-20261220-100000.json" not in (listed(s, "tale") or {})
    ck["and a restore of it is refused"] = op(s, "tale", {"op": "restore", "name": "data-20261220-100000.json"}).get("ok") is False and files_of(tale) == before
    os.remove(f"{tale}/backups/data-20261220-100000.json")
    os.rename(f"{old}/backups", f"{lib}/elsewhere")
    os.symlink(f"{lib}/elsewhere", f"{old}/backups")
    ck["a backups folder that is a shortcut: nothing listed, restore refused"] = listed(s, "old") == {} and op(s, "old", {"op": "restore", "name": "data-20261201-100000.json"}).get("ok") is False
    os.remove(f"{old}/backups")
    os.rename(f"{lib}/elsewhere", f"{old}/backups")
    held = op(s, "tale", {"op": "begin", "paths": [], "bases": {}, "writer": "Robin"})
    r = op(s, "tale", {"op": "restore", "name": "data-20261101-090000"})
    ck["while someone holds the save turn, nothing is restored and it says who"] = r.get("ok") is False and (r.get("busy") or {}).get("by") == "Robin" and files_of(tale) == before
    op(s, "tale", {"op": "end", "lock": held.get("lock")})
    save(s, "tale", tale, {"entries/episode--m1.json": dict(load_json(f"{tale}/entries/episode--m1.json"), note="saved")})   # history to keep straight
    mark0, now = page_mark(s, "tale"), files_of(tale)
    r = op(s, "tale", {"op": "restore", "name": "data-20261101-090000", "writer": "Tester"})
    ck["a folder copy is restored: the story's files are exactly the backup's"] = r.get("ok") is True and files_of(tale) == files_of(f"{tale}/backups/data-20261101-090000")
    kept = [n for n in os.listdir(f"{tale}/backups") if n.endswith("-before-restore") and n != "data-20261205-080000-before-restore"]
    ck["the version there before is kept as a -before-restore folder copy, listed first"] = len(kept) == 1 and files_of(f"{tale}/backups/{kept[0]}") == now and list(listed(s, "tale") or {"": 0})[0] == kept[0]
    ck["no temporary folders are left"] = not any(os.path.exists(f"{tale}/{t}") for t in (".restoring", ".restoring-old", ".restoring-done"))
    ck["the card says the restored title and chapters"] = load_json(f"{tale}/card.json", {}).get("title") == "Tale in November" and load_json(f"{tale}/card.json", {}).get("chapters") == 3
    ck["the next opening reports no lost saves"] = op(s, "tale", {"op": "checks"}).get("lost") == []
    ck["a page opened now gets a new restore mark"] = page_mark(s, "tale") not in (None, "", mark0)
    r = op(s, "tale", {"op": "restore", "name": kept[0] if kept else "?"})
    ck["going back through the -before-restore copy brings back the story byte for byte"] = r.get("ok") is True and files_of(tale) == now
    ck["and still no lost saves"] = op(s, "tale", {"op": "checks"}).get("lost") == []
    r = op(s, "tale", {"op": "restore", "name": "data-20261210-120000.json"})
    ck["a whole-story file is restored as data.json alone, the pieces gone"] = r.get("ok") is True and list(files_of(tale)) == ["data.json"] and load_json(f"{tale}/data.json", {}).get("meta", {}).get("title") == "Tale whole, December"
    ck["the story opens after it, with no lost saves"] = s.get("/story/tale/chart")[0] == 200 and op(s, "tale", {"op": "checks"}).get("lost") == []
    o_now = load_json(f"{old}/data.json")
    r = op(s, "old", {"op": "restore", "name": "data-20261202-100000"})
    wb = [n for n in os.listdir(f"{old}/backups") if n.endswith("-before-restore.json")]
    ck["an older layout's story is kept as one whole-story file, then a folder copy restored"] = r.get("ok") is True and len(wb) == 1 and load_json(f"{old}/backups/{wb[0]}") == o_now and files_of(old) == files_of(f"{old}/backups/data-20261202-100000")
    r = op(s, "old", {"op": "restore", "name": wb[0] if wb else "?"})
    ck["coming back through it gives the whole story as it was"] = r.get("ok") is True and load_json(f"{old}/data.json") == o_now and list(files_of(old)) == ["data.json"]
    s.stop()
    second_window(Server, lib, ck)
    oldest_of_60(Server, lib, ck)
    shutil.rmtree(lib, ignore_errors=True)
    return ck


def second_window(Server, lib, ck):
    """A window that opened the story before a restore may not save over the restored story, nor mix its pieces into it."""
    write_layout4(f"{lib}/w4", chapters("Pieces now", 8))
    write_layout4(f"{lib}/w4/backups/data-20261101-090000", chapters("Pieces earlier", 2))
    write_json(f"{lib}/w1/data.json", chapters("Whole now", 8))
    write_json(f"{lib}/w1/backups/data-20261101-090000.json", chapters("Whole earlier", 2))
    s = Server(lib)
    for f, kind in (("w4", "folder copy"), ("w1", "whole-story file")):
        path = f"{lib}/{f}"
        mark, stamps = page_mark(s, f), {rel: disk_stamp(path, rel) for rel in files_of(path)}
        ck[f"{kind}: restored"] = op(s, f, {"op": "restore", "name": os.listdir(f"{path}/backups")[0]}).get("ok") is True
        after = files_of(path)
        paths = ["data.json", "index/chapters.json"] if f == "w4" else ["data.json"]
        begin = {"op": "begin", "paths": paths, "bases": {p: stamps.get(p) for p in paths}, "writer": "Other window", "restored": mark, "fresh": f == "w1", "migrate": f == "w1"}
        r = op(s, f, begin)
        ck[f"{kind}: a window opened before is refused, with no merge offered and nothing written"] = r.get("ok") is False and r.get("restored") is True and "conflicts" not in r and "Export a Copy" in (r.get("error") or "") and files_of(path) == after
        r = op(s, f, dict(begin, restored=None))
        ck[f"{kind}: a save that sends no mark at all is refused too"] = r.get("ok") is False and r.get("restored") is True and files_of(path) == after
        held = op(s, f, dict(begin, restored=page_mark(s, f), bases={p: disk_stamp(path, p) for p in paths}, fresh=False, migrate=False))
        ck[f"{kind}: the refused saves let the turn go, and a window opened after the restore saves as usual"] = held.get("ok") is True
        op(s, f, {"op": "end", "lock": held.get("lock")})
    s.stop()


def oldest_of_60(Server, lib, ck):
    """The oldest of 60 folder copies: keeping the version there now trims it away, so it must be copied first."""
    path = f"{lib}/sixty"
    write_layout4(path, chapters("Sixty now", 8))
    write_layout4(f"{path}/backups/data-20260101-000000", chapters("The oldest", 1))
    for i in range(1, 60):
        shutil.copytree(f"{path}/backups/data-20260101-000000", f"{path}/backups/data-20260102-{i:06d}")
    s = Server(lib)
    want = files_of(f"{path}/backups/data-20260101-000000")
    r = op(s, "sixty", {"op": "restore", "name": "data-20260101-000000"})
    folders = [n for n in os.listdir(f"{path}/backups") if os.path.isdir(f"{path}/backups/{n}")]
    ck["restoring the oldest of 60 backups works, though keeping the current version trims it away"] = r.get("ok") is True and files_of(path) == want and "data-20260101-000000" not in folders and len(folders) == 60
    s.stop()
