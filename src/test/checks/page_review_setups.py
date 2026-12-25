"""What the page tests lay out (setup) and read back (verify): review fixes, damaged files, add-ons taken out, older layouts, the stories screen and its cards."""
import copy, glob, hashlib, json, os, re, shutil, socket, subprocess, sys, tempfile, time   # noqa: E401,F401

from page_kit import ROOT, SCRIPTS   # noqa: F401
from page_story_setups import setup_story
from storyfixtures import FIXTURE, AREAS, detail_file, split3, split4, disk_stamp, write_layout4, save4, pieces, load_json, pt, story, write_json, write_layout3, write_layout2   # noqa: F401  (one copy of the story helpers: review 2026-12-09 #33)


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


def setup_two_windows(tmp):   # review 2026-12-09 #1: the story is one file when the page opens it; a few seconds later another window has saved it into pieces, with Zed
    setup_story(tmp)
    import threading
    def other_window():
        time.sleep(12)   # (the page must be open by then, also on a busy computer)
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


def setup_library(tmp):   # the layout of earlier versions (one story directly in user-data/) plus a story folder of its own
    write_json(f"{tmp}/lib/data.json", story())
    write_json(f"{tmp}/lib/backups/data-20260101-000000.json", story())
    write_json(f"{tmp}/lib/harbour-notes/data.json", story("Harbour Notes"))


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


def verify_new(tmp):
    f = folders(tmp)
    return {"two stories were created": sorted(f) == ["blank-tale", "example-tale"]}
