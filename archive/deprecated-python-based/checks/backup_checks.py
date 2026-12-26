"""Group "backup" of api_test.py: Site Settings > Storage > Back up everything and Read a backup back. A round trip byte for byte
(accented and non-Latin story names, older layouts, the settings without the port), what is left out (locks, presence, temporary
files, logs, the secret, old versions when asked), keep both / replace / skip, a story being saved, a stop part way at each point,
a damaged story among good ones, and every kind of hostile zip refused with nothing changed (backup_hostile_checks.py)."""
import json
import os
import re
import shutil
import tempfile
import zipfile
import io

from backup_kit import files_of, make, read_back, send
from backup_hostile_checks import hostile, damaged_story
from storyfixtures import story, write_json, write_layout2, write_layout3, write_layout4

LEFT = (".saving", ".presence/abc123def", "data.json.tmp", "notes.log", "entries/x.json.part", ".restored")


def library(lib):
    """Four stories (pieces, an accented name, a non-Latin name, an older layout) with old versions and files a backup leaves out."""
    write_layout4(f"{lib}/tale", story("Tale"))
    write_layout4(f"{lib}/tale/backups/data-20261101-090000", story("Tale in November"))
    write_json(f"{lib}/tale/versions/entries/episode--m1/20261101-090000.json", {"old": True})
    for rel in LEFT:
        os.makedirs(os.path.dirname(f"{lib}/tale/{rel}"), exist_ok=True)
        open(f"{lib}/tale/{rel}", "w").write("{}")
        os.utime(f"{lib}/tale/{rel}", (946684800, 946684800))   # (an old lock: nobody holds the turn)
    write_layout4(f"{lib}/café-crème", story("Café crème"))
    write_layout4(f"{lib}/物語-ひとつ", story("物語"))
    write_layout2(f"{lib}/older", story("Older layout"))
    write_layout3(f"{lib}/third", story("Third layout"))
    write_json(f"{lib}/.settings/configs/server.json", {"port": 7999, "requestsPerMinute": 5000})
    write_json(f"{lib}/.settings/feature-flags.json", {"maps": False})


def page_mark(s, folder):
    html = s.get("/story/" + folder + "/chart")[2].decode("utf-8")
    m = re.search(r"var SERVER = (\{.*?\});", html)
    return json.loads(m.group(1)).get("restored") if m else None


def backup_group(Server, prefix):
    ck = {}
    home, lib, lib2 = (tempfile.mkdtemp(prefix=prefix) for _ in range(3))
    os.makedirs(f"{home}/.Trash")
    library(lib)
    s = Server(lib, env={"HOME": home})
    try:
        s.get("/")   # (the stories' cards are written: they are part of each story as it is backed up)
        keep = {f: files_of(f"{lib}/{f}") for f in ("tale", "café-crème", "物語-ひとつ", "older", "third")}
        for f in LEFT:
            keep["tale"].pop(f, None)
        r, data = make(s, old_versions=True, settings=True)
        names = zipfile.ZipFile(io.BytesIO(data)).namelist() if data else []
        ck["Back up everything makes one zip of every story, and sends it"] = bool(data) and r.get("stories") == 5 and r.get("skipped") == []
        ck["accented and non-Latin story names are kept as they are"] = "stories/café-crème/data.json" in names and "stories/物語-ひとつ/data.json" in names
        ck["locks, presence files, temporary files, logs and the restore mark are left out"] = bool(names) and not any(n.endswith(tuple("/" + x for x in LEFT)) or "/.presence/" in n for n in names)
        ck["the secret is nowhere in it"] = bool(data) and s.token.encode() not in data
        z = zipfile.ZipFile(io.BytesIO(data)) if data else None
        ck["the settings are in it, never the port"] = bool(z) and json.loads(z.read("settings/configs/server.json")) == {"requestsPerMinute": 5000} and "settings/feature-flags.json" in names
        ck["the old versions are in it unless left out"] = "stories/tale/backups/data-20261101-090000/data.json" in names and "stories/tale/versions/entries/episode--m1/20261101-090000.json" in names
        ck["its list says each story, its title and date"] = bool(z) and {x["folder"]: x["title"] for x in json.loads(z.read("scriptorium-backup.json"))["stories"]}.get("café-crème") == "Café crème"
        ck["no half-made backup is left beside it"] = not [n for n in os.listdir(f"{lib}/.settings/backups") if n.endswith(".part")]
        r2, slim = make(s, old_versions=False)
        sn = zipfile.ZipFile(io.BytesIO(slim)).namelist() if slim else []
        ck["leaving out the old versions leaves out versions/ and backups/, nothing else"] = bool(sn) and not any("/versions/" in n or "/backups/" in n for n in sn) and "stories/tale/data.json" in sn and not any(n.startswith("settings/") for n in sn)
        ck["a backup is only sent by its own name"] = all(s.get("/api/backup/file?name=" + n)[0] == 404 for n in ("../../tale/data.json", "x.zip", "scriptorium-backup-1.zip"))
        ck["a stranger can neither make nor fetch nor send one"] = s.req("POST", "/api/backup/make", "{}", cookie=False)[0] in (401, 403) and s.get("/api/backup/file?name=" + r["name"], cookie=False)[0] in (401, 403) \
            and send(s, data, cookie=False)[0] in (401, 403) and s.req("POST", "/api/backup/make", "{}", headers={"X-TL": ""})[0] == 403
        held = s.post("/api/test/call/tale", {"op": "begin", "paths": [], "bases": {}, "writer": "Robin", "restored": "{}"})[1]
        r3, busy = make(s)
        s.post("/api/test/call/tale", {"op": "end", "lock": held.get("lock")})
        ck["a story being saved the whole time is named as left out, the others are backed up"] = [x["folder"] for x in r3.get("skipped", [])] == ["tale"] and busy is not None and "stories/tale/data.json" not in zipfile.ZipFile(io.BytesIO(busy)).namelist()
    finally:
        s.stop()
    t = Server(lib2, env={"HOME": home})
    try:
        st, p = send(t, data)
        rows = {x["folder"]: x for x in p.get("stories", [])}
        ck["the preview lists the stories, their titles and dates, and that none is here yet"] = st == 200 and set(rows) == set(keep) and rows["物語-ひとつ"]["title"] == "物語" and re.match(r"\d{4}-\d\d-\d\dT", rows["tale"]["saved"]) and not any(x["exists"] or x["damaged"] for x in rows.values())
        ck["nothing is read back by the preview"] = not [n for n in os.listdir(lib2) if not n.startswith(".")]
        r = read_back(t, p.get("token"), settings=True)
        ck["every story comes back byte for byte (older layouts too)"] = r.get("ok") and all(x["done"] == "added" for x in r["stories"]) and all(files_of(f"{lib2}/{f}") == keep[f] for f in keep)
        ck["the settings come back when ticked, never the port"] = json.load(open(f"{lib2}/.settings/configs/server.json")) == {"requestsPerMinute": 5000} and json.load(open(f"{lib2}/.settings/feature-flags.json")) == {"maps": False}
        listed = json.loads(re.search(rb"window.__LIB=(.*?);window.__TL_SERVER", t.get("/")[2]).group(1))["stories"]
        ck["the stories read back are listed and open"] = len(listed) == 5 and t.get("/story/older/chart")[0] == 200
        ck["nothing is left half done beside the stories"] = not os.path.exists(f"{lib2}/.reading-backup") and not os.listdir(f"{lib2}/.settings/backup-incoming")
        ck["a backup read back once is no longer waiting"] = read_back(t, p.get("token")).get("ok") is False
    finally:
        t.stop()
    choices(Server, lib, home, data, keep, ck)
    stops(Server, prefix, home, data, keep, ck)
    hostile(Server, prefix, ck)
    damaged_story(Server, prefix, ck)
    for d in (home, lib, lib2):
        shutil.rmtree(d, ignore_errors=True)
    return ck


def choices(Server, lib, home, data, keep, ck):
    """Reading the backup back over the library it came from: replace, keep both (the default), skip."""
    write_layout4(f"{lib}/tale", story("Tale changed since"))
    shutil.rmtree(f"{lib}/tale/bodies")
    now = files_of(f"{lib}/物語-ひとつ")
    s = Server(lib, env={"HOME": home})
    try:
        mark0 = page_mark(s, "tale")
        st, p = send(s, data)
        rows = {x["folder"]: x for x in p.get("stories", [])}
        ck["the preview says which stories are already here"] = st == 200 and all(x["exists"] for x in rows.values())
        r = read_back(s, p.get("token"), {"tale": "replace", "物語-ひとつ": "skip"})
        done = {x["folder"]: x for x in r.get("stories", [])}
        ck["replace puts the backup's story in its place"] = done.get("tale", {}).get("done") == "replaced" and {k: v for k, v in files_of(f"{lib}/tale", skip=("backups", "versions")).items() if k != ".restored"} == {k: v for k, v in keep["tale"].items() if not k.startswith(("backups/", "versions/"))}
        kept = [n for n in os.listdir(f"{lib}/tale/backups") if n.endswith("-before-restore")]
        ck["replace keeps the story that was here first, as Restore does"] = len(kept) == 1 and json.load(open(f"{lib}/tale/backups/{kept[0]}/data.json"))["meta"]["title"] == "Tale changed since" and os.path.isdir(f"{lib}/tale/backups/data-20261101-090000")
        ck["the story that was replaced is in the Trash too"] = any(n.startswith("tale") for n in os.listdir(f"{home}/.Trash"))
        ck["a page that opened the story before may not save over the one read back"] = page_mark(s, "tale") not in (None, "", mark0)
        ck["keep both (the default) adds it beside under a name of its own"] = done.get("café-crème", {}).get("done") == "added" and done["café-crème"]["as"] == "café-crème-from-backup" and files_of(f"{lib}/café-crème-from-backup") == keep["café-crème"]
        ck["skip leaves the story here as it is"] = done.get("物語-ひとつ", {}).get("done") == "skipped" and files_of(f"{lib}/物語-ひとつ") == now
    finally:
        s.stop()


def stops(Server, prefix, home, data, keep, ck):
    """A stop part way (the program killed) leaves nothing half done: SCRIPTORIUM_BACKUP_FAULT."""
    lib = tempfile.mkdtemp(prefix=prefix)
    write_layout4(f"{lib}/one", story("One"))
    write_layout4(f"{lib}/two", story("Two"))
    s = Server(lib, env={"HOME": home, "SCRIPTORIUM_BACKUP_FAULT": "crash-make"})
    try:
        s.post("/api/backup/make", {})
    except Exception:
        pass
    s.proc.wait(timeout=20)
    ck["a backup stopped part way is never given a backup's name"] = not [n for n in os.listdir(f"{lib}/.settings/backups") if n.endswith(".zip")]
    s = Server(lib, env={"HOME": home})
    ck["what was left of it is cleared at the next start"] = os.listdir(f"{lib}/.settings/backups") == []
    s.stop()
    fresh = tempfile.mkdtemp(prefix=prefix)
    s = Server(fresh, env={"HOME": home, "SCRIPTORIUM_BACKUP_FAULT": "crash-staged-2"})
    token = send(s, data)[1].get("token")
    try:
        s.post("/api/backup/read", {"token": token})
    except Exception:
        pass
    s.proc.wait(timeout=20)
    s = Server(fresh, env={"HOME": home})
    there = [n for n in os.listdir(fresh) if not n.startswith(".")]
    ck["a read stopped part way: the stories already in are whole, the one half read is gone"] = len(there) == 1 and files_of(f"{fresh}/{there[0]}") == keep[there[0]] and not os.path.exists(f"{fresh}/.reading-backup")
    s.stop()
    write_layout4(f"{fresh}/tale", story("Tale here"))
    before = {k: v for k, v in files_of(f"{fresh}/tale").items() if k != "card.json"}
    s = Server(fresh, env={"HOME": home, "SCRIPTORIUM_BACKUP_FAULT": "crash-aside"})
    token = send(s, data)[1].get("token")
    try:
        s.post("/api/backup/read", {"token": token, "choices": {"tale": "replace"}})
    except Exception:
        pass
    s.proc.wait(timeout=20)
    ck["(the stop came with the story here moved aside)"] = not os.path.exists(f"{fresh}/tale")
    s = Server(fresh, env={"HOME": home})
    ck["a replace stopped part way: the story here comes back at the next start, its words unchanged"] = {k: v for k, v in files_of(f"{fresh}/tale", skip=("backups",)).items() if k != "card.json"} == {k: v for k, v in before.items() if not k.startswith("backups/")} and not os.path.exists(f"{fresh}/.reading-backup")
    s.stop()
    shutil.rmtree(lib, ignore_errors=True)
    shutil.rmtree(fresh, ignore_errors=True)
