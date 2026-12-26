"""Group "server" of api_test.py: the local Python server's own scenario, passed by the Java server: saves, every op, versions, presence, suggestions."""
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



def group_server():
    """The local server's own checks (the same scenario the Python server passes), run against the Java server: a scratch library, talked to like a browser would."""
    import base64, http.client, socket, time, urllib.parse
    tmp = tempfile.mkdtemp(prefix=TMP_PREFIX)
    proc = None
    try:
        lib = f"{tmp}/lib"
        write_json(f"{lib}/the-salt-road/data.json", story())
        os.makedirs(f"{tmp}/home/.Trash")
        s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close()
        env = dict(os.environ, TIMELINE_DATA_DIR=lib, SCRIPTORIUM_CHECKS="1", HOME=f"{tmp}/home")
        proc = subprocess.Popen([starter(HOME), "--port", str(port), "--no-open"], stdout=subprocess.PIPE, text=True, env=dict(env, SCRIPTORIUM_DATA_DIR=lib, SCRIPTORIUM_CLASSES=CLASSES))
        line = ""
        while "?t=" not in line:   # (the secret is on whichever line prints the link, and the port is the one in it: review 2026-12-09 #32)
            line = proc.stdout.readline()
            if not line:
                break
        m = re.search(r":(\d+)/\?t=([\w-]+)", line)
        token = m.group(2) if m else ""
        port = int(m.group(1)) if m else port
        ck = {}

        def req(method, path, body=None, headers=None, cookie=True, host=None):
            c = http.client.HTTPConnection("127.0.0.1", port, timeout=10)
            h = dict(headers or {})
            if cookie:
                h["Cookie"] = f"tl{port}=" + token
            if host:
                h["Host"] = host
            try:
                c.request(method, path, body=body, headers=h)
                r = c.getresponse()
                data = r.read()
            except (http.client.HTTPException, OSError):   # the server dropped the request unanswered: status 0, a failed check, never a stopped run
                return 0, {}, b""
            return r.status, r.headers, data   # (header names in any case, as HTTP says: Java writes Set-cookie)
        def post_save(folder, text, headers=None, cookie=True):
            """A save file by file at /api/test/call (begin, write each file, remove, end), answered the way the checks read it: 200 with
            each file's stamp, 409 with the files someone else changed (their words and stamp), 400 when refused, 403 without the header or cookie
            (review 2026-12-09 mac/web #27: the one-request /api/save the page never used is gone)."""
            path = "/api/test/call/" + urllib.parse.quote(folder)
            def call(m):
                st, _, b = req("POST", path, json.dumps(m), headers, cookie=cookie)
                try:
                    return st, json.loads(b or b"{}")
                except ValueError:
                    return st, {}
            try:
                m = json.loads(text); files, removed, bases = m["files"], m.get("removed") or [], m.get("bases") or {}
                assert isinstance(files, dict) and isinstance(removed, list)
            except (ValueError, KeyError, TypeError, AssertionError):   # (still asked, so a missing header or cookie is answered as such)
                st, b = call({"op": "begin", "paths": [], "bases": {}, "writer": "Tester"})
                if b.get("lock"):
                    call({"op": "end", "lock": b["lock"]})
                return (st if st != 200 else 400), {}, b'{"error": "That is not a story file."}'
            fresh = bool(m.get("fresh"))
            st, b = call({"op": "begin", "paths": list(files) + removed, "bases": bases, "fresh": fresh, "migrate": bool(m.get("migrate")), "writer": m.get("writer") or "Tester"})
            if st != 200:
                return st, {}, json.dumps(b).encode()
            if b.get("conflicts") is not None and not b.get("ok"):
                conf = {p: {"text": call({"op": "read", "path": p})[1].get("text"), "stamp": s} for p, s in b["conflicts"].items()}
                return 409, {}, json.dumps({"ok": False, "error": "Someone else changed this story.", "conflicts": conf}).encode()
            if not b.get("ok"):
                return 400, {}, json.dumps(b).encode()
            lock, stamps = b.get("lock"), {}
            for p in sorted(files, key=lambda x: x == "data.json"):   # (data.json last, as the page writes it)
                _, w = call({"op": "write", "path": p, "text": files[p], "lock": lock, "fresh": fresh})
                if not w.get("ok"):
                    call({"op": "end", "lock": lock})
                    return 400, {}, json.dumps(w).encode()
                stamps[p] = w.get("stamp")
            for p in removed:
                call({"op": "remove", "path": p, "lock": lock})
                stamps[p] = None
            _, e = call({"op": "end", "lock": lock, "card": m.get("card")})
            return 200, {}, json.dumps({"ok": True, "stamps": stamps, "time": e.get("time")}).encode()
        ck["it started and printed a link with a secret"] = bool(token)
        ck["the link it prints is http://scriptorium.localhost:<port>/ (any .localhost name is this computer)"] = line.strip().endswith(f"http://scriptorium.localhost:{port}/?t={token}")
        ck["it answers at scriptorium.localhost (and still at 127.0.0.1 and localhost), and refuses any other name"] = req("GET", "/", host=f"scriptorium.localhost:{port}")[0] == 200 and req("GET", "/", host=f"localhost:{port}")[0] == 200 and req("GET", "/")[0] == 200 and req("GET", "/", host=f"evil.example:{port}")[0] in (400, 403, 421)
        ck["no secret, no access"] = req("GET", "/", cookie=False)[0] == 401
        st, hd, _ = req("GET", "/?t=" + token, cookie=False)
        ck["the link sets a cookie and goes to the stories"] = st == 303 and f"tl{port}=" in hd.get("Set-Cookie", "") and "HttpOnly" in hd.get("Set-Cookie", "")
        ck["#16 (2026-12-09) the secret's cookie is named after this server's port, so another server's cookie on scriptorium.localhost does not replace it"] = req("GET", "/", cookie=False, headers={"Cookie": f"tl{port + 1}=someone-elses; tl{port}={token}"})[0] == 200 and req("GET", "/", cookie=False, headers={"Cookie": f"tl={token}"})[0] == 401
        st, _, body = req("GET", "/")
        ck["the stories screen lists the story"] = st == 200 and b"The Salt Road" in body and b"__LIB" in body
        def put_card(path, v):
            with open(path, "w", encoding="utf-8") as f:
                f.write(v if isinstance(v, str) else json.dumps(v))
        cardp = f"{lib}/the-salt-road/card.json"
        card = json.load(open(cardp, encoding="utf-8")) if os.path.exists(cardp) else {}
        ck["listing writes a small card.json: version, folder, title, number of chapters, when last saved, and nothing else"] = sorted(card) == ["chapters", "folder", "saved", "title", "v"] and isinstance(card.get("saved"), int) and card.get("v") == 1 and card.get("folder") == "the-salt-road" and card.get("title") == "The Salt Road" and card.get("chapters") == 8
        put_card(cardp, dict(card, title="From the card"))
        ck["the card is trusted: the stories screen does not open the story to draw its card"] = b"From the card" in req("GET", "/")[2]
        put_card(cardp, dict(card, folder="another-story", title="A copied card"))
        st, _, body = req("GET", "/")
        ck["a card that names another folder (a story copied by hand) is ignored and made again"] = b"A copied card" not in body and b"The Salt Road" in body and json.load(open(cardp, encoding="utf-8")).get("folder") == "the-salt-road"
        put_card(cardp, "not json {")
        ck["a damaged card is treated as missing and made again"] = b"The Salt Road" in req("GET", "/")[2] and json.load(open(cardp, encoding="utf-8")).get("v") == 1
        os.remove(cardp)
        ck["a missing card is made again"] = b"The Salt Road" in req("GET", "/")[2] and os.path.exists(cardp)
        ck["the page's story list carries no counts of characters, scenes or words"] = b'"characters"' not in req("GET", "/")[2].split(b"__LIB")[0] and not re.search(rb'"(characters|scenes|words)":\s*\d', req("GET", "/")[2].split(b"window.__LIB")[-1].split(b"</script>")[0])
        ck["another host name is refused"] = req("GET", "/", host="evil.example")[0] == 403
        st, _, body = req("GET", "/story/the-salt-road/chart")
        page = body.decode("utf-8", "replace")
        ck["a story opens in the editor page, with no stamp in its settings"] = st == 200 and "Silver compass" in page and "var SERVER = {" in page and '"stamp"' not in page
        stf, hdf, bodyf = req("GET", "/favicon.png", cookie=False)
        ck["the browser tab gets the app icon (served without the secret: it is only a picture)"] = stf == 200 and bodyf[:4] == b"\x89PNG" and "image/png" in str(hdf)
        ck["the stories screen and the editor page both point to the icon"] = b'href="/favicon.png"' in req("GET", "/")[2] and 'href="/favicon.png"' in page
        ck["a story that does not exist is a 404"] = req("GET", "/story/nope")[0] == 404 and req("GET", "/story/..%2F..%2Fetc")[0] == 404
        d = story("Edited In The Browser")
        text = json.dumps(d)
        ck["saving needs the page's own header"] = post_save("the-salt-road", text)[0] == 403
        ck["saving needs the cookie"] = post_save("the-salt-road", text, {"X-TL": "1"}, cookie=False)[0] == 403
        SR = f"{lib}/the-salt-road"
        st, _, body = post_save("the-salt-road", save4(SR, d, fresh=True, migrate=True), {"X-TL": "1"})
        ans = json.loads(body or b"{}")
        on_disk = json.load(open(f"{SR}/data.json", encoding="utf-8"))
        ck["a save is written, says who saved each file and when, and answers with each file's new stamp"] = st == 200 and ans.get("ok") and on_disk["meta"]["title"] == "Edited In The Browser" and on_disk.get("_by") == "Tester" and ans.get("stamps", {}).get("data.json") == disk_stamp(SR, "data.json")
        ck["after a save the stories screen shows the new title"] = b"Edited In The Browser" in req("GET", "/")[2]
        bks = os.listdir(f"{SR}/backups")
        old_copy = json.load(open(f"{SR}/backups/{bks[0]}", encoding="utf-8")) if len(bks) == 1 else {}
        ck["the first save of an old single-file story keeps that file as a backup (before-split), whole, with its details inside"] = len(bks) == 1 and "before-split" in bks[0] and old_copy.get("meta", {}).get("title") == "The Salt Road" and bool(old_copy.get("details"))
        ck["the story is now kept in pieces (layout 4): data.json holds only the title and settings; every area, chapter chart, description and text is its own file"] = on_disk["meta"].get("layout") == 4 and not any(k in on_disk for k in ("moments", "entities", "keys", "details")) and sorted(os.listdir(f"{SR}/index")) == sorted(p.split("/")[1] for p, _ in AREAS) and sorted(os.listdir(f"{SR}/bodies")) == sorted(detail_file(k) for k in d["details"]) and len(os.listdir(f"{SR}/chart")) > 0
        st, _, again = req("GET", "/story/the-salt-road/chart")
        ck["the story opens as its files with their stamps, for the page to put together, and with who is saving"] = st == 200 and b'"__pieces": 4' in again and b"Silver compass" in again and b'"stamps"' in again and b'"writer"' in again
        ck["a save writes no story.html, and removes an old one"] = not os.path.exists(f"{SR}/story.html")
        st, _, vbody = req("POST", "/api/viewable/the-salt-road", text, {"X-TL": "1"})
        ck["a viewable copy is made from what the page sends: the story inside, no server settings, nothing written to the folder"] = st == 200 and b"Edited In The Browser" in vbody and not os.path.exists(f"{SR}/story.html")
        ck["a viewable copy needs the page's own header, a real story and a real story folder"] = req("POST", "/api/viewable/the-salt-road", text)[0] == 403 and req("POST", "/api/viewable/the-salt-road", "[1]", {"X-TL": "1"})[0] == 400 and req("POST", "/api/viewable/nope", text, {"X-TL": "1"})[0] == 400
        # only what changed is written, and each replaced file is kept as an earlier version
        mira, m2 = f"bodies/{detail_file('char:Mira')}", f"bodies/{detail_file('episode:m2')}"
        m2_doc = json.load(open(f"{SR}/{m2}", encoding="utf-8"))
        write_json(f"{SR}/{m2}", dict(m2_doc, marker="untouched"))
        d2 = copy.deepcopy(d); d2["details"]["char:Mira"]["text"]["premise"] = "Changed premise"
        st, _, body = post_save("the-salt-road", save4(SR, d2, only={mira}), {"X-TL": "1"})
        vers = os.listdir(f"{SR}/versions/bodies/char--Mira") if os.path.isdir(f"{SR}/versions/bodies/char--Mira") else []
        ck["a save writes only the files that changed; another is left exactly as it was"] = st == 200 and json.load(open(f"{SR}/{mira}", encoding="utf-8"))["text"]["premise"] == "Changed premise" and json.load(open(f"{SR}/{m2}", encoding="utf-8")).get("marker") == "untouched"
        olds = [json.load(open(f"{SR}/versions/bodies/char--Mira/{v}", encoding="utf-8")) for v in vers]   # (every saved version is kept, the new one too)
        ck["the file it replaced is kept as an earlier version, saying who saved that one"] = any(o.get("_by") == "Tester" and o["text"]["premise"] != "Changed premise" for o in olds)
        st, _, vb = req("GET", "/api/stories/the-salt-road/history/" + mira)
        vl = json.loads(vb or b"{}").get("versions", [])
        older = [v for v in vl if "Changed premise" not in (json.loads(req("GET", f"/api/stories/the-salt-road/history/{mira}/{v['name']}")[2] or b"{}").get("text") or "Changed premise")]
        st2, _, vt = req("GET", f"/api/stories/the-salt-road/history/{mira}/{older[0]['name'] if older else ''}")
        ck["the earlier versions can be listed (who, when) and read, and nothing outside the story can be asked for"] = st == 200 and len(vl) >= 1 and all(v["by"] == "Tester" for v in vl) and st2 == 200 and "Changed premise" not in (json.loads(vt or b"{}").get("text") or "Changed premise") and json.loads(req("GET", "/api/stories/the-salt-road/history/..%2F..%2Fetc.json/x.json")[2]) == {"versions": []}
        # a file someone else changed since it was read is never overwritten unseen
        stale = disk_stamp(SR, mira)
        theirs_doc = json.load(open(f"{SR}/{mira}", encoding="utf-8")); theirs_doc["text"]["premise"] = "Their premise"; theirs_doc["_by"] = "Priya"
        time.sleep(0.01); write_json(f"{SR}/{mira}", theirs_doc)
        d3 = copy.deepcopy(d2); d3["details"]["char:Mira"]["text"]["premise"] = "My premise"
        st, _, body = post_save("the-salt-road", save4(SR, d3, only={mira}, bases={mira: stale}), {"X-TL": "1"})
        cf = json.loads(body or b"{}").get("conflicts", {})
        ck["a file someone else changed since it was read is refused, nothing is written, and their file and stamp come back to be merged"] = st == 409 and mira in cf and "Their premise" in (cf[mira].get("text") or "") and cf[mira].get("stamp") == disk_stamp(SR, mira) and json.load(open(f"{SR}/{mira}", encoding="utf-8"))["text"]["premise"] == "Their premise"
        st, _, body = post_save("the-salt-road", save4(SR, d3, only={mira}, bases={mira: cf.get(mira, {}).get("stamp")}), {"X-TL": "1"})
        ck["with their stamp (after merging) the save goes through"] = st == 200 and json.load(open(f"{SR}/{mira}", encoding="utf-8"))["text"]["premise"] == "My premise"
        st, _, body = post_save("the-salt-road", save4(SR, d3, only=set(), removed=[m2], bases={m2: "1:1"}), {"X-TL": "1"})
        ck["removing a file someone else changed is refused too"] = st == 409 and os.path.exists(f"{SR}/{m2}")
        st, _, body = post_save("the-salt-road", save4(SR, d3, only=set(), removed=[m2]), {"X-TL": "1"})
        ck["a file the page says is gone is deleted (and kept as an earlier version)"] = st == 200 and not os.path.exists(f"{SR}/{m2}") and os.path.isdir(f"{SR}/versions/bodies/episode--m2")
        os.makedirs(f"{SR}/details", exist_ok=True); open(f"{SR}/details/stray.json", "w").write("{}")
        st, _, body = post_save("the-salt-road", save4(SR, d, fresh=True), {"X-TL": "1"})
        # (web-java, review 2026-12-09 #1: this story is already in pieces, so a "fresh" save is refused and clears nothing; the Python scenario expected it to go through)
        ck["a \"fresh\" save on a story already in pieces is refused and clears nothing (web-java, review 2026-12-09 #1)"] = st == 409 and os.path.exists(f"{SR}/details/stray.json") and os.path.isdir(f"{SR}/bodies")
        OLD = f"{lib}/older-layout"
        write_layout3(OLD, d)
        os.makedirs(f"{OLD}/details", exist_ok=True); open(f"{OLD}/details/stray.json", "w").write("{}")
        st, _, body = post_save("older-layout", save4(OLD, d, fresh=True), {"X-TL": "1"})
        ck["a first save into pieces (fresh) clears the older layout's folders, then writes every file"] = st == 200 and not os.path.exists(f"{OLD}/details") and sorted(os.listdir(f"{OLD}/bodies")) == sorted(detail_file(k) for k in d["details"])
        bad_names = [post_save("the-salt-road", json.dumps({"files": {nm: json.dumps({"key": "a:b"})}, "bases": {}}), {"X-TL": "1"})[0] for nm in ("../x.json", "bodies/a.txt", "sub/x.json", "bodies/.hidden.json", "char--Mira.json", "bodies/../x.json", "index/other.json", "chart/../x.json")]
        ck["files with unsafe or unknown names are refused"] = bad_names == [400] * 8 and not os.path.exists(f"{lib}/the-salt-road/x.json")
        ck["a file that is not a JSON object is refused, and data.json must be a story"] = post_save("the-salt-road", json.dumps({"files": {mira: "[1]"}, "bases": {mira: disk_stamp(SR, mira)}}), {"X-TL": "1"})[0] == 400 and post_save("the-salt-road", json.dumps({"files": {"data.json": "{}"}, "bases": {"data.json": disk_stamp(SR, "data.json")}}), {"X-TL": "1"})[0] == 400
        ck["a save that changes the title rewrites the card"] = json.load(open(cardp, encoding="utf-8")).get("title") == "Edited In The Browser"
        put_card(cardp, dict(json.load(open(cardp, encoding="utf-8")), marker="untouched"))
        st, _, body = post_save("the-salt-road", save4(SR, d, only={"data.json"}), {"X-TL": "1"})
        ck["a following save works"] = st == 200
        ck["a save that changes neither the title nor the number of chapters leaves the card alone"] = json.load(open(cardp, encoding="utf-8")).get("marker") == "untouched"
        st, _, body = post_save("the-salt-road", "not json", {"X-TL": "1"})
        ck["rubbish is refused"] = st == 400
        png = base64.b64encode(base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==")).decode()
        st, _, body = req("POST", "/api/image/the-salt-road", json.dumps({"ext": "png", "data": png}), {"X-TL": "1"})
        name = json.loads(body or b"{}").get("name", "")
        st2, hd2, _ = req("GET", f"/img/the-salt-road/{name}")
        ck["a picture can be added and fetched"] = st == 200 and name.endswith(".png") and st2 == 200 and hd2.get("Content-Type") == "image/png"
        ck["pictures cannot reach other files"] = req("GET", "/img/the-salt-road/..%2Fdata.json")[0] == 404 and req("GET", "/img/the-salt-road/data.json")[0] == 404

        # saving file by file: each request carries one file
        call = lambda m: (lambda r: (r[0], json.loads(r[2] or b"{}")))(req("POST", "/api/test/call/the-salt-road", json.dumps(m), {"X-TL": "1"}))
        ck["a file-by-file request needs the page's own header"] = req("POST", "/api/test/call/the-salt-road", json.dumps({"op": "end"}))[0] == 403
        pcs = split4(d); cast_path = "index/cast.json"; cast_stamp = disk_stamp(SR, cast_path)
        st, r = call({"op": "begin", "paths": [cast_path], "bases": {cast_path: "1:1"}})
        ck["begin checks every file's stamp first: one someone else changed comes back, with nothing written"] = st == 200 and r.get("conflicts", {}).get(cast_path) == cast_stamp and not r.get("ok")
        st, r = call({"op": "read", "path": cast_path})
        ck["read gives a file's text and stamp, to merge it"] = r.get("ok") and r.get("stamp") == cast_stamp and '"entities"' in (r.get("text") or "")
        nb = len([x for x in os.listdir(f"{SR}/backups") if x.startswith("data-2")])
        st, r = call({"op": "begin", "paths": [cast_path], "bases": {cast_path: cast_stamp}, "backup": True})
        first_lock = r.get("lock")
        snaps_now = [x for x in os.listdir(f"{SR}/backups") if x.startswith("data-2") and os.path.isdir(f"{SR}/backups/{x}")]
        ck["begin with a matching stamp goes ahead, and a backup is a folder copy of the story's files made by the server (nothing large sent)"] = r.get("ok") and r.get("backedUp") and len(snaps_now) == 1 and os.path.exists(f"{SR}/backups/{snaps_now[0]}/index/cast.json") and len([x for x in os.listdir(f"{SR}/backups") if x.startswith("data-2")]) == nb + 1
        cast_doc = dict(pcs[cast_path], _by="Tester", _at="2026-11-22T12:00:00"); cast_doc["groups"][0]["label"] = "Crew, renamed"
        st, r = call({"op": "write", "path": cast_path, "text": json.dumps(cast_doc), "base": "1:1"})
        ck["write checks that one file's stamp again: changed by someone else a moment ago, it is refused"] = r.get("conflict") is True and json.load(open(f"{SR}/{cast_path}", encoding="utf-8"))["groups"][0]["label"] != "Crew, renamed"
        st, r = call({"op": "write", "path": cast_path, "text": json.dumps(cast_doc), "base": cast_stamp})
        ck["write with the right stamp writes that one file, keeps the one it replaced, and answers its new stamp"] = r.get("ok") and r.get("stamp") == disk_stamp(SR, cast_path) and json.load(open(f"{SR}/{cast_path}", encoding="utf-8"))["groups"][0]["label"] == "Crew, renamed" and os.path.isdir(f"{SR}/versions/index/cast")
        st, r = call({"op": "write", "path": "../escape.json", "text": "{}"})
        st2, r2 = call({"op": "write", "path": "data.json", "text": "{}"})
        ck["write refuses unsafe names, and a data.json that is not a story"] = not r.get("ok") and not r2.get("ok") and not os.path.exists(f"{lib}/escape.json")
        extra = "chart/zz9.json"; write_json(f"{SR}/{extra}", {"keys": [], "wkeys": []})
        st, r = call({"op": "remove", "path": extra, "base": "1:1"})
        st2, r2 = call({"op": "remove", "path": extra, "base": disk_stamp(SR, extra)})
        ck["remove checks the stamp too, then removes the file (keeping it as an earlier version)"] = r.get("conflict") is True and r2.get("ok") and not os.path.exists(f"{SR}/{extra}") and os.path.isdir(f"{SR}/versions/chart/zz9")
        st, r = call({"op": "end", "card": {"title": "Edited In The Browser", "chapters": 8}})
        ck["end answers the time"] = r.get("ok") and re.match(r"^\d\d:\d\d:\d\d$", r.get("time", ""))

        # saves take turns: the story's lock file .saving
        fpx = lambda t: hashlib.sha256(t.encode("utf-8") if isinstance(t, str) else t).hexdigest()[:16]
        st, r = call({"op": "unlock", "lock": first_lock})
        ck["a save that ends early lets go of its turn"] = r.get("ok") and not os.path.exists(f"{SR}/.saving")
        st, a1 = call({"op": "begin", "paths": [], "bases": {}, "writer": "Priya"})
        st, b1 = call({"op": "begin", "paths": [], "bases": {}, "writer": "Sam"})
        ck["saves take turns: while one saves, the next is told who is saving, and waits"] = a1.get("ok") and bool(a1.get("lock")) and not b1.get("ok") and (b1.get("busy") or {}).get("by") == "Priya" and json.load(open(f"{SR}/.saving"))["by"] == "Priya"
        st, r = call({"op": "write", "path": cast_path, "text": open(f"{SR}/{cast_path}", encoding="utf-8").read(), "lock": "not-the-turn"})
        ck["a write that does not hold the turn is refused"] = r.get("lockLost") is True
        call({"op": "end", "lock": a1["lock"]})
        st, c1 = call({"op": "begin", "paths": [], "bases": {}, "writer": "Sam"})
        ck["when that save ends, the next one gets its turn"] = c1.get("ok") and json.load(open(f"{SR}/.saving"))["by"] == "Sam"
        call({"op": "end", "lock": c1["lock"]})
        write_json(f"{SR}/.saving", {"token": "old", "by": "Gone", "until": time.time() * 1000 - 1000})
        st, d5 = call({"op": "begin", "paths": [], "bases": {}, "writer": "Sam"})
        ck["a turn that lapsed (a save that stopped halfway) is taken over"] = d5.get("ok") and json.load(open(f"{SR}/.saving"))["by"] == "Sam"
        # fingerprints, and every saved version kept with the version it was built on
        cur_text = open(f"{SR}/{cast_path}", encoding="utf-8").read(); cur_fp = fpx(cur_text)
        st, r = call({"op": "read", "path": cast_path})
        st2, r2 = call({"op": "stamps", "paths": [cast_path]})
        ck["read answers a file's fingerprint (the first 16 hex digits of its SHA-256), and stamps answers stamps"] = r.get("fp") == cur_fp and r2.get("stamps", {}).get(cast_path) == disk_stamp(SR, cast_path)
        doc = json.loads(cur_text); doc["groups"][0]["label"] = "Crew again"; doc["_parent"] = "0" * 16
        st, r = call({"op": "write", "path": cast_path, "text": json.dumps(doc), "base": disk_stamp(SR, cast_path), "parent": "0" * 16, "lock": d5["lock"]})
        ck["a write is refused if the file is not the version it was built on, even when its stamp matches"] = r.get("conflict") is True and "Crew again" not in open(f"{SR}/{cast_path}", encoding="utf-8").read()
        doc["_parent"] = cur_fp; t2 = json.dumps(doc); new_fp = fpx(t2)
        st, r = call({"op": "write", "path": cast_path, "text": t2, "base": disk_stamp(SR, cast_path), "parent": cur_fp, "lock": d5["lock"]})
        ck["with the right fingerprint it is written, and kept under a name saying its fingerprint and the version it was built on"] = r.get("ok") and r.get("fp") == new_fp and any(n.endswith(f"-{new_fp}-{cur_fp}.json") for n in os.listdir(f"{SR}/versions/index/cast")) and r.get("lost") == []
        # a lost save: two saves built on the same version, one replaced the other (as a syncing service can leave it)
        ld = json.loads(cur_text); ld["groups"][0]["label"] = "Crew (lost)"; ld["_parent"] = cur_fp; lt = json.dumps(ld); lfp = fpx(lt)
        with open(f"{SR}/versions/index/cast/20260101-000000-{lfp}-{cur_fp}.json", "w", encoding="utf-8") as f:
            f.write(lt)
        st, r = call({"op": "checks"})
        lost = [x for x in r.get("lost", []) if x["path"] == cast_path]
        ck["checks finds a save no later save was built on, and the version it was built on"] = len(lost) == 1 and lost[0]["name"].endswith(f"-{lfp}-{cur_fp}.json") and f"-{cur_fp}-" in (lost[0].get("base") or "")
        d6 = json.loads(t2); d6["_parent"] = new_fp; d6["_merged"] = [lfp]; t3 = json.dumps(d6)
        st, r = call({"op": "write", "path": cast_path, "text": t3, "base": disk_stamp(SR, cast_path), "parent": new_fp, "merged": [lfp], "lock": d5["lock"]})
        st, r2 = call({"op": "checks"})
        ck["once a save merges it in (and says so), it is no longer lost"] = r.get("ok") and not [x for x in r2.get("lost", []) if x["path"] == cast_path] and any(n.endswith(f"-{new_fp}+{lfp}.json") for n in os.listdir(f"{SR}/versions/index/cast"))
        ck["a removed file's versions are history, not lost saves: its last version is a removal mark"] = not [x for x in r2.get("lost", []) if x["path"] == "chart/zz9.json"] and any("-" + fpx(b'{"_removed":true}') + "-" in n for n in os.listdir(f"{SR}/versions/chart/zz9"))
        # a syncing service's conflicted copies
        mb = detail_file("char:Mira")[:-5]; mira_now = open(f"{SR}/bodies/{mb}.json", encoding="utf-8").read()
        cd = json.loads(mira_now); cd["_parent"] = fpx(mira_now); cd["text"]["premise"] = "From the other computer"
        write_json(f"{SR}/bodies/{mb} 2.json", cd)
        ed = json.loads(open(f"{SR}/entries/{mb}.json", encoding="utf-8").read()); ed["role"] = "COPY-ONLY-FIELD"
        write_json(f"{SR}/entries/{mb} (Sam's conflicted copy 2026-11-23).json", ed)
        st, _, pg = req("GET", "/story/the-salt-road/chart")
        st, r = call({"op": "checks"})
        cps = r.get("copies", [])
        ck["a syncing service's conflicted copy is never read as part of the story"] = b"COPY-ONLY-FIELD" not in pg
        ck["checks finds conflicted copies (iCloud's x 2.json, Dropbox's conflicted copy), with the file each is a copy of"] = any(c["copy"] == f"bodies/{mb} 2.json" and c["path"] == f"bodies/{mb}.json" and c.get("base") == "@current" for c in cps) and any(c["path"] == f"entries/{mb}.json" and "conflicted copy" in c["copy"] for c in cps)
        st, r = call({"op": "readCopy", "copy": f"bodies/{mb} 2.json"})
        st2, r2 = call({"op": "dropCopy", "copy": f"bodies/{mb} 2.json"})
        st3, r3 = call({"op": "readCopy", "copy": "../data.json"})
        kept_copy = any("From the other computer" in open(f"{SR}/versions/bodies/{mb}/{n}", encoding="utf-8").read() for n in os.listdir(f"{SR}/versions/bodies/{mb}"))
        ck["a copy can be read, and taken away once merged (it is kept with the file's versions first); nothing else can"] = r.get("ok") and "From the other computer" in (r.get("text") or "") and r2.get("ok") and not os.path.exists(f"{SR}/bodies/{mb} 2.json") and kept_copy and not r3.get("ok")
        call({"op": "end", "lock": d5["lock"]})
        # who has the story open: one small file each in .presence/
        st, pa = call({"op": "presence", "me": {"id": "winA1234", "name": "Sam", "editing": ["episode:m1"], "open": "char:Mira", "saved": None}})
        st, pb = call({"op": "presence", "me": {"id": "winB5678", "name": "Priya", "editing": [], "saved": "2026-11-26T10:00:00Z"}})
        st, bad = call({"op": "presence", "me": {"id": "../x", "name": "Bad"}})
        names = sorted(p["name"] for p in pb.get("people", []))
        ck["presence: each window writes its own small file, and gets everyone's (who, what they change, what they have open, when they saved)"] = pa.get("ok") and pb.get("ok") and names == ["Priya", "Sam"] and isinstance(pb.get("now"), int) and any(p["name"] == "Sam" and p["editing"] == ["episode:m1"] and p["open"] == "char:Mira" for p in pb["people"]) and sorted(os.listdir(f"{SR}/.presence")) == ["winA1234.json", "winB5678.json"]
        st, lv = call({"op": "leave", "me": {"id": "winA1234"}})
        ck["presence: a bad id writes nothing, and leaving takes the window's file away"] = bad.get("ok") and not os.path.exists(f"{SR}/x.json") and lv.get("ok") and sorted(os.listdir(f"{SR}/.presence")) == ["winB5678.json"]
        old = f"{SR}/.presence/winB5678.json"; os.utime(old, (time.time() - 7200, time.time() - 7200))
        st, pc = call({"op": "presence"})
        ck["presence: files an hour old are cleared away"] = pc.get("ok") and pc.get("people") == [] and not os.path.exists(old)
        # what AI agents suggest lives in agent-suggestions/ beside the stories
        ask = lambda name, m: (lambda r: json.loads(r[2] or b"{}"))(req("POST", "/api/stories/the-salt-road/addons/" + name, json.dumps(m), {"X-TL": "1"}))
        s0 = ask("suggestions", {})
        write_json(f"{lib}/agent-suggestions/the-salt-road/salt-plan/data.json", story("Salt Plan"))
        write_json(f"{lib}/agent-suggestions/the-salt-road/salt-plan/about.json", {"summary": "Added a cellar."})
        write_json(f"{lib}/agent-suggestions/the-salt-road/salt-plan/index/cast.json", {"entities": []})
        write_json(f"{lib}/agent-suggestions/harbour-notes/decoy/data.json", story("Decoy"))   # another story's: never listed for this one
        write_json(f"{lib}/agent-suggestions/loose/data.json", story("Loose"))   # in no story's folder
        s1 = ask("suggestions", {})
        s2 = ask("suggestion", {"name": "salt-plan"})
        s3 = ask("suggestion", {"name": "../the-salt-road"})
        s4 = ask("suggestion", {"name": "decoy"})
        st, _, home = req("GET", "/")
        ck["agent suggestions: listed from agent-suggestions/ beside the stories (title, summary, time), read with their files; nothing outside it can be read"] = s0.get("ok") and s0.get("sets") == [] and s1.get("ok") and [(x["name"], x["title"], x["about"]) for x in s1["sets"]] == [("salt-plan", "Salt Plan", "Added a cellar.")] and isinstance(s1["sets"][0]["at"], int) and s2.get("ok") and sorted(s2["files"]) == ["about.json", "data.json", "index/cast.json"] and "Salt Plan" in s2["files"]["data.json"] and s3.get("ok") is False and s1.get("folder") == "the-salt-road"
        ck["agent suggestions are kept per story: another story's sets, and sets in no story's folder, are never listed or read"] = s4.get("ok") is False and not any(x["title"] in ("Decoy", "Loose") for x in s1.get("sets", []))
        with open(f"{SR}/bodies/zz-broken.json", "wb") as f:
            f.write(b'{"key": "char:X", "t": "\xff\xfe"}')
        st, rb = call({"op": "read", "path": "bodies/zz-broken.json"})
        st, rm = call({"op": "read", "path": "bodies/zz-not-there.json"})
        os.remove(f"{SR}/bodies/zz-broken.json")
        ck["a file that is not UTF-8 text answers an error, never \"no such file\" (as the Mac app)"] = rb.get("ok") is False and "not readable" in (rb.get("error") or "") and rm.get("ok") is True and rm.get("text") is None
        ck["agent-suggestions/ is never listed as a story"] = b"Salt Plan" not in home and b'"folder": "agent-suggestions"' not in home and b'"folder":"agent-suggestions"' not in home

        # converting the layouts before this one, and snapshots kept apart in snaps/
        d4 = story("Older Layout")
        sc0 = d4["details"]["episode:m1"]["scenes"]; tid0 = list(sc0)[0]; sc0[tid0][0]["snaps"] = [{"id": "q1", "name": "First go", "at": "2026-11-01T10:00", "title": sc0[tid0][0]["title"], "text": "An earlier draft of the lantern scene."}]
        for lay, writer in ((2, write_layout2), (3, write_layout3)):
            OL = f"{lib}/older{lay}"
            writer(OL, d4)
            st, _, pg = req("GET", f"/story/older{lay}/chart")
            ck[f"a story in layout {lay} opens whole, and the page knows it must be converted"] = st == 200 and b"Silver compass" in pg and f'"layout": {lay}'.encode() in pg and b"An earlier draft" in pg
            st, _, body = post_save(f"older{lay}", save4(OL, d4, fresh=True, migrate=True), {"X-TL": "1"})
            bk_old = [n for n in os.listdir(f"{OL}/backups") if "before-split" in n] if os.path.isdir(f"{OL}/backups") else []
            whole_old = json.load(open(f"{OL}/backups/{bk_old[0]}", encoding="utf-8")) if bk_old else {}
            ck[f"its first save converts layout {lay}: the older folders go, layout 4's are written, and the story as it was is kept whole (before-split)"] = st == 200 and not os.path.exists(f"{OL}/details") and json.load(open(f"{OL}/data.json", encoding="utf-8"))["meta"]["layout"] == 4 and os.listdir(f"{OL}/snaps") == [detail_file("episode:m1")] and whole_old.get("meta", {}).get("title") == "Older Layout" and bool(whole_old.get("details", {}).get("episode:m1")) and "layout" not in whole_old.get("meta", {})
        ent = json.load(open(f"{lib}/older3/entries/{detail_file('episode:m1')}", encoding="utf-8"))["scenes"][tid0][0]
        ck["snapshots live only in snaps/; a scene's description has its word count and preview, not its text"] = "snaps" not in ent and "text" not in ent and isinstance(ent.get("words"), int) and "snaps" not in open(f"{lib}/older3/bodies/{detail_file('episode:m1')}", encoding="utf-8").read()
        st, _, pg = req("GET", "/story/older3/chart")
        _, _, rd = req("POST", "/api/test/call/older3", json.dumps({"op": "read", "path": "snaps/" + detail_file("episode:m1")}), {"X-TL": "1"})
        ck["it opens again as its files, descriptions only (lazy); snapshots are read on request"] = st == 200 and b"An earlier draft" not in pg and b"Silver compass" in pg and b'"__pieces": 4' in pg and b'"lazy": true' in pg and b"An earlier draft" in rd
        api = lambda m: shelf(req, m)[1]
        new = api({"type": "new", "title": "Browser Tale", "demo": True})
        made = json.load(open(f"{lib}/{new['open']}/data.json", encoding="utf-8"))
        ck["a new story can start with the example names"] = made["meta"]["title"] == "Browser Tale" and len(made["entities"]) == 8 and not made["keys"]
        api({"type": "rename", "folder": new["open"], "title": "Renamed Tale"})
        ck["rename changes the title"] = json.load(open(f"{lib}/{new['open']}/data.json", encoding="utf-8"))["meta"]["title"] == "Renamed Tale"
        api({"type": "duplicate", "folder": new["open"]})
        ck["duplicate adds a copy"] = any(os.path.isfile(f"{lib}/{d}/data.json") and json.load(open(f"{lib}/{d}/data.json", encoding="utf-8"))["meta"]["title"] == "Renamed Tale copy" for d in os.listdir(lib))
        api({"type": "delete", "folder": new["open"]})
        ck["delete moves the story to the Trash"] = not os.path.exists(f"{lib}/{new['open']}") and in_trash(f"{tmp}/home", new['open'])
        import urllib.parse
        AC = "Récit d’été"   # (no such folder: a name it would allow, but not there)
        shutil.copytree(f"{lib}/older3", f"{lib}/Récit dété")
        st, _, pg = req("GET", "/story/" + urllib.parse.quote("Récit dété") + "/chart")
        shutil.copytree(f"{lib}/older3", f"{lib}/रामायण (old) — the owner's")
        ck["a story folder with an accented name opens, as in the Mac app"] = st == 200 and b"Silver compass" in pg and req("GET", "/story/" + urllib.parse.quote(AC))[0] == 404 and req("GET", "/story/" + urllib.parse.quote("a/b"))[0] == 404
        ck["story folder names follow one rule in all three versions: Devanagari, apostrophes, brackets and dashes open; a slash or a leading dot never"] = req("GET", "/story/" + urllib.parse.quote("रामायण (old) — the owner's"))[0] == 200 and req("GET", "/story/" + urllib.parse.quote(".hidden"))[0] == 404
        BK, AQ = f"{lib}/Récit dété/backups", "/api/test/call/" + urllib.parse.quote("Récit dété")
        os.makedirs(BK, exist_ok=True)
        for i in range(60):
            open(f"{BK}/data-2000{i:04d}-000000.json", "w").write("{}")
        n_files = len([x for x in os.listdir(BK) if x.endswith(".json")])
        r = json.loads(req("POST", AQ, json.dumps({"op": "begin", "paths": ["data.json"], "bases": {"data.json": disk_stamp(f"{lib}/Récit dété", "data.json")}, "backup": True}), {"X-TL": "1"})[2] or b"{}")
        req("POST", AQ, json.dumps({"op": "end"}), {"X-TL": "1"})
        ck["a folder copy trims only older folder copies, never the whole-story backups (each kind keeps its newest 60)"] = r.get("ok") and r.get("backedUp") and len([x for x in os.listdir(BK) if x.endswith(".json")]) == n_files >= 60 and len([x for x in os.listdir(BK) if os.path.isdir(f"{BK}/{x}")]) == 1
        # 28 (2026-12-09 mac/web review): bad input is answered, never a dropped connection
        write_json(f"{lib}/odd-moments/data.json", dict(story("Odd moments"), moments=5))
        st, hd, body = req("GET", "/")
        ck["#28 (2026-12-09) a hand-copied story with \"moments\": 5 does not empty the stories screen, and the pages may not be framed"] = st == 200 and b"The Salt Road" in body and hd.get("X-Frame-Options") == "DENY"
        ck["#28 (2026-12-09) a request with a bad length is answered, and a stray cookie that is not ASCII does not stop the server"] = req("POST", "/api/stories", "{}", {"X-TL": "1", "Content-Length": "-5"})[0] == 400 and req("GET", "/", cookie=False, headers={"Cookie": f"tl{port}=é; tl{port}={token}"})[0] in (200, 401) and req("GET", "/")[0] == 200
        return ck
    finally:
        if proc:
            end(proc)
        shutil.rmtree(tmp, ignore_errors=True)
