#!/usr/bin/env python3
"""Scriptorium data tool: the story's data (who was where, and when, and the rest). (Nothing in this file is specific to one story: the story itself is the data in user-data/.)

It is the web version's local tool (built by web/src/build.py into web/scriptorium.py): run it with --serve and use Scriptorium in your browser; every change
is saved into that story's folder in web/user-data/ (one folder per story, kept in small files, with versions and backups).
The Mac app is a separate folder (mac-app/) with its own stories; a story folder can be opened by either.

This script is the command-line side:

    python3 scriptorium.py --serve       run Scriptorium in your browser (a local server for this Mac only; opens the stories screen)
    python3 scriptorium.py --list           the stories in user-data/
    python3 scriptorium.py --viewable DIR   write a viewable application copy of each story into DIR (a single .html file: the page with the
                                         story inside, read-only, opens by double-clicking, no app or server needed)
    python3 scriptorium.py --story NAME ... work on one story only (NAME is its folder in user-data/)
    python3 scriptorium.py --story NAME --adopt FILE
                                         make a copy exported from the app (File > Export a Copy) that story's data.json;
                                         with no FILE it takes the newest *-copy-*.json from Downloads

Everything stays on your machine; nothing is sent anywhere.
data.json is the story data. Nothing else is written automatically: a viewable copy is made only when you ask (--viewable, or File > Export a Viewable Application Copy).

Data shape (version 4; version 3 files are upgraded when read): the chart is a set of time points ("moments", the columns) and locations (the rows). A key says where
a character was at a moment; until their next key they stay there. A belonging key says where a belonging was, or who held it.
"""
import argparse, datetime, glob, hashlib, json, os, re, secrets, shutil, sys, time, unicodedata

HERE = os.environ.get("TIMELINE_DIR") or os.path.dirname(os.path.abspath(__file__))
PRODUCT_NAME = "Scriptorium"
LIBRARY = os.environ.get("TIMELINE_DATA_DIR") or f"{HERE}/user-data"   # everything the author creates, one folder per story; the rest of the folder is the app
DATA_DIR = LIBRARY      # the story being worked on (set by use_story)
DATA = f"{DATA_DIR}/data.json"
BACKUPS = f"{DATA_DIR}/backups"


def use_story(folder):
    """Point the rest of this script at one story's folder."""
    global DATA_DIR, DATA, BACKUPS
    DATA_DIR = folder
    DATA, BACKUPS = f"{folder}/data.json", f"{folder}/backups"


def list_stories():
    """The story folders in the library (a story is a folder with a data.json). An older single story kept directly in the library counts as one."""
    if os.path.isfile(f"{LIBRARY}/data.json"):
        return [LIBRARY]
    try:
        names = sorted(n for n in os.listdir(LIBRARY) if not n.startswith(".") and os.path.isfile(f"{LIBRARY}/{n}/data.json"))
    except OSError:
        names = []
    return [f"{LIBRARY}/{n}" for n in names]

# Colour slots 1-8 are the validated categorical palette (slot 0 = neutral). Groups can also carry their own hex colour.
GROUPS = [   # the starting character groups of a new story; from then on the groups live in data.json and are edited in the app
    {"id": "main",    "label": "Main characters",       "kind": "char", "slot": 1, "color": "", "icon": "circle"},
    {"id": "support", "label": "Supporting characters", "kind": "char", "slot": 2, "color": "", "icon": "square"},
    {"id": "antag",   "label": "Antagonists",           "kind": "char", "slot": 3, "color": "", "icon": "invtriangle"},
    {"id": "other",   "label": "Others",                "kind": "char", "slot": 8, "color": "", "icon": "ring"},
]


# ---- validation: the app is the only writer, but never trust a file blindly --------------------------------------------
ID = re.compile(r"[A-Za-z0-9_-]{1,20}$")


def _s(v, field, maxlen):
    if not isinstance(v, str):
        raise ValueError(f"{field} must be text")
    if len(v) > maxlen:
        raise ValueError(f"{field} is too long")
    return v


ICON_MAX = 24


def _t(i, label, typ="text"):
    return {"id": i, "label": label, "type": typ}


DEFAULT_TABS = {   # the columns (tabs) of the details panel
    "episode": [_t("premise", "Premise"), _t("plot", "Plot", "plot"), _t("appears", "Appearances", "appearances"), _t("foreshadow", "Callbacks", "foreshadow"), _t("sidenotes", "Side notes", "notes")],
    "char": [_t("premise", "Premise"), _t("aliases", "Aliases", "aliases"), _t("appearance", "Appearance"), _t("abilities", "Belongings & abilities", "weapons"), _t("backstory", "Backstory"), _t("notes", "Notes"), _t("sidenotes", "Side notes", "notes"), _t("images", "Pictures", "images")],
    "weapon": [_t("premise", "Premise"), _t("aliases", "Aliases", "aliases"), _t("appearance", "Appearance"), _t("powers", "Powers"), _t("owners", "Owners", "owners"), _t("notes", "Notes"), _t("sidenotes", "Side notes", "notes"), _t("images", "Pictures", "images")],
    "place": [_t("premise", "Premise"), _t("aliases", "Aliases", "aliases"), _t("appearance", "Appearance"), _t("history", "History"), _t("notes", "Notes"), _t("sidenotes", "Side notes", "notes"), _t("images", "Pictures", "images")],
}
FILE_OK = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,79}$")
KINDS = ("char", "weapon", "place")


def _aliases(raw, mids):
    """Other names for something, each for a stretch of chapters."""
    out = []
    for a in (raw if isinstance(raw, list) else []):
        if isinstance(a, dict) and ("m" not in a or a.get("m") in mids) and isinstance(a.get("name"), str) and a["name"].strip():
            o = {"name": a["name"].strip()[:60]}
            if "m" in a:
                o["m"] = a["m"]
                if isinstance(a.get("to"), str) and a["to"] in mids:
                    o["to"] = a["to"]
            out.append(o)
    return out[:60]


STATUSES = ("idea", "outlined", "draft", "written", "revised", "final")
AGES = ("baby", "pre", "late", "adult", "old", "elder")   # the life stage a character is shown at (chapter, or one scene)
PLOT_COLORS = ("#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300", "#6250d6", "#e34948")


def clean_spans(moments, arcs, subs):
    """Arcs group consecutive chapters, sub-arcs sit inside them. Keep only well-formed groups (same rules as the page)."""
    idx = {m["id"]: i for i, m in enumerate(moments)}
    def norm(lst):
        seen, out = set(), []
        for sp in (lst if isinstance(lst, list) else [])[:300]:
            if not isinstance(sp, dict) or not isinstance(sp.get("id"), str) or not ID.match(sp["id"]) or sp["id"] in seen:
                continue
            if sp.get("from") not in idx or sp.get("to") not in idx:
                continue
            seen.add(sp["id"])
            a, b = sorted((idx[sp["from"]], idx[sp["to"]]))
            o = {"id": sp["id"], "name": (sp.get("name") if isinstance(sp.get("name"), str) else "")[:80], "from": moments[a]["id"], "to": moments[b]["id"], "a": a, "b": b}
            if isinstance(sp.get("color"), str) and re.fullmatch(r"#[0-9a-fA-F]{6}", sp["color"]):
                o["color"] = sp["color"].lower()
            if isinstance(sp.get("desc"), str) and sp["desc"].strip():
                o["desc"] = sp["desc"].strip()[:400]
            out.append(o)
        out.sort(key=lambda o: o["a"])
        res = []
        for o in out:
            if not res or o["a"] > res[-1]["b"]:
                res.append(o)
        return res
    A = norm(arcs)
    B = [sb for sb in norm(subs) if not any(sb["a"] <= ar["b"] and sb["b"] >= ar["a"] and not (sb["a"] >= ar["a"] and sb["b"] <= ar["b"]) for ar in A)]
    def strip(l):
        return [{k: v for k, v in o.items() if k not in ("a", "b")} for o in l]
    return {"arcs": strip(A), "subarcs": strip(B)}


def validate(d):
    """Accepts version 3 and 4 files and returns version 4."""
    if not isinstance(d, dict):
        raise ValueError("data must be an object")
    if d.get("version") not in (3, 4):
        raise ValueError("this story file is from an older version")
    for k in ("entities", "places", "moments", "weapons", "keys", "wkeys"):
        if not isinstance(d.get(k), list):
            raise ValueError(f'the file has no "{k}" list')
    groups, gkind, gids = [], {}, set()
    for g in (d.get("groups") or GROUPS):
        if not isinstance(g, dict):
            continue
        gid = _s(g.get("id"), "group id", 20)
        if not ID.match(gid) or gid in gids:
            raise ValueError("bad or duplicate group id")
        kind = g.get("kind", "char")
        if kind not in KINDS:
            kind = "char"
        slot = g.get("slot", 0)
        slot = slot if isinstance(slot, int) and not isinstance(slot, bool) and 0 <= slot <= 8 else 0
        col = g.get("color") or ""
        if col and not (isinstance(col, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", col)):
            col = ""
        icon = _s(g.get("icon") or g.get("shape") or "circle", "icon", ICON_MAX)
        label = _s(g.get("label") or gid, "group name", 40).strip() or gid
        gids.add(gid)
        gkind[gid] = kind
        groups.append({"id": gid, "label": label, "kind": kind, "slot": slot, "color": col.lower(), "icon": icon})
    first_char = next((g["id"] for g in groups if g["kind"] == "char"), None)
    if first_char is None:
        groups.append({"id": "other", "label": "Others", "kind": "char", "slot": 8, "color": "", "icon": "ring"})
        first_char = "other"
    mids = set()
    moments = []
    for m in d["moments"]:
        mid = _s(m["id"], "episode id", 20)
        if not ID.match(mid) or mid in mids:
            raise ValueError("bad or duplicate episode id")
        mids.add(mid)
        moments.append({"id": mid, "title": re.sub(r"^Episode (\d+)$", r"Chapter \1", _s(m.get("title", ""), "episode title", 120))})
    spans = clean_spans(moments, d.get("arcs"), d.get("subarcs"))
    plotlines, pl_ids = [], set()   # storylines you can put scenes on
    for i, pl in enumerate((d.get("plotlines") if isinstance(d.get("plotlines"), list) else [])[:80]):
        if not isinstance(pl, dict) or not isinstance(pl.get("id"), str) or not ID.match(pl["id"]) or pl["id"] in pl_ids:
            continue
        pl_ids.add(pl["id"])
        col = pl.get("color") if isinstance(pl.get("color"), str) and re.fullmatch(r"#[0-9a-fA-F]{6}", pl.get("color")) else PLOT_COLORS[i % 8]
        pe = {"id": pl["id"], "name": (str(pl.get("name") or pl["id"]).strip()[:60] or pl["id"]), "color": col.lower()}
        if isinstance(pl.get("desc"), str) and pl["desc"].strip():
            pe["desc"] = pl["desc"].strip()[:400]
        plotlines.append(pe)
    ents, names, arms_raw = [], set(), {}
    for e in d["entities"]:
        i = _s(e["id"], "character name", 60).strip()
        if not i or i in names:
            raise ValueError(f"duplicate or empty character name {i!r}")
        names.add(i)
        grp = e.get("group") if gkind.get(e.get("group")) == "char" else first_char
        col = e.get("color", "")
        if col not in ("", None) and not (isinstance(col, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", col)):
            raise ValueError("bad colour for " + i)
        ent = {"id": i, "name": i, "group": grp, "role": _s(e.get("role", ""), "role", 120)}
        if col:
            ent["color"] = col.lower()
        if isinstance(e.get("mini"), str) and re.fullmatch(r"[a-z0-9]{1,12}", e["mini"]):
            ent["mini"] = e["mini"]
        if isinstance(e.get("miniColor"), str) and re.fullmatch(r"#[0-9a-fA-F]{6}", e["miniColor"]):
            ent["miniColor"] = e["miniColor"].lower()
        al = _aliases(e.get("aliases"), mids)
        arms_raw[ent["id"]] = e.get("arms")
        if al:
            ent["aliases"] = al
        ents.append(ent)
    places, pids, pnames = [], set(), set()
    for p in d["places"]:
        pid, nm = _s(p["id"], "location id", 20), _s(p["name"], "location name", 80).strip()
        if not ID.match(pid) or pid in pids:
            raise ValueError("bad or duplicate location id")
        if not nm or nm.lower() in pnames:
            raise ValueError(f"duplicate or empty location name {nm!r}")
        pids.add(pid)
        pnames.add(nm.lower())
        pg = p.get("group") if gkind.get(p.get("group")) == "place" else ""
        pl = {"id": pid, "name": nm, "group": pg}
        if _aliases(p.get("aliases"), mids):
            pl["aliases"] = _aliases(p.get("aliases"), mids)
        places.append(pl)
    weapons, wids = [], set()
    for w in d["weapons"]:
        wid = _s(w["id"], "belonging name", 80).strip()
        if not wid or wid in wids:
            raise ValueError(f"duplicate or empty belonging name {wid!r}")
        if wid in names:
            raise ValueError(f"a belonging and a character are both called {wid!r}")
        wids.add(wid)
        wg = w.get("group") if gkind.get(w.get("group")) == "weapon" else ""
        nw = {"id": wid, "note": _s(w.get("note", ""), "note", 600), "group": wg}
        if isinstance(w.get("mini"), str) and re.fullmatch(r"[a-z0-9]{1,12}", w["mini"]):
            nw["mini"] = w["mini"]
        if isinstance(w.get("miniColor"), str) and re.fullmatch(r"#[0-9a-fA-F]{6}", w["miniColor"]):
            nw["miniColor"] = w["miniColor"].lower()
        if _aliases(w.get("aliases"), mids):
            nw["aliases"] = _aliases(w.get("aliases"), mids)
        weapons.append(nw)
    for ent in ents:   # weapons a character carries, each for a stretch of chapters
        seen_a, arms = set(), []
        for a in (arms_raw.get(ent["id"]) if isinstance(arms_raw.get(ent["id"]), list) else [])[:200]:
            if isinstance(a, dict) and a.get("w") in wids and a.get("m") in mids:
                o = {"w": a["w"], "m": a["m"]}
                if isinstance(a.get("to"), str) and a["to"] in mids:
                    o["to"] = a["to"]
                k = (o["w"], o["m"], o.get("to", ""))
                if k not in seen_a:
                    seen_a.add(k)
                    arms.append(o)
        if arms:
            ent["arms"] = arms
    keys, seen = [], set()
    for k in d["keys"]:
        if k["e"] not in names or k["m"] not in mids or not isinstance(k["p"], str) or (k["p"] != "" and k["p"] not in pids):
            raise ValueError("a position points at something that does not exist")
        ks = k["s"] if isinstance(k.get("s"), str) and ID.match(k["s"]) else ""
        if (k["e"], k["m"], ks) in seen:
            raise ValueError("a character has two positions at the same episode")
        seen.add((k["e"], k["m"], ks))
        rk = {"e": k["e"], "m": k["m"], "p": k["p"]}
        if ks:
            rk["s"] = ks
        keys.append(rk)
    wkeys, wseen = [], set()
    for k in d["wkeys"]:
        if k["w"] not in wids or k["m"] not in mids:
            raise ValueError("a belonging position points at something that does not exist")
        ks = k["s"] if isinstance(k.get("s"), str) and ID.match(k["s"]) else ""
        if (k["w"], k["m"], ks) in wseen:
            raise ValueError("a belonging has two positions at the same episode")
        wseen.add((k["w"], k["m"], ks))
        extra = {"s": ks} if ks else {}
        if "h" in k:
            if k["h"] not in names:
                raise ValueError("a belonging is held by someone who does not exist")
            wkeys.append(dict({"w": k["w"], "m": k["m"], "h": k["h"]}, **extra))
        elif isinstance(k.get("p"), str) and (k["p"] == "" or k["p"] in pids):
            wkeys.append(dict({"w": k["w"], "m": k["m"], "p": k["p"]}, **extra))
        else:
            raise ValueError("a belonging position needs a location or a holder")
    filters, fids = [], set()
    for f in (d.get("filters") or []):
        if not isinstance(f, dict):
            continue
        fid = _s(f.get("id"), "filter id", 20)
        if not ID.match(fid) or fid in fids:
            raise ValueError("bad or duplicate filter id")
        fids.add(fid)
        filters.append({"id": fid, "name": _s(f.get("name", ""), "filter name", 40).strip() or fid,
                        "members": [m for m in (f.get("members") or []) if m in names or m in wids]})
    tabs = {}
    for kind, dflt in DEFAULT_TABS.items():
        src = (d.get("tabs") or {}).get(kind) if isinstance(d.get("tabs"), dict) else None
        out, seen_t = [], set()
        for tb in (src if isinstance(src, list) else []):
            if not isinstance(tb, dict) or not isinstance(tb.get("id"), str) or not ID.match(tb["id"]) or tb["id"] in seen_t:
                continue
            seen_t.add(tb["id"])
            out.append({"id": tb["id"], "label": (str(tb.get("label") or tb["id"]).strip()[:40] or tb["id"]), "type": tb.get("type") if tb.get("type") in ("text", "plot", "notes", "images", "appearances", "aliases", "weapons", "owners", "foreshadow") else "text"})
        tabs[kind] = out or [dict(x) for x in dflt]
        if not (isinstance(d.get("tabsRev"), int) and d["tabsRev"] >= 2) and kind != "episode" and not any(x["type"] == "notes" for x in tabs[kind]):
            nid = "sidenotes"
            while any(x["id"] == nid for x in tabs[kind]):
                nid += "x"
            at = next((i for i, x in enumerate(tabs[kind]) if x["type"] == "images"), len(tabs[kind]))
            tabs[kind].insert(at, {"id": nid, "label": "Side notes", "type": "notes"})
    if not (isinstance(d.get("tabsRev"), int) and d["tabsRev"] >= 3):
        for x in tabs["episode"]:
            if x["id"] == "notes" and x["type"] == "notes" and not any(y["id"] == "sidenotes" for y in tabs["episode"]):
                x["id"] = "sidenotes"
        first_of = {}
        for k in ("char", "weapon", "place", "episode"):
            for x in tabs[k]:
                f = first_of.get(x["id"])
                if f is None:
                    first_of[x["id"]] = x
                elif f["type"] == x["type"]:
                    x["label"] = f["label"]
    if not (isinstance(d.get("tabsRev"), int) and d["tabsRev"] >= 4) and not any(x["type"] == "appearances" for x in tabs["episode"]):
        ap = "appears"
        while any(x["id"] == ap for x in tabs["episode"]):
            ap += "x"
        pi = next((i for i, x in enumerate(tabs["episode"]) if x["type"] == "plot"), None)
        tabs["episode"].insert(min(1, len(tabs["episode"])) if pi is None else pi + 1, {"id": ap, "label": "Appearances", "type": "appearances"})
    if not (isinstance(d.get("tabsRev"), int) and d["tabsRev"] >= 7):
        for k in ("char", "weapon", "place"):
            if not any(x["type"] == "aliases" for x in tabs[k]):
                al_id = "aliases"
                while any(x["id"] == al_id for x in tabs[k]):
                    al_id += "x"
                tabs[k].insert(min(1, len(tabs[k])), {"id": al_id, "label": "Aliases", "type": "aliases"})
    if not (isinstance(d.get("tabsRev"), int) and d["tabsRev"] >= 8):
        for x in tabs["char"]:
            if x["id"] == "abilities" and x["type"] == "text":
                x["type"] = "weapons"
    if not (isinstance(d.get("tabsRev"), int) and d["tabsRev"] >= 11):   # Weapons are now called Belongings
        for k in tabs:
            for x in tabs[k]:
                if "weapon" in x["label"].lower():
                    x["label"] = x["label"].replace("Weapons", "Belongings").replace("Weapon", "Belonging").replace("weapons", "belongings").replace("weapon", "belonging")
    if not (isinstance(d.get("tabsRev"), int) and d["tabsRev"] >= 10) and not any(x["type"] == "foreshadow" for x in tabs["episode"]):
        fid = "foreshadow"
        while any(x["id"] == fid for x in tabs["episode"]):
            fid += "x"
        ai = next((i for i, x in enumerate(tabs["episode"]) if x["type"] == "appearances"), None)
        if ai is None:
            ai = next((i for i, x in enumerate(tabs["episode"]) if x["type"] == "plot"), None)
        tabs["episode"].insert(len(tabs["episode"]) if ai is None else ai + 1, {"id": fid, "label": "Callbacks", "type": "foreshadow"})
    if not (isinstance(d.get("tabsRev"), int) and d["tabsRev"] >= 12):   # Foreshadowing is now called Callbacks
        for x in tabs["episode"]:
            if x["type"] == "foreshadow" and x["label"] == "Foreshadowing":
                x["label"] = "Callbacks"
    owners_mig = False
    if not (isinstance(d.get("tabsRev"), int) and d["tabsRev"] >= 9):
        ht = next((x for x in tabs["weapon"] if x["id"] == "history" and x["type"] == "text"), None)
        if ht and not any(x["id"] == "owners" for x in tabs["weapon"]):
            ht["id"], ht["type"] = "owners", "owners"
            if ht["label"] == "History & owners":
                ht["label"] = "Owners"
            owners_mig = True
    premise_mig = {}
    if not (isinstance(d.get("tabsRev"), int) and d["tabsRev"] >= 6):
        for k in tabs:
            st = next((x for x in tabs[k] if x["id"] == "summary" and x["type"] == "text"), None)
            if st and not any(x["id"] == "premise" for x in tabs[k]):
                st["id"] = "premise"
                if st["label"] == "Summary":
                    st["label"] = "Premise"
                premise_mig[k] = True
    details = {}
    raw_d = d.get("details") if isinstance(d.get("details"), dict) else {}
    exists = {"episode": mids, "char": names, "weapon": wids, "place": pids}
    for key, v in raw_d.items():
        kind, _, ident = str(key).partition(":")
        if kind not in exists or ident not in exists[kind] or not isinstance(v, dict):
            continue
        o = {"text": {}, "notes": [], "images": [], "scenes": {}, "appears": []}
        aseen = set()
        for a in (v.get("appears") or [])[:600]:
            if isinstance(a, dict) and a.get("k") in ("char", "weapon", "place") and isinstance(a.get("id"), str) and a["id"] in exists[{"char": "char", "weapon": "weapon", "place": "place"}[a["k"]]] and (a["k"], a["id"]) not in aseen:
                aseen.add((a["k"], a["id"]))
                oa = {"k": a["k"], "id": a["id"]}
                if a.get("src") == "plot":
                    oa["src"] = "plot"
                if a["k"] == "char":
                    if a.get("age") in AGES:
                        oa["age"] = a["age"]
                    if isinstance(a.get("sages"), dict):
                        sg = {sk: sv for sk, sv in list(a["sages"].items())[:60] if isinstance(sk, str) and ID.match(sk) and sv in AGES}
                        if sg:
                            oa["sages"] = sg
                via = [str(x).strip()[:60] for x in (a.get("via") if isinstance(a.get("via"), list) else []) if isinstance(x, str) and x.strip()][:8]
                if via:
                    oa["via"] = via
                o["appears"].append(oa)
        for tid, lst in (v.get("scenes") or {}).items():
            if isinstance(tid, str) and ID.match(tid) and isinstance(lst, list):
                out_s, sids = [], set()
                for sc in lst[:MAX_SCENES]:
                    if isinstance(sc, dict) and isinstance(sc.get("id"), str) and ID.match(sc["id"]) and sc["id"] not in sids and isinstance(sc.get("text"), str):
                        sids.add(sc["id"])
                        ns = {"id": sc["id"], "title": str(sc.get("title") or "")[:120], "text": sc["text"][:MAX_TEXT]}
                        if sc.get("status") in STATUSES:
                            ns["status"] = sc["status"]
                        if isinstance(sc.get("place"), str) and sc["place"] in pids:
                            ns["place"] = sc["place"]
                        if isinstance(sc.get("t"), (int, float)) and not isinstance(sc.get("t"), bool) and abs(sc["t"]) < 1e9 and sc["t"] == sc["t"]:
                            ns["t"] = sc["t"]
                        pls = []
                        for x in (sc.get("plotlines") if isinstance(sc.get("plotlines"), list) else []):
                            if isinstance(x, str) and x in pl_ids and x not in pls:
                                pls.append(x)
                        if pls:
                            ns["plotlines"] = pls
                        sn = []
                        for q in (sc.get("snaps") if isinstance(sc.get("snaps"), list) else [])[:30]:
                            if isinstance(q, dict) and isinstance(q.get("id"), str) and ID.match(q["id"]) and not any(z["id"] == q["id"] for z in sn) and isinstance(q.get("text"), str):
                                sn.append({"id": q["id"], "name": (q.get("name") if isinstance(q.get("name"), str) else "")[:80], "at": (q.get("at") if isinstance(q.get("at"), str) else "")[:40], "title": (q.get("title") if isinstance(q.get("title"), str) else "")[:120], "text": q["text"][:MAX_TEXT]})
                        if sn:
                            ns["snaps"] = sn
                        out_s.append(ns)
                if out_s:
                    o["scenes"][tid] = out_s
        for tid, txt in (v.get("text") or {}).items():
            if isinstance(tid, str) and ID.match(tid) and isinstance(txt, str) and txt.strip():
                o["text"][tid] = txt[:MAX_TEXT]
        for n in (v.get("notes") or [])[:MAX_NOTES]:
            if isinstance(n, dict) and isinstance(n.get("id"), str) and ID.match(n["id"]) and isinstance(n.get("text"), str):
                on = {"id": n["id"], "text": n["text"][:MAX_NOTE]}
                if isinstance(n.get("title"), str) and n["title"].strip():
                    on["title"] = n["title"].strip()[:120]
                cms = []
                for c in (n.get("comments") if isinstance(n.get("comments"), list) else [])[:100]:
                    if isinstance(c, dict) and isinstance(c.get("text"), str) and c["text"].strip() and isinstance(c.get("id"), str) and ID.match(c["id"]) and not any(x["id"] == c["id"] for x in cms):
                        cms.append({"id": c["id"], "text": c["text"][:2000], "at": c["at"][:40] if isinstance(c.get("at"), str) else ""})
                if cms:
                    on["comments"] = cms
                o["notes"].append(on)
        for im in (v.get("images") or [])[:60]:
            if isinstance(im, dict) and isinstance(im.get("f"), str) and FILE_OK.match(im["f"]):
                o["images"].append({"f": im["f"], "cap": str(im.get("cap") or "")[:200]})
        if owners_mig and kind == "weapon" and "history" in o["text"] and "owners" not in o["text"]:
            o["text"]["owners"] = o["text"].pop("history")
        if premise_mig.get(kind) and "summary" in o["text"] and "premise" not in o["text"]:
            o["text"]["premise"] = o["text"].pop("summary")
        if o["text"] or o["notes"] or o["images"] or o["scenes"] or o["appears"]:
            details[key] = o
    plot_tab = next((x for x in tabs["episode"] if x["type"] == "plot"), None)
    if plot_tab:   # every scene has a story time (a float); scenes without one get one between their neighbours in reading order
        flat_t = []
        for m in moments:
            en = details.get("episode:" + m["id"])
            if en:
                flat_t.extend(en["scenes"].get(plot_tab["id"], []))
        prev_t = None
        for i, sc in enumerate(flat_t):
            if "t" in sc:
                prev_t = sc["t"]
                continue
            nx = next((x["t"] for x in flat_t[i + 1:] if "t" in x), None)
            sc["t"] = (prev_t + nx) / 2 if prev_t is not None and nx is not None else (prev_t + 1 if prev_t is not None else (nx - 1 if nx is not None else 1))
            prev_t = sc["t"]
    links, lids = [], set()   # setup -> payoff links between chapters (and optionally scenes)
    def has_scene(mid, sid):
        en = details.get("episode:" + mid)
        return bool(en and any(x["id"] == sid for lst in en["scenes"].values() for x in lst))
    for l in (d.get("links") if isinstance(d.get("links"), list) else [])[:600]:
        if not isinstance(l, dict) or not isinstance(l.get("id"), str) or not ID.match(l["id"]) or l["id"] in lids or not isinstance(l.get("a"), dict) or not isinstance(l.get("b"), dict):
            continue
        am = l["a"].get("m") if isinstance(l["a"].get("m"), str) and l["a"].get("m") in mids else ""
        bm = l["b"].get("m") if isinstance(l["b"].get("m"), str) and l["b"].get("m") in mids else ""
        if (l["a"].get("m") and not am) or (l["b"].get("m") and not bm) or (not am and not bm):   # one end may be a chapter not chosen yet
            continue
        A, Bn = {"m": am}, {"m": bm}
        if am and isinstance(l["a"].get("s"), str) and has_scene(am, l["a"]["s"]):
            A["s"] = l["a"]["s"]
        if bm and isinstance(l["b"].get("s"), str) and has_scene(bm, l["b"]["s"]):
            Bn["s"] = l["b"]["s"]
        if A == Bn:
            continue
        lids.add(l["id"])
        links.append({"id": l["id"], "a": A, "b": Bn, "note": (l.get("note") if isinstance(l.get("note"), str) else "")[:600]})
    keys = [k for k in keys if not k.get("s") or has_scene(k["m"], k["s"])]
    wkeys = [k for k in wkeys if not k.get("s") or has_scene(k["m"], k["s"])]
    relations, rids = [], set()   # how characters are related, and where they sit on the Relationships page
    for r in (d.get("relations") if isinstance(d.get("relations"), list) else [])[:1500]:
        if not isinstance(r, dict) or not isinstance(r.get("id"), str) or not ID.match(r["id"]) or r["id"] in rids or not (r.get("a") in names or r.get("a") in wids) or not (r.get("b") in names or r.get("b") in wids) or r["a"] == r["b"]:
            continue
        rids.add(r["id"])
        o = {"id": r["id"], "a": r["a"], "b": r["b"], "label": (r.get("label").strip() if isinstance(r.get("label"), str) else "")[:60]}
        if r.get("dir") is False:
            o["dir"] = False
        relations.append(o)
    relpos = {}
    if isinstance(d.get("relpos"), dict):
        for k, v in list(d["relpos"].items())[:400]:
            if (k in names or k in wids) and isinstance(v, dict) and all(isinstance(v.get(c), (int, float)) and not isinstance(v.get(c), bool) and v.get(c) == v.get(c) and abs(v.get(c)) < 1e9 for c in ("x", "y")):
                relpos[k] = {"x": round(v["x"]), "y": round(v["y"])}
    if len(ents) > 400 or len(places) > 300 or len(moments) > 400 or len(weapons) > 200 or len(keys) > 20000 or len(wkeys) > 5000 or len(groups) > 80 or len(filters) > 100:
        raise ValueError("the story is larger than expected")
    meta = d.get("meta") or {}
    nxt = meta.get("nextId", len(places) + len(moments) + 1)
    if not isinstance(nxt, int) or isinstance(nxt, bool) or nxt < 1:
        raise ValueError("bad id counter")
    if not (isinstance(d.get("placesRev"), int) and d["placesRev"] >= 1):   # two locations every story has: before someone is born and after they die
        for nm in ("Not born", "Dead"):
            if any(p["name"].lower() == nm.lower() for p in places):
                continue
            while "p%d" % nxt in pids:
                nxt += 1
            pids.add("p%d" % nxt)
            places.append({"id": "p%d" % nxt, "name": nm, "group": ""})
            nxt += 1
    return {"version": 4, "meta": {"nextId": nxt, "saved": str(meta.get("saved", ""))[:40], "source": str(meta.get("source", ""))[:120],
                                   "id": str(meta.get("id") or "")[:40], "rev": str(meta.get("rev") or "")[:40],
                                   "title": (meta.get("title").strip() if isinstance(meta.get("title"), str) else "")[:120]},
            "groups": groups, "places": places, "entities": ents, "weapons": weapons, "moments": moments, "arcs": spans["arcs"], "subarcs": spans["subarcs"], "keys": keys, "wkeys": wkeys, "filters": filters, "tabs": tabs, "tabsRev": 12, "placesRev": 1, "plotlines": plotlines, "links": links, "relations": relations, "relpos": relpos, "details": details}


# ---- files -------------------------------------------------------------------------------------------------------------
PAGE = None  # __PAGE__ (filled in when this script is packaged)
HOME = None  # __HOME__ (the stories screen, filled in when this script is packaged)
DEMO = None  # __DEMO__ (the names-only example story, filled in when this script is packaged)
ICON = None  # __ICON__ (the app icon as base64 PNG, filled in when this script is packaged)


def _writer():
    try:
        import pwd
        full = (pwd.getpwuid(os.getuid()).pw_gecos or "").split(",")[0].strip()
        return full or pwd.getpwuid(os.getuid()).pw_name
    except (ImportError, KeyError, OSError):
        return os.environ.get("USER", "")


WRITER = _writer()   # saved with each change, so people sharing a story see who changed what


def cfg0(folder):
    return {"story": folder, "img": "/img/" + urllib.parse.quote(folder) + "/"}


def render_page(data, server=None):
    """The story page with the story embedded. `server` (the browser version) is the small settings object the page needs to talk to the local server."""
    page = PAGE or open(os.environ["TIMELINE_TEMPLATE"], encoding="utf-8").read()
    cfg = json.dumps(server).replace("<", "\\u003c") if server else "null"
    if server and ICON:   # the browser version: a tab icon (the read-only copies saved in story folders have none)
        page = page.replace("</head>", ICON_LINKS + "</head>", 1)
    blob = json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")
    fill = {"__TOKEN__": "", "__SERVER__": cfg, "__DATA__": blob}   # filled in one pass (review 2026-12-09 #17: a folder or writer named "…__DATA__…" was filled again)
    return re.sub(r"__TOKEN__|__SERVER__|__DATA__", lambda mt: fill[mt.group(0)], page)


def write_data(data):
    data["meta"]["saved"] = datetime.datetime.now().isoformat(timespec="seconds")
    data["meta"]["id"] = data["meta"].get("id") or secrets.token_hex(8)   # identity of this story file, never changes
    data["meta"]["rev"] = secrets.token_hex(4)                           # changes on every write
    tmp = DATA + ".tmp"
    with open_tmp(tmp) as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write("\n")
    os.replace(tmp, DATA)


def write_viewable(data, path):
    """A viewable application copy: the page with the story inside, read-only (no server settings), written only when asked for."""
    tmp = path + ".tmp"
    with open_tmp(tmp) as f:
        f.write(render_page(data))
    os.replace(tmp, path)


def drop_old_copies(folder):
    """Older versions kept an automatic read-only copy of the page in each story folder; it is gone, and a stale one would only mislead."""
    for old in ("story.html", "timeline.html"):
        try:
            os.remove(os.path.join(folder, old))
        except OSError:
            pass


def time_name():
    """The time as backups are named: yyyyMMdd-HHmmss (local time)."""
    return time.strftime("%Y%m%d-%H%M%S")


def utc_time_name():
    """The time as versions are named: the same, in UTC (writers in other time zones share a story's versions, and the newest must sort last for all of them)."""
    return time.strftime("%Y%m%d-%H%M%S", time.gmtime())


def free_path(first, nth):
    """The first of first, nth(2), nth(3)… that nothing is using yet."""
    p, n = first, 2
    while os.path.exists(p):
        p, n = nth(n), n + 1
    return p


def keep_newest(folder, keep, pick):
    """Only the newest `keep` items in folder whose names pass pick stay (their names sort by time); older files and folders are removed."""
    if not os.path.isdir(folder):
        return
    for old in sorted(x for x in os.listdir(folder) if pick(x))[:-keep]:
        target = os.path.join(folder, old)
        shutil.rmtree(target, ignore_errors=True) if os.path.isdir(target) else os.remove(target)


def clear_old_pieces(path):
    """An older layout's folders (and a story kept in pieces' own), all cleared: before a fresh save or a restore writes the story again."""
    for sub in OLD_PIECE_DIRS:
        shutil.rmtree(os.path.join(path, sub), ignore_errors=True)


def keep_copy(label):
    os.makedirs(BACKUPS, exist_ok=True)
    keep = f"{BACKUPS}/data-{label}-{time_name()}.json"
    shutil.copy2(DATA, keep)
    return keep


def _piece_files(folder_path, sub):
    d = os.path.join(folder_path, sub)
    try:
        names = sorted(os.listdir(d))
    except OSError:
        return []
    out = []
    for n in names:
        if not n.endswith(".json") or n.startswith("."):
            continue
        try:
            j = read_json(os.path.join(d, n))
        except (OSError, ValueError):
            continue
        if isinstance(j, dict) and isinstance(j.get("key"), str):
            out.append(j)
    return out


def read_whole(folder_path):
    """The whole story as a dict. A story in the old single data.json is returned as it is. Layout 3 (data.json is an index holding each entry's description; the text is in
    bodies/, scenes' snapshots in snaps/) and layout 2 (one file per entry in details/) have their pieces put back in."""
    o = read_json(os.path.join(folder_path, "data.json"))
    layout = (o.get("meta") or {}).get("layout") if isinstance(o, dict) else None
    if layout == 2:
        o["details"] = {j["key"]: j["entry"] for j in _piece_files(folder_path, "details") if "entry" in j}
        return o
    if layout != 3:
        return o
    det = o.get("details") or {}
    for b in _piece_files(folder_path, "bodies"):
        e = det.setdefault(b["key"], {})
        if b.get("text"):
            e["text"] = b["text"]
        for n in e.get("notes") or []:
            nb = (b.get("notes") or {}).get(n.get("id"))
            if isinstance(nb, dict):
                n["text"] = nb.get("text", "")
                if "comments" in nb:
                    n["comments"] = nb["comments"]
        for tid, m in (b.get("scenes") or {}).items():
            for sc in (e.get("scenes") or {}).get(tid) or []:
                if sc.get("id") in m:
                    sc["text"] = m[sc["id"]]
    for sn in _piece_files(folder_path, "snaps"):
        e = det.get(sn["key"]) or {}
        for tid, m in (sn.get("scenes") or {}).items():
            for sc in (e.get("scenes") or {}).get(tid) or []:
                if sc.get("id") in m:
                    sc["snaps"] = m[sc["id"]]
    for e in det.values():
        e.setdefault("text", {})
        for n in e.get("notes") or []:
            n.setdefault("text", "")
        for lst in (e.get("scenes") or {}).values():
            for sc in lst or []:
                sc.pop("words", None)
                sc.pop("preview", None)
                sc.setdefault("text", "")
    o["details"] = det
    return o


# rules: begin (build.py writes this block from storage-rules.json: change the rules there, not here)
PIECE_DIRS = ('index', 'chart', 'entries', 'bodies', 'snaps')
OLD_PIECE_DIRS = ('details', 'bodies', 'snaps', 'entries', 'index', 'chart')
PIECE_OK = re.compile(r"^(data\.json|index/(chapters|cast|places|belongings|storylines|links)\.json|chart/[A-Za-z0-9_-]{1,20}\.json|(entries|bodies|snaps)/[A-Za-z0-9][A-Za-z0-9%._-]{0,200}\.json)$")
VERSION_OK = re.compile(r"^[0-9]{8}-[0-9]{6}(-[0-9]+|-[0-9a-f]{16}-(0|[0-9a-f]{16}(\+[0-9a-f]{16}){0,4}))?\.json$")
LOGGED = re.compile(r"^([0-9]{8}-[0-9]{6})-([0-9a-f]{16})-(0|[0-9a-f]{16}(?:\+[0-9a-f]{16}){0,4})\.json$")
FP_OK = re.compile(r"^[0-9a-f]{16}$")
COPY_OF = re.compile(r"^(.+?)(?: \((?:[0-9]+|[^()]*conflict[^()]*)\)| [0-9]+)\.json$", re.I)
SUGGEST_OK = re.compile(r"^[A-Za-z0-9][A-Za-z0-9 ._-]{0,79}$")
IMAGE_OK = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$")
PRESENCE_ID = re.compile(r"^[A-Za-z0-9]{6,40}$")
FOLDER_OK = re.compile(r"^[^./\\:\x00-\x1f][^/\\:\x00-\x1f]{0,119}$")
LOCK_NAME, LOCK_MS = '.saving', 20000
TOMB = b'{"_removed":true}'
SUGGEST_DIR, PRESENCE_DIR, PRESENCE_OLD = 'agent-suggestions', '.presence', 3600
VERSIONS_KEPT, BACKUPS_KEPT, MAX_FILE, MAX_SAVE = 30, 60, 12000000, 60000000
MAX_SCENES, MAX_TEXT, MAX_NOTES, MAX_NOTE = 60, 400000, 200, 100000
# rules: end


def stories_boot(payload):
    """The stories screen's data, put into its page: every "<" escaped, so a title like <!--<script> can never end the script early."""
    return ICON_LINKS + "<script>window.__LIB=%s;window.__TL_SERVER={};</script>" % json.dumps(payload).replace("<", "\\u003c")


def open_tmp(path, binary=False):
    """A temporary file to write and then move into place, opened afresh: a leftover, or a shortcut (symbolic link) someone put in its place, is taken away
    first and never followed (O_EXCL, O_NOFOLLOW), so a save can never write into some other file on this computer."""
    if os.path.lexists(path):
        os.remove(path)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_NOFOLLOW", 0), 0o644)
    return os.fdopen(fd, "wb") if binary else os.fdopen(fd, "w", encoding="utf-8")


def story_links(path):
    """Shortcuts (symbolic links) among a story's own files and folders, as paths inside it. One could point anywhere on this computer, so Scriptorium never
    reads, copies, writes or removes through one: a save, a copy and presence refuse while there is one."""
    out = []
    for top in ["data.json", "card.json", LOCK_NAME, PRESENCE_DIR, "images", "versions", "backups"] + list(dict.fromkeys(PIECE_DIRS + OLD_PIECE_DIRS)):
        p = os.path.join(path, top)
        if os.path.islink(p):
            out.append(top)
            continue
        if top == "backups":   # (each backup is checked when it is restored, never written through: review 2026-12-09 mac/web #25)
            continue
        if top == "versions":   # versions/<area>/<file>/: only its folders can be written through (each version file is new, and read with no shortcut followed)
            for a in (sorted(os.listdir(p)) if os.path.isdir(p) else []):
                ap = os.path.join(p, a)
                if os.path.islink(ap):
                    out.append(f"versions/{a}")
                    continue
                out += [f"versions/{a}/{n}" for n in (sorted(os.listdir(ap)) if os.path.isdir(ap) else []) if os.path.islink(os.path.join(ap, n))]
            continue
        for d, dirs, files in (os.walk(p) if os.path.isdir(p) else []):
            out += [os.path.relpath(os.path.join(d, n), path) for n in dirs + files if os.path.islink(os.path.join(d, n))]
    return out


LINK_REFUSED = "This story's folder holds a shortcut (symbolic link): {}. Scriptorium does not read or write through one, because it could point anywhere on this computer. Remove it, then try again."


def fingerprint(data):
    """A file's fingerprint: the first 16 hex digits of the SHA-256 of its exact bytes (the page, the Mac app and the web version work it out the same way)."""
    return hashlib.sha256(data.encode("utf-8") if isinstance(data, str) else data).hexdigest()[:16]


TOMB_FP = fingerprint(TOMB)


def utf8_or_none(data):
    """Bytes as text, or None if there are none or they are not UTF-8."""
    try:
        return None if data is None else data.decode("utf-8")
    except UnicodeDecodeError:
        return None


def read_bytes(path):
    """A story's file as bytes, or None. Never read through a shortcut: not when the file is one, nor when its folder is (review 2026-12-09 #21: a shortcut
    planted in bodies/ was read and shown)."""
    if os.path.islink(os.path.dirname(path)):
        return None
    try:
        fd = os.open(path, os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0))
    except OSError:
        return None
    with os.fdopen(fd, "rb") as f:
        try:
            return f.read()
        except OSError:
            return None


def versions_readable(story_path, rel):
    """A file's earlier versions are read only if no folder on the way to them is a shortcut (review 2026-12-09 mac/web #23: one planted in versions/ was read
    when the story opened, as a lost save, and shown)."""
    d = os.path.join(story_path, "versions")
    if os.path.islink(d):
        return False
    for part in rel[:-5].split("/"):
        d = os.path.join(d, part)
        if os.path.islink(d):
            return False
    return True


def read_json(path):
    """A story's JSON file (never through a shortcut). Raises OSError when it can't be read, ValueError when it isn't JSON."""
    data = read_bytes(path)
    if data is None:
        raise OSError(f"{os.path.basename(path)} could not be read")
    return json.loads(data.decode("utf-8"))


def parents_of(data):
    """The versions a file says it was built on: its _parent and the lost saves it merged in (_merged)."""
    try:
        o = json.loads(data.decode("utf-8") if isinstance(data, bytes) else data)
    except (ValueError, UnicodeDecodeError, AttributeError):
        return []
    if not isinstance(o, dict):
        return []
    out = [o["_parent"]] if isinstance(o.get("_parent"), str) and FP_OK.match(o["_parent"]) else []
    out += [x for x in (o.get("_merged") if isinstance(o.get("_merged"), list) else []) if isinstance(x, str) and FP_OK.match(x) and x not in out]
    return out[:5]


def version_dir(folder_path, rel):
    return os.path.join(folder_path, "versions", rel[:-5])


def logged_versions(vdir):
    """The kept versions of one file that say what they were built on: [(name, fingerprint, [parents])]."""
    out = []
    for n in (os.listdir(vdir) if os.path.isdir(vdir) else []):
        m = LOGGED.match(n)
        if m:
            out.append((n, m.group(2), [] if m.group(3) == "0" else m.group(3).split("+")))
    return out


def log_version(folder_path, rel, data, fp, parents):
    """Keeps a saved version of a file as versions/<path>/<time>-<fingerprint>-<parents>.json (newest 30). Every saved version is kept, the one in use too, so a save
    is never lost even when two land at the same moment, and the names say which version each was built on."""
    vdir = version_dir(folder_path, rel)
    os.makedirs(vdir, exist_ok=True)
    name = f"{utc_time_name()}-{fp}-{'+'.join(parents[:5]) or '0'}.json"
    if not os.path.exists(os.path.join(vdir, name)):
        with open_tmp(os.path.join(vdir, name) + ".tmp", binary=True) as f:
            f.write(data)
        os.replace(os.path.join(vdir, name) + ".tmp", os.path.join(vdir, name))
    keep_newest(vdir, VERSIONS_KEPT, lambda x: x.endswith(".json"))


def keep_unlogged(folder_path, rel, data=None):
    """Before a file is replaced or removed: the version on disk is kept if it never was (written before every version was kept, or by hand). Answers its fingerprint."""
    data = read_bytes(os.path.join(folder_path, rel)) if data is None else data
    if data is None:
        return None
    fp = fingerprint(data)
    if not any(e[1] == fp for e in logged_versions(version_dir(folder_path, rel))):
        log_version(folder_path, rel, data, fp, parents_of(data))
    return fp


def piece_bytes(path):
    """Every file of a story kept in pieces (data.json and its piece folders), as exact bytes: {path: data}. Shortcuts are left out."""
    out = {}
    for rel in ["data.json"] + [f"{d}/{n}" for d in PIECE_DIRS for n in (sorted(os.listdir(os.path.join(path, d))) if os.path.isdir(os.path.join(path, d)) else [])]:
        full = os.path.join(path, rel)
        if PIECE_OK.match(rel) and os.path.isfile(full) and not os.path.islink(full):
            data = read_bytes(full)
            if data is not None:
                out[rel] = data
    return out


def record_replaced(path, before):
    """After a story's files were replaced at once (adopting a copy): each file now in place is kept as a version built on the one it replaced, and each that
    is gone as removed, as a save would. Otherwise the versions they replaced look like saves nobody merged, and the next opening brings them back."""
    after = piece_bytes(path)
    for rel, data in after.items():
        fp, old = fingerprint(data), (keep_unlogged(path, rel, before[rel]) if rel in before else None)
        if old != fp:
            log_version(path, rel, data, fp, [old] if old else [])
    for rel, data in before.items():
        if rel not in after:
            log_version(path, rel, TOMB, TOMB_FP, [keep_unlogged(path, rel, data)])


def lost_saves(folder_path, rel, current=None):
    """Saves of this file that no later save was built on and that are not in the version in use (two saves landed at the same moment, or a syncing service
    kept only one): [{ path, name, base }], base being the kept version it was built on, if there is one."""
    entries = logged_versions(version_dir(folder_path, rel))
    data = read_bytes(os.path.join(folder_path, rel)) if current is None else current
    if not entries or data is None:
        return []   # a removed file: its versions are history, not lost saves
    by_fp, has_child = {}, set()
    for e in entries:
        by_fp.setdefault(e[1], []).append(e)
        has_child.update(e[2])
    seen, todo = set(), [fingerprint(data)] + parents_of(data)
    while todo:
        f = todo.pop()
        if f not in seen:
            seen.add(f)
            for e in by_fp.get(f, []):
                todo.extend(e[2])
    out = []
    for fp, es in by_fp.items():
        if fp in seen or fp in has_child or fp == TOMB_FP:
            continue
        e = sorted(es)[-1]
        base = next((sorted(by_fp[q])[-1][0] for q in e[2] if q in by_fp), None)
        out.append({"path": rel, "name": e[0], "base": base})
    return out


def sync_copies(folder_path):
    """Conflicted copies a syncing service left next to a story's files: [{ path, copy, base }]."""
    out = []
    for d in [""] + list(PIECE_DIRS):
        dd = os.path.join(folder_path, d) if d else folder_path
        for n in (sorted(os.listdir(dd)) if os.path.isdir(dd) else []):
            m, pre = COPY_OF.match(n), (d + "/" if d else "")
            if not m or PIECE_OK.match(pre + n) or not PIECE_OK.match(pre + m.group(1) + ".json") or not os.path.isfile(os.path.join(dd, n)):
                continue
            rel, par = pre + m.group(1) + ".json", parents_of(read_bytes(os.path.join(dd, n)) or b"")
            ents = logged_versions(version_dir(folder_path, rel))
            base = next((sorted(e for e in ents if e[1] == par[0])[-1][0] for _ in [0] if par and any(e[1] == par[0] for e in ents)), None)
            if par and (read_bytes(os.path.join(folder_path, rel)) or b"") and fingerprint(read_bytes(os.path.join(folder_path, rel))) == par[0]:
                base = "@current"   # built on the version in use: that is what it changed
            out.append({"path": rel, "copy": pre + n, "base": base})
    return out


def copy_ok(c):
    """A conflicted copy's path: a copy of a story file, in the story folder or one of its piece folders."""
    if not isinstance(c, str) or c.count("/") > 1:
        return None
    d, n = (c.split("/") if "/" in c else ["", c])
    m = COPY_OF.match(n)
    if not m or (d and d not in PIECE_DIRS) or PIECE_OK.match(c):
        return None
    rel = (d + "/" if d else "") + m.group(1) + ".json"
    return rel if PIECE_OK.match(rel) else None


def read_lock(folder_path):
    """The story's lock: None if there is none, {} if it cannot be read (being written this instant, or damaged)."""
    try:
        with open(os.path.join(folder_path, LOCK_NAME), encoding="utf-8") as f:
            o = json.load(f)
        return o if isinstance(o, dict) else {}
    except FileNotFoundError:
        return None
    except (OSError, ValueError):
        return {}


SUGGEST_SUBS = PIECE_DIRS   # a set of suggestions may hold the same piece folders as a story


def suggestion_sets(story_path):
    """The sets of suggestions for this story, in <stories folder>/agent-suggestions/<this story's folder>/: each a folder with a data.json (a whole story,
    or a story's own small files). Another story's suggestions are never listed."""
    sd, out = os.path.join(os.path.dirname(story_path), SUGGEST_DIR, os.path.basename(story_path)), []
    if os.path.islink(sd) or os.path.islink(os.path.dirname(sd)):   # (review 2026-12-09 mac/web #23)
        return out
    try:
        names = sorted(os.listdir(sd))
    except OSError:
        return out
    for n in names:
        dj = os.path.join(sd, n, "data.json")
        if not SUGGEST_OK.match(n) or os.path.islink(os.path.join(sd, n)) or not os.path.isfile(dj):   # (never through a shortcut: review 2026-12-09 #21)
            continue
        title, about = "", ""
        try:
            title = str(((read_json(dj).get("meta") or {}).get("title")) or "")[:120]
        except (OSError, ValueError, AttributeError):
            title = ""
        try:
            about = str(read_json(os.path.join(sd, n, "about.json")).get("summary") or "")[:2000]
        except (OSError, ValueError, AttributeError):
            about = ""
        out.append({"name": n, "title": title, "about": about, "at": int(os.path.getmtime(dj) * 1000)})
    return out


def suggestion_files(story_path, name):
    """One of this story's sets, as text: data.json (and about.json), and the story's small files if it holds them. None if this story has no such set."""
    if not isinstance(name, str) or not SUGGEST_OK.match(name):
        return None
    base = os.path.join(os.path.dirname(story_path), SUGGEST_DIR, os.path.basename(story_path), name)
    if any(os.path.islink(x) for x in (os.path.dirname(base), os.path.dirname(os.path.dirname(base)))) or os.path.islink(base) or not os.path.isfile(os.path.join(base, "data.json")):   # (review 2026-12-09 #21)
        return None
    files, total = {}, 0
    rels = ["data.json", "about.json"]
    for sub in SUGGEST_SUBS:
        try:
            rels += [f"{sub}/{n}" for n in sorted(os.listdir(os.path.join(base, sub))) if n.endswith(".json")]
        except OSError:
            pass
    for rel in rels:
        data = read_bytes(os.path.join(base, rel))
        if data is None:
            continue
        total += len(data)
        if total > MAX_SAVE:   # refused whole, never handed back cut short (review 2026-12-09 mac/web #40)
            return "too large"
        files[rel] = data.decode("utf-8", "replace")
    return files




def presence(folder_path, me, leave=False):
    """Who has this story open. me: {id, name, editing, saved} of the window asking; its file .presence/<id>.json is written (or, leave, removed). Answers everyone's files."""
    pd, now = os.path.join(folder_path, PRESENCE_DIR), time.time()
    if os.path.islink(pd):   # a shortcut in place of the presence folder: nothing is written or cleared through it
        return []
    mid = me.get("id") if isinstance(me, dict) and isinstance(me.get("id"), str) and PRESENCE_ID.match(me.get("id")) else None
    if mid and leave:
        try:
            os.remove(os.path.join(pd, mid + ".json"))
        except OSError:
            pass
        return []
    if mid:
        ed = [str(k)[:200] for k in (me.get("editing") or []) if isinstance(k, str)][:40] if isinstance(me.get("editing"), list) else []
        o = {"id": mid, "name": str(me.get("name") or "")[:80], "editing": ed, "open": str(me.get("open") or "")[:200], "saved": me.get("saved")[:25] if isinstance(me.get("saved"), str) else None, "t": int(now * 1000)}
        os.makedirs(pd, exist_ok=True)
        with open_tmp(os.path.join(pd, mid + ".json.tmp")) as f:
            json.dump(o, f, ensure_ascii=False)
        os.replace(os.path.join(pd, mid + ".json.tmp"), os.path.join(pd, mid + ".json"))
    out = []
    try:
        names = sorted(os.listdir(pd))
    except OSError:
        names = []
    for n in names:
        if not n.endswith(".json"):
            continue
        fp = os.path.join(pd, n)
        if os.path.islink(fp):
            continue
        try:
            if now - os.path.getmtime(fp) > PRESENCE_OLD:
                os.remove(fp)
                continue
            with open(fp, encoding="utf-8") as f:
                o = json.load(f)
        except (OSError, ValueError):
            continue
        if isinstance(o, dict) and isinstance(o.get("t"), (int, float)):
            out.append(o)
    return out


def take_lock(folder_path, by):
    """Saves take turns. A save starts by making the story's lock file .saving, which the file system makes only if it is not there (one step, so only one save can),
    saying who is saving and until when; it lapses after LOCK_MS unless the save keeps going. Answers (token, None), or (None, { by, until }) while someone else saves."""
    lp = os.path.join(folder_path, LOCK_NAME)
    for _ in range(4):
        now = time.time() * 1000
        try:
            fd = os.open(lp, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o644)
        except FileExistsError:
            cur = read_lock(folder_path)
            if cur is None:
                continue   # let go a moment ago
            until = cur.get("until") if isinstance(cur.get("until"), (int, float)) else None
            if until is None:   # unreadable: someone is making it right now, unless it is old
                try:
                    if now - os.stat(lp).st_mtime * 1000 < LOCK_MS:
                        return None, {"by": "", "until": now + 1000}
                except OSError:
                    continue
            elif until > now:
                return None, {"by": str(cur.get("by") or ""), "until": until}
            aside = f"{lp}.stale-{secrets.token_hex(4)}"   # lapsed: moved aside (only one save can move it), then made again
            try:
                os.rename(lp, aside)
                moved = read_lock_file(aside)
                if moved.get("token") != cur.get("token"):   # it was taken again in between: give it back
                    os.rename(aside, lp)
                else:
                    os.remove(aside)
            except OSError:
                pass
            continue
        token = secrets.token_hex(12)
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump({"token": token, "by": str(by or "")[:80], "until": now + LOCK_MS, "at": time.strftime("%Y-%m-%dT%H:%M:%S")}, f)
        return token, None
    return None, {"by": "", "until": time.time() * 1000 + 1000}


def read_lock_file(path):
    try:
        with open(path, encoding="utf-8") as f:
            o = json.load(f)
        return o if isinstance(o, dict) else {}
    except (OSError, ValueError):
        return {}


def hold_lock(folder_path, token):
    """Is this save still the one holding the lock? If so it is kept for another LOCK_MS (each file written keeps a long save going)."""
    cur = read_lock(folder_path)
    if not cur or cur.get("token") != token:
        return False
    cur["until"] = time.time() * 1000 + LOCK_MS
    lp = os.path.join(folder_path, LOCK_NAME)
    try:
        with open_tmp(lp + ".tmp") as f:
            json.dump(cur, f)
        os.replace(lp + ".tmp", lp)
    except OSError:
        pass
    return True


def drop_lock(folder_path, token):
    cur = read_lock(folder_path)
    if cur and cur.get("token") == token:
        try:
            os.remove(os.path.join(folder_path, LOCK_NAME))
        except OSError:
            pass


def layout_of(folder_path):
    try:
        return (read_json(os.path.join(folder_path, "data.json")).get("meta") or {}).get("layout")
    except (OSError, ValueError, AttributeError):
        return None


def piece_stamp(folder_path, rel):
    """A file's stamp: last-modified time in milliseconds and size ("ms:size"), compared before it is written."""
    try:
        st = os.stat(os.path.join(folder_path, rel))
    except OSError:
        return None
    return f"{st.st_mtime_ns // 1_000_000}:{st.st_size}"


def all_pieces(folder_path):
    """Every file of a story kept in pieces (layout 4): data.json and the JSON files in its piece folders, as { path: text }."""
    out = {}
    for rel in ["data.json"] + [f"{d}/{n}" for d in PIECE_DIRS for n in (sorted(os.listdir(os.path.join(folder_path, d))) if os.path.isdir(os.path.join(folder_path, d)) else []) if PIECE_OK.match(f"{d}/{n}")]:   # a syncing service's "x 2.json" is not a story file
        text = utf8_or_none(read_bytes(os.path.join(folder_path, rel)))
        if text is not None:   # unreadable, a shortcut, or not UTF-8 text: skipped, as the Mac app does
            out[rel] = text
    return out


def pieces_for_page(folder_path, lazy=True):
    """A story in layout 4 goes to the page as its files and their stamps; the page puts it together. lazy: the text (bodies/) and snapshots (snaps/) are not sent
    (their stamps say they are there): the page reads each when it is needed. A read-only viewable copy gets everything."""
    files = all_pieces(folder_path)
    stamps = {p: piece_stamp(folder_path, p) for p in files}
    fps = {p: fingerprint(t) for p, t in files.items()}
    if lazy:
        files = {p: t for p, t in files.items() if not p.startswith(("bodies/", "snaps/"))}
    return {"__pieces": 4, "files": files, "stamps": stamps, "fps": fps, "lazy": lazy}


def whole_text(folder_path):
    """The whole story as the single-file text a backup is kept in (no layout mark, so a restored backup is read as a whole story, never as an index)."""
    if layout_of(folder_path) == 4:
        return None   # only the page puts a story in layout 4 together
    o = read_whole(folder_path)
    o["meta"] = {k: v for k, v in (o.get("meta") or {}).items() if k != "layout"}
    return json.dumps(o, ensure_ascii=False)


def load_data():
    if layout_of(DATA_DIR) == 4:
        return pieces_for_page(DATA_DIR, lazy=False)   # the page puts it together; a viewable copy cannot read anything later, so it gets everything
    return validate(read_whole(DATA_DIR))


def adopt(path):
    if not path:
        found = sorted(glob.glob(os.path.expanduser("~/Downloads/*-copy-*.json")) + glob.glob(os.path.expanduser("~/Downloads/*-timeline-*.json")), key=os.path.getmtime)
        if not found:
            sys.exit("No exported copy found in Downloads. In the app use File > Export a Copy, then run this again.")
        path = found[-1]
    try:
        with open(path, encoding="utf-8") as f:
            new = validate(json.load(f))
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as e:
        sys.exit(f"{path} cannot be used: {e}")
    # review 2026-12-09 mac/web #29: a story that is there, holds no shortcut, and nobody is saving (its turn is taken, as a save takes it)
    if not os.path.isdir(DATA_DIR):
        sys.exit(f"There is no story folder at {DATA_DIR}. Name one with --story (a folder that holds a data.json).")
    links = story_links(DATA_DIR)
    if links:
        sys.exit(LINK_REFUSED.format(links[0]))
    token, busy = take_lock(DATA_DIR, "the command line (--adopt)")
    if not token:
        sys.exit(f"{(busy or {}).get('by') or 'Someone'} is saving this story right now. Try again in a moment.")
    try:
        _adopt_now(path, new)
    finally:
        drop_lock(DATA_DIR, token)


def _adopt_now(path, new):
    if os.path.exists(DATA):
        if layout_of(DATA_DIR) == 4:   # kept in pieces: the whole story folder is kept first (its piece folders are cleared below)
            kept = Library(os.path.dirname(DATA_DIR)).snapshot_backup(os.path.basename(DATA_DIR), "-before-adopt")
            if not kept:
                sys.exit("The story as it is now could not be kept as a backup first, so nothing was changed.")
            print("Kept the story as it was in backups/ (before-adopt).")
        else:
            print("Kept the previous data.json in", keep_copy("before-adopt"))
        try:
            with open(DATA, encoding="utf-8") as f:
                old_id = ((json.load(f).get("meta") or {}).get("id")) or ""
        except (OSError, ValueError, AttributeError):
            old_id = ""
        new["meta"]["id"] = old_id or new["meta"]["id"]   # the story keeps its identity
    before = piece_bytes(DATA_DIR)
    write_data(new)
    try:
        os.remove(os.path.join(DATA_DIR, "card.json"))   # the story's title or chapters may differ now: the card is made again from it
    except OSError:
        pass
    clear_old_pieces(DATA_DIR)   # data.json is a whole story again (the old layout): the pieces of the story it replaces must not come back
    record_replaced(DATA_DIR, before)   # (and their versions are not taken for lost saves at the next opening)
    print(f"data.json now holds {path}: {len(new['moments'])} chapters, {len(new['entities'])} characters, {len(new['places'])} locations.")


# ---- the browser version: a small server on this Mac (127.0.0.1 only) around the same pages and the same folders -----------
# (a story's folder name: FOLDER_OK, among the shared rules above)
ICON_LINKS = '<link rel="icon" type="image/png" href="/favicon.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png">'
MIMES = {"png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg", "gif": "image/gif", "webp": "image/webp"}


def slug(title):
    s = unicodedata.normalize("NFKD", title).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:40].strip("-")
    return s or "story"


class Library:
    """The stories in user-data/: one folder each (the same layout the Mac app uses)."""

    def __init__(self, root):
        self.root = root
        self.card_saved = {}   # folder -> when its card says it was last saved (ms), or None
        self.card_known = {}   # folder -> (title, chapters) the card holds, so a save compares in memory and rewrites the card only when one of them changed

    def path(self, folder):
        return os.path.join(self.root, folder)

    def is_story(self, folder):
        return bool(FOLDER_OK.fullmatch(unicodedata.normalize("NFC", folder or ""))) and not os.path.islink(os.path.join(self.root, folder)) and os.path.isfile(os.path.join(self.root, folder, "data.json"))   # (a story folder that is a shortcut is not a story: review 2026-12-09 #21)

    def unique(self, title):
        base = slug(title)
        if base in (SUGGEST_DIR, "deleted-stories"):   # never the agent-suggestions folder (a story there became every story's suggestions folder: review 2026-12-09 mac/web #38)
            base += "-story"
        return os.path.basename(free_path(self.path(base), lambda n: self.path(f"{base}-{n}")))

    def read_whole(self, folder):
        try:
            o = read_whole(self.path(folder))
            return o if isinstance(o, dict) else None
        except (OSError, ValueError):
            return None

    def read(self, folder):
        try:
            o = read_json(os.path.join(self.path(folder), "data.json"))
            return o if isinstance(o, dict) else None
        except (OSError, ValueError):
            return None

    def title(self, folder):
        t = str(((self.read(folder) or {}).get("meta") or {}).get("title") or "").strip()
        return t or "Untitled story"

    @staticmethod
    def card_title(o):
        return str(((o or {}).get("meta") or {}).get("title") or "").strip() or "Untitled story"

    def card_read(self, folder):
        """(title, chapters) from the story's small card.json, or None when it is missing or unusable (damaged, another version, or copied in from another folder)."""
        try:
            with open(os.path.join(self.path(folder), "card.json"), encoding="utf-8") as f:
                c = json.load(f)
            if c.get("v") == 1 and c.get("folder") == folder and isinstance(c.get("title"), str) and isinstance(c.get("chapters"), int):
                self.card_saved[folder] = c.get("saved") if isinstance(c.get("saved"), (int, float)) else None
                return c["title"], c["chapters"]
        except (OSError, ValueError, AttributeError):
            pass
        return None

    def card_write(self, folder, title, chapters):
        """card.json: only what the stories screen shows (title, number of chapters) plus its own version and the folder it belongs to."""
        path = os.path.join(self.path(folder), "card.json")
        try:
            with open_tmp(path + ".tmp") as f:
                json.dump({"v": 1, "folder": folder, "title": title, "chapters": chapters, "saved": int(time.time() * 1000)}, f, ensure_ascii=False)   # saved: when (review 2026-12-09 mac/web #39)
                f.write("\n")
            os.replace(path + ".tmp", path)
            self.card_known[folder] = (title, chapters); self.card_saved[folder] = int(time.time() * 1000)
        except OSError:
            pass

    def apply_card(self, folder, card):
        """After a save, the page's {title, chapters}: the story's card is rewritten only when one of them changed."""
        card = card if isinstance(card, dict) else {}
        if isinstance(card.get("title"), str) and isinstance(card.get("chapters"), int):
            now_card = (card["title"].strip() or "Untitled story", card["chapters"])
            stale = time.time() * 1000 - (self.card_saved.get(folder) or 0) > 60000   # (the card also says when it was last saved, kept to the minute: review 2026-12-09 mac/web #39)
            if (self.card_known.get(folder) != now_card and self.card_read(folder) != now_card) or stale:
                self.card_write(folder, *now_card)

    def info(self, folder):
        """What a story's card on the stories screen shows: read from the small card.json (the story is not opened). A missing or unusable card (a new story, one copied in by hand,
        an older version's) is made from the story once. After that the card changes only when a save changes the title or the number of chapters."""
        mod = os.stat(os.path.join(self.path(folder), "data.json")).st_mtime * 1000
        c = self.card_read(folder)
        if c:   # the last save's time, as the card keeps it (data.json is rarely written by a save of a story in pieces: review 2026-12-09 mac/web #39)
            return {"folder": folder, "title": c[0], "chapters": c[1], "modified": max(mod, self.card_saved.get(folder) or 0)}
        o = self.read(folder) or {}
        title, chapters = self.card_title(o), len(o.get("moments") if isinstance(o.get("moments"), list) else [])   # (a list, or none: review 2026-12-09 mac/web #28)
        if (o.get("meta") or {}).get("layout") == 4:
            try:
                with open(os.path.join(self.path(folder), "index", "chapters.json"), encoding="utf-8") as f:
                    chapters = len(json.load(f).get("moments") or [])
            except (OSError, ValueError, AttributeError):
                pass
        if o:
            self.card_write(folder, title, chapters)
        return {"folder": folder, "title": title, "chapters": chapters, "modified": mod}

    def list(self):
        try:
            names = [n for n in os.listdir(self.root) if not n.startswith(".") and self.is_story(n)]
        except OSError:
            names = []
        out = []
        for n in names:   # one story that can't be read is left out, never the whole list (review 2026-12-09 mac/web #28)
            try:
                out.append(self.info(n))
            except (OSError, ValueError, TypeError, AttributeError):
                continue
        return sorted(out, key=lambda i: -i["modified"])

    def migrate_legacy(self):
        """One story kept directly in the library folder (the layout before there were several): move it into a folder of its own."""
        if not os.path.isfile(os.path.join(self.root, "data.json")):
            return None
        try:
            with open(os.path.join(self.root, "data.json"), encoding="utf-8") as f:
                title = str(((json.load(f).get("meta") or {}).get("title")) or "")
        except (OSError, ValueError, AttributeError):
            title = ""
        folder = self.unique(title or "story")
        os.makedirs(self.path(folder))
        for name in ("data.json", "backups", "images"):
            src = os.path.join(self.root, name)
            if os.path.exists(src):
                shutil.move(src, os.path.join(self.path(folder), name))
        drop_old_copies(self.root)
        return folder

    def create(self, title, demo=False):
        title = (title or "").strip()[:120] or "Untitled story"
        folder = self.unique(title)
        data = json.loads(DEMO) if (demo and DEMO) else {"version": 4, "meta": {}, "groups": [], "places": [], "entities": [], "weapons": [], "moments": [], "keys": [], "wkeys": [], "filters": []}
        data["meta"] = dict(data.get("meta") or {}, nextId=(data.get("meta") or {}).get("nextId", 1), saved="", id="", rev="", source="", title=title)
        os.makedirs(self.path(folder))
        with open(os.path.join(self.path(folder), "data.json"), "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False)
        self.card_write(folder, title, len(data.get("moments") or []))
        return folder

    def duplicate(self, folder):
        o = self.read(folder)
        if o is None or story_links(self.path(folder)):
            return None
        title = self.title(folder) + " copy"
        copy = self.unique(title)
        o["meta"] = dict(o.get("meta") or {}, title=title, id="", rev="")
        os.makedirs(self.path(copy))
        with open(os.path.join(self.path(copy), "data.json"), "w", encoding="utf-8") as f:
            json.dump(o, f, ensure_ascii=False)
        old_card = self.card_read(folder)   # a story kept in pieces has no chapters in data.json: its card knows them
        self.card_write(copy, title, old_card[1] if old_card else len(o.get("moments") or []))
        if os.path.isdir(os.path.join(self.path(folder), "images")):
            shutil.copytree(os.path.join(self.path(folder), "images"), os.path.join(self.path(copy), "images"), symlinks=True)
        for sub in OLD_PIECE_DIRS:   # the pieces of a story kept in pieces
            if os.path.isdir(os.path.join(self.path(folder), sub)):
                shutil.copytree(os.path.join(self.path(folder), sub), os.path.join(self.path(copy), sub), symlinks=True)
        return copy

    def rename(self, folder, title):
        was = read_bytes(os.path.join(self.path(folder), "data.json"))   # review 2026-12-09 #5: read once; the new title is built on exactly these bytes
        try:
            o = json.loads(was.decode("utf-8")) if was is not None else None
        except ValueError:
            o = None
        o = o if isinstance(o, dict) else None
        title = (title or "").strip()[:120]
        if o is None or not title:
            return False
        bdir = os.path.join(self.path(folder), "backups")
        os.makedirs(bdir, exist_ok=True)
        whole = whole_text(self.path(folder))
        if whole is not None:   # an older layout: the whole story, in one file
            with open(free_path(os.path.join(bdir, f"data-{time_name()}-before-rename.json"), lambda n: os.path.join(bdir, f"data-{time_name()}-before-rename-{n}.json")), "w", encoding="utf-8") as bf:
                bf.write(whole)
            keep_newest(bdir, BACKUPS_KEPT, lambda n: n.startswith("data-2") and n.endswith(".json"))
        old_fp = keep_unlogged(self.path(folder), "data.json", was)   # the title's earlier version, kept; the new one is built on it, as a save's is
        o["meta"] = dict(o.get("meta") or {}, title=title)
        if old_fp:
            o["_parent"] = old_fp
        tmp = os.path.join(self.path(folder), "data.json.tmp")
        with open_tmp(tmp) as f:
            json.dump(o, f, ensure_ascii=False)
        os.replace(tmp, os.path.join(self.path(folder), "data.json"))
        new = read_bytes(os.path.join(self.path(folder), "data.json"))
        if old_fp and new is not None:
            log_version(self.path(folder), "data.json", new, fingerprint(new), [old_fp])
        self.card_write(folder, title, (self.card_read(folder) or (None, len(o.get("moments") or [])))[1])   # the title changed, so the card does
        return True

    def trash(self, folder):
        """Moves the story to the Mac's Trash (never deletes it outright)."""
        trash = os.path.expanduser("~/.Trash")
        if not os.path.isdir(trash):
            return False
        dest = free_path(os.path.join(trash, folder), lambda n: os.path.join(trash, f"{folder} {n}"))
        shutil.move(self.path(folder), dest)
        return True

    def snapshot_backup(self, folder, tag=""):
        """A copy of the story as it is on disk now (data.json and every piece folder) in backups/data-<time><tag>/, for a story kept in pieces: made here, so no
        whole story has to travel from the page."""
        path = self.path(folder)
        if layout_of(path) != 4:
            return False
        bdir = os.path.join(path, "backups")
        base = f"data-{time_name()}{tag}"
        dest = free_path(os.path.join(bdir, base), lambda n: os.path.join(bdir, f"{base}-{n}"))
        os.makedirs(dest)
        try:
            shutil.copy2(os.path.join(path, "data.json"), os.path.join(dest, "data.json"))
            for sub in PIECE_DIRS:
                if os.path.isdir(os.path.join(path, sub)):
                    shutil.copytree(os.path.join(path, sub), os.path.join(dest, sub), symlinks=True)   # (a shortcut is copied as a shortcut, never what it points at)
        except OSError:
            shutil.rmtree(dest, ignore_errors=True)   # a half copy is never left for Restore to offer
            return False
        keep_newest(bdir, BACKUPS_KEPT, lambda x: x.startswith("data-2") and os.path.isdir(os.path.join(bdir, x)))   # the newest 60 folder copies (whole-story files are trimmed on their own, by Save)
        return True

    def call(self, folder, m):
        """One request from the page (see _call). A file error answers {"ok": false, "error"} instead of dropping the connection, as the Mac app does."""
        try:
            return self._call(folder, m)
        except (OSError, ValueError) as e:
            return {"ok": False, "error": f"The story's files could not be used ({e.__class__.__name__}: {e})."}

    def _begin(self, folder, path, m, paths, bases, token):
        """The rest of begin, once this save holds the story's turn (its caller lets the turn go if anything here fails)."""
        if m.get("fresh") and (layout_of(path) == 4 or (layout_of(path) is None and any(os.path.isdir(os.path.join(path, d)) for d in ("index", "entries", "chart")))):   # (data.json unreadable for a moment while the story is split: refused too, review 2026-12-09 mac/web #22) review 2026-12-09 #1: "fresh" (this page's first save into pieces), but another window or writer has split the
            conflicts = {p: piece_stamp(path, p) for p in all_pieces(path)}   # story since: clearing the pieces would lose their save, so every file goes back to be merged
            drop_lock(path, token)
            return {"ok": False, "conflicts": conflicts}
        if not m.get("fresh"):
            conflicts = {p: piece_stamp(path, p) for p in paths if piece_stamp(path, p) != bases.get(p)}
            if conflicts:
                drop_lock(path, token)
                return {"ok": False, "conflicts": conflicts}
        if m.get("migrate") or m.get("fresh"):   # review 2026-12-09 #3: every first save into pieces keeps the story as it was, whole
            whole = whole_text(path)
            if whole is not None:
                os.makedirs(os.path.join(path, "backups"), exist_ok=True)
                bdir = os.path.join(path, "backups")
                with open(free_path(os.path.join(bdir, f"data-{time_name()}-before-split.json"), lambda n: os.path.join(bdir, f"data-{time_name()}-before-split-{n}.json")), "w", encoding="utf-8") as f:
                    f.write(whole)
                keep_newest(bdir, BACKUPS_KEPT, lambda n: n.startswith("data-2") and n.endswith(".json"))   # the newest 60 whole-story files (review 2026-12-09 mac/web #27: the one-request save that trimmed them is gone)
        backed = bool(m.get("backup")) and self.snapshot_backup(folder)
        if m.get("fresh"):   # an older layout: nothing of it may stay
            clear_old_pieces(path)
        return {"ok": True, "backedUp": backed, "lock": token}

    def _call(self, folder, m):
        """One small request from the page while it saves, file by file (see the Mac app's Store.call): begin, read, write, remove, end; unlock, stamps, checks,
        readCopy and dropCopy; presence and leave."""
        path, op = self.path(folder), m.get("op")
        ok_path = lambda p: isinstance(p, str) and bool(PIECE_OK.match(p))
        token = m.get("lock")
        if op in ("write", "remove") and token is not None and not hold_lock(path, token):
            return {"ok": False, "lockLost": True}   # the save took so long that its turn lapsed: it starts again
        if op == "begin":
            paths, bases = m.get("paths") or [], m.get("bases") or {}
            if not (isinstance(paths, list) and all(ok_path(p) for p in paths) and isinstance(bases, dict)):
                return {"ok": False, "error": "That is not a story file."}
            links = story_links(path)
            if links:
                return {"ok": False, "error": LINK_REFUSED.format(links[0])}
            token, busy = take_lock(path, m.get("writer"))
            if busy:
                return {"ok": False, "busy": busy}
            try:
                return self._begin(folder, path, m, paths, bases, token)
            except Exception:
                drop_lock(path, token)   # the turn is let go whatever went wrong
                raise
        if op == "read":
            p = m.get("path")
            if not ok_path(p):
                return {"ok": False, "error": "No such file."}
            data = read_bytes(os.path.join(path, p))
            text = utf8_or_none(data)
            if data is not None and text is None:
                return {"ok": False, "error": f"The file {p} is not readable text."}   # never taken for "no such file" (as the Mac app)
            return {"ok": True, "text": text, "stamp": piece_stamp(path, p), "fp": None if data is None else fingerprint(data)}
        if op == "write":
            p, t = m.get("path"), m.get("text")
            try:
                o = json.loads(t) if isinstance(t, str) and len(t.encode("utf-8")) <= MAX_FILE else None   # (bytes, as the Mac app counts)
            except ValueError:
                o = None
            if not ok_path(p) or not isinstance(o, dict) or (p == "data.json" and not (isinstance(o.get("version"), int) and o["version"] >= 3)):
                return {"ok": False, "error": "That is not a story file."}
            fresh, dest = bool(m.get("fresh")), os.path.join(path, p)
            if not fresh and "base" in m and piece_stamp(path, p) != m.get("base"):
                return {"ok": False, "conflict": True}
            cur = read_bytes(dest)
            if not fresh and "parent" in m and (None if cur is None else fingerprint(cur)) != m.get("parent"):
                return {"ok": False, "conflict": True}   # its words changed since it was read, even if its time stamp did not say so
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            if not fresh and cur is not None:
                keep_unlogged(path, p, cur)
            data = t.encode("utf-8")
            with open_tmp(dest + ".tmp", binary=True) as f:
                f.write(data)
            os.replace(dest + ".tmp", dest)
            fp = fingerprint(data)
            declared = m.get("parent") if "parent" in m else (None if cur is None else fingerprint(cur))   # a write that does not say what it was built on was built on what it replaced
            log_version(path, p, data, fp, [x for x in [declared] + list(m.get("merged") or []) if isinstance(x, str) and FP_OK.match(x)])
            return {"ok": True, "stamp": piece_stamp(path, p), "fp": fp, "lost": lost_saves(path, p, data)}
        if op == "remove":
            p = m.get("path")
            if not ok_path(p):
                return {"ok": False, "error": "No such file."}
            if "base" in m and piece_stamp(path, p) != m.get("base"):
                return {"ok": False, "conflict": True}
            cur = read_bytes(os.path.join(path, p))
            if "parent" in m and m.get("parent") is not None and (None if cur is None else fingerprint(cur)) != m.get("parent"):
                return {"ok": False, "conflict": True}
            if cur is not None:
                log_version(path, p, TOMB, TOMB_FP, [keep_unlogged(path, p, cur)])
            try:
                os.remove(os.path.join(path, p))
            except OSError:
                pass
            if os.path.exists(os.path.join(path, p)):
                return {"ok": False, "error": f"The file {p} could not be removed."}   # never "gone" while it is still there
            return {"ok": True}
        if op == "end":
            if token is not None:
                drop_lock(path, token)
            self.apply_card(folder, m.get("card"))
            drop_old_copies(path)
            return {"ok": True, "time": time.strftime("%H:%M:%S")}
        if op == "unlock":
            if token is not None:
                drop_lock(path, token)
            return {"ok": True}
        if op == "stamps":
            paths = [p for p in (m.get("paths") or []) if ok_path(p)]
            return {"ok": True, "stamps": {p: piece_stamp(path, p) for p in paths}}
        if op == "checks":   # saves that were lost (two at the same moment) and syncing services' conflicted copies, to merge back in
            lost = []
            for rel in all_pieces(path):
                lost += lost_saves(path, rel)
            return {"ok": True, "lost": lost, "copies": sync_copies(path)}
        if op == "suggestions":   # what AI agents suggested, in agent-suggestions/ beside the stories
            return {"ok": True, "sets": suggestion_sets(path), "folder": os.path.basename(path)}
        if op == "suggestion":
            files = suggestion_files(path, m.get("name"))
            if files == "too large":
                return {"ok": False, "error": "That set of suggestions is larger than 60 MB, which looks wrong, so it was not read."}
            return {"ok": True, "files": files} if files is not None else {"ok": False, "error": "There is no such set of suggestions."}
        if op in ("presence", "leave"):   # who else has the story open (each window says so every minute or so), and leaving it
            people = presence(path, m.get("me"), op == "leave")
            return {"ok": True, "now": int(time.time() * 1000), "people": people}
        if op in ("readCopy", "dropCopy"):
            c, rel = m.get("copy"), copy_ok(m.get("copy"))
            if not rel:
                return {"ok": False, "error": "No such file."}
            data = read_bytes(os.path.join(path, c))
            if op == "readCopy":
                if data is not None and utf8_or_none(data) is None:
                    return {"ok": False, "error": "That copy is not readable text."}
                return {"ok": True, "text": utf8_or_none(data), "path": rel}
            links = story_links(path)
            if links:   # (nothing written through a shortcut: review 2026-12-09 #4)
                return {"ok": False, "error": LINK_REFUSED.format(links[0])}
            if data is not None:
                keep_unlogged(path, rel, data)   # kept with the file's versions before it goes
                try:
                    os.remove(os.path.join(path, c))
                except OSError:
                    pass
            if os.path.exists(os.path.join(path, c)):
                return {"ok": False, "error": "That copy could not be removed."}
            return {"ok": True}
        return {"ok": False, "error": "Unknown request."}

    def versions(self, folder, paths):
        out = []
        for p in paths or []:
            if not (isinstance(p, str) and PIECE_OK.match(p)):
                continue
            vdir = version_dir(self.path(folder), p)
            if not versions_readable(self.path(folder), p):   # (no folder on the way is a shortcut: review 2026-12-09 mac/web #23)
                continue
            for n in (os.listdir(vdir) if os.path.isdir(vdir) else []):
                if not VERSION_OK.match(n):
                    continue
                try:
                    o = read_json(os.path.join(vdir, n))
                except (OSError, ValueError):
                    o = {}
                o = o if isinstance(o, dict) else {}
                lm = LOGGED.match(n)
                if lm and lm.group(2) == TOMB_FP:
                    continue
                out.append({"path": p, "name": n, "by": str(o.get("_by") or ""), "at": str(o.get("_at") or ""), "fp": lm.group(2) if lm else None})
        return sorted(out, key=lambda v: (v["at"], v["name"]), reverse=True)

    def version(self, folder, p, name):
        if not (isinstance(p, str) and PIECE_OK.match(p) and isinstance(name, str) and VERSION_OK.match(name)):
            return None
        if not versions_readable(self.path(folder), p):
            return None
        return utf8_or_none(read_bytes(os.path.join(version_dir(self.path(folder), p), name)))   # (never through a shortcut; None when not UTF-8 text)

    def add_image(self, folder, ext, b64):
        ext = "jpg" if str(ext).lower() == "jpeg" else str(ext).lower()
        if ext not in ("png", "jpg", "gif", "webp") or len(b64) > 14_000_000:
            return None
        try:
            raw = base64.b64decode(b64, validate=True)
        except ValueError:
            return None
        if story_links(self.path(folder)):   # (nothing written through a shortcut: review 2026-12-09 #4)
            return None
        imgs = os.path.join(self.path(folder), "images")
        os.makedirs(imgs, exist_ok=True)
        name = f"img-{int(time.time() * 1000)}-{secrets.token_hex(2)}.{ext}"
        with open(os.path.join(imgs, name), "wb") as f:
            f.write(raw)
        return name


import base64
import http.server
import urllib.parse


class Handler(http.server.BaseHTTPRequestHandler):
    server_version = "Scriptorium"

    def log_message(self, *a):
        pass

    # ----- who may talk to this server: this Mac only, with the secret from the link printed when it started
    def _send(self, code, body=b"", ctype="text/html; charset=utf-8", headers=None):
        if isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Frame-Options", "DENY")   # (never inside another page's frame: review 2026-12-09 mac/web #28)
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _json(self, code, obj):
        self._send(code, json.dumps(obj), "application/json; charset=utf-8")

    def _host_ok(self):
        host = (self.headers.get("Host") or "").rsplit(":", 1)[0]
        origin = self.headers.get("Origin")
        if origin and origin != f"http://{self.headers.get('Host')}":
            return False
        return host in ("127.0.0.1", "localhost", SITE_HOST)

    def _cookie_name(self):
        """The secret's cookie is named after this server's port (review 2026-12-09 mac/web #16): browsers keep cookies per host, not per port, so with one name a
        second server on scriptorium.localhost (another run, or the Java version) replaced the first one's secret and its open pages could no longer save."""
        return f"tl{self.server.server_address[1]}"

    def _authed(self):
        for part in (self.headers.get("Cookie") or "").split(";"):
            k, _, v = part.strip().partition("=")
            if k == self._cookie_name() and secrets.compare_digest(v.encode("utf-8", "replace"), self.server.token.encode()):
                return True
        return False

    def _story(self, folder):
        return urllib.parse.unquote(folder) if self.server.lib.is_story(urllib.parse.unquote(folder)) else None

    def do_GET(self):
        self._safely(self._do_get)

    def do_POST(self):
        self._safely(self._do_post)

    def _safely(self, fn):
        """Any error a request meets is answered (500), never left as a dropped connection (review 2026-12-09 mac/web #28)."""
        try:
            fn()
        except (ConnectionError, BrokenPipeError):
            pass
        except Exception as e:   # noqa: BLE001 (the last safety net of a request)
            try:
                self._json(500, {"error": f"Something went wrong ({e.__class__.__name__}). Nothing was changed by this request."})
            except OSError:
                pass

    def _do_get(self):
        if not self._host_ok():
            return self._send(403, "Forbidden", "text/plain")
        u = urllib.parse.urlparse(self.path)
        q = urllib.parse.parse_qs(u.query)
        lib = self.server.lib
        if u.path in ("/favicon.png", "/apple-touch-icon.png", "/favicon.ico") and ICON:   # just the icon: nothing private, and browsers ask for it without the cookie
            return self._send(200, base64.b64decode(ICON), "image/png", {"Cache-Control": "public, max-age=3600"})
        if u.path == "/" and q.get("t") == [self.server.token]:   # the link from the terminal: remember it in a cookie, then show the stories
            return self._send(303, "", headers={"Set-Cookie": f"{self._cookie_name()}={self.server.token}; Path=/; HttpOnly; SameSite=Strict", "Location": "/"})
        if not self._authed():
            return self._send(401, "<p style='font:16px system-ui;margin:40px'>Open the link that was printed in the terminal when Scriptorium started (it carries a secret that keeps other websites out).</p>")
        if u.path == "/":
            payload = {"name": PRODUCT_NAME, "root": lib.root, "theme": "", "stories": lib.list()}
            boot = stories_boot(payload)
            return self._send(200, (HOME or "").replace("<!--__BOOT__-->", boot))
        if u.path.startswith("/story/"):
            folder = self._story(u.path[len("/story/"):])
            if not folder:
                return self._send(404, "No such story.", "text/plain")
            if layout_of(lib.path(folder)) == 4:
                return self._send(200, render_page(pieces_for_page(lib.path(folder)), dict(cfg0(folder), writer=WRITER)))
            data = lib.read_whole(folder)
            split = ((data or {}).get("meta") or {}).get("layout")
            cfg = dict(cfg0(folder), writer=WRITER)
            try:
                data = validate(data)
                if split in (2, 3):
                    data["meta"]["layout"] = split   # the page keeps track of which pieces are on disk (and converts layout 2)
            except (ValueError, KeyError, TypeError, AttributeError) as e:
                return self._send(500, f"This story could not be opened: {e}", "text/plain")
            return self._send(200, render_page(data, cfg))
        if u.path.startswith("/img/"):
            parts = u.path[len("/img/"):].split("/")
            folder = self._story(parts[0]) if len(parts) == 2 else None
            name = urllib.parse.unquote(parts[1]) if len(parts) == 2 else ""
            fp = os.path.join(lib.path(folder), "images", name) if folder and IMAGE_OK.match(name) else None
            raw = read_bytes(fp) if fp and os.path.isfile(fp) else None   # (never through a shortcut, the picture's or its folder's: review 2026-12-09 #4, #21)
            if raw is None:
                return self._send(404, "", "text/plain")
            return self._send(200, raw, MIMES.get(name.rsplit(".", 1)[-1].lower(), "application/octet-stream"), {"Cache-Control": "private, max-age=3600"})
        return self._send(404, "Not found", "text/plain")

    def _do_post(self):
        if not self._host_ok() or self.headers.get("X-TL") != "1" or not self._authed():
            return self._json(403, {"error": "Not allowed. Open the link that was printed in the Terminal when Scriptorium started again, then save."})
        try:
            n = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            n = -1
        if n < 0:   # (review 2026-12-09 mac/web #28: a length that is not a number, or below zero, is answered, never waited on)
            return self._json(400, {"error": "Bad request."})
        if n > 30_000_000:
            return self._json(413, {"error": "Too large."})
        body = self.rfile.read(n).decode("utf-8", "replace")
        lib = self.server.lib
        u = urllib.parse.urlparse(self.path)
        if u.path.startswith("/api/viewable/"):   # a viewable application copy of what the page holds now (nothing is written to the folder)
            folder = self._story(u.path[len("/api/viewable/"):])
            try:
                o = json.loads(body) if folder else None
                html = render_page(o) if isinstance(o, dict) and isinstance(o.get("moments"), list) else None
            except (ValueError, TypeError, AttributeError):
                html = None
            if html is None:
                return self._json(400, {"error": "That could not be made into a viewable copy."})
            return self._send(200, html, "text/html; charset=utf-8")
        if u.path.startswith("/api/call/"):   # one small request while the page saves, file by file
            folder = self._story(u.path[len("/api/call/"):])
            try:
                m = json.loads(body)
            except ValueError:
                m = None
            if not folder or not isinstance(m, dict):
                return self._json(400, {"ok": False, "error": "Bad request."})
            return self._json(200, lib.call(folder, m))
        if u.path.startswith("/api/versions/") or u.path.startswith("/api/version/"):   # earlier versions of a story's pieces, for the History dialog
            one = u.path.startswith("/api/version/")
            folder = self._story(u.path[len("/api/version/" if one else "/api/versions/"):])
            try:
                m = json.loads(body)
            except ValueError:
                m = {}
            if not folder or not isinstance(m, dict):
                return self._json(404, {"error": "No such story."})
            if one:
                return self._json(200, {"text": lib.version(folder, m.get("path"), m.get("name"))})
            return self._json(200, {"versions": lib.versions(folder, m.get("paths"))})
        if u.path.startswith("/api/image/"):
            folder = self._story(u.path[len("/api/image/"):])
            try:
                m = json.loads(body)
                name = lib.add_image(folder, m.get("ext"), m.get("data") or "") if folder else None
            except (ValueError, AttributeError):
                name = None
            return self._json(200 if name else 400, {"ok": True, "name": name} if name else {"error": "That picture could not be read."})
        if u.path == "/api/library":
            try:
                m = json.loads(body)
            except ValueError:
                return self._json(400, {"error": "Bad request."})
            kind, folder = m.get("type"), str(m.get("folder") or "")
            try:
                if kind == "new":
                    return self._json(200, {"open": lib.create(m.get("title"), bool(m.get("demo")))})
                if not lib.is_story(folder):
                    return self._json(404, {"error": "No such story."})
                if kind not in ("rename", "duplicate", "delete"):
                    return self._json(404, {"error": "Not found."})
                path = lib.path(folder)
                links = story_links(path)   # review 2026-12-09 #4: nothing is written through a shortcut in a story's folder (as a save refuses)
                if links and kind != "delete":
                    return self._json(200, {"error": LINK_REFUSED.format(links[0])})
                token, busy = take_lock(path, "the stories screen")   # review 2026-12-09 #5: renaming, copying and deleting take the story's turn, as a save does
                if not token:
                    return self._json(200, {"error": f"{(busy or {}).get('by') or 'Someone'} is saving this story right now. Try again in a moment."})
                moved = False
                try:
                    if kind == "rename":
                        return self._json(200, {"ok": lib.rename(folder, m.get("title"))})
                    if kind == "duplicate":
                        return self._json(200, {"ok": bool(lib.duplicate(folder))})
                    try:
                        os.remove(os.path.join(path, LOCK_NAME))   # (its turn goes with it: the story leaves the folder whole, without a stray lock)
                    except OSError:
                        pass
                    moved = lib.trash(folder)
                    return self._json(200 if moved else 500, {"ok": True} if moved else {"error": "The story could not be moved to the Trash."})
                finally:
                    if not moved:
                        drop_lock(path, token)
            except OSError as e:
                return self._json(500, {"error": str(e)})
        return self._json(404, {"error": "Not found."})


SITE_HOST = "scriptorium.localhost"   # the browser version's address: browsers send any name ending in .localhost to this computer (no setup), and treat it as safe, like localhost


def serve(port=0, open_browser=True):
    """Runs the browser version: http://scriptorium.localhost:<port>/ (this Mac only: it listens on 127.0.0.1). Stop it with Ctrl+C."""
    lib = Library(LIBRARY)
    os.makedirs(LIBRARY, exist_ok=True)
    lib.migrate_legacy()
    for p in ([port] if port else [8765, 0]):
        try:
            httpd = http.server.ThreadingHTTPServer(("127.0.0.1", p), Handler)
            break
        except OSError:
            httpd = None
    if httpd is None:
        sys.exit("Could not start the local server (the port is busy).")
    httpd.lib, httpd.token = lib, secrets.token_urlsafe(24)
    url = f"http://{SITE_HOST}:{httpd.server_address[1]}/?t={httpd.token}"
    print(f"Scriptorium is running in your browser: {url}", flush=True)
    print(f"It only answers this Mac. Press Ctrl+C here (or close this window) to stop it. Its stories are in {lib.root}; a story open in several places at once is safe (saves take turns, and changes are merged).", flush=True)
    if open_browser:
        import webbrowser
        webbrowser.open(url)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


def main():
    ap = argparse.ArgumentParser(description="Scriptorium data tools")
    ap.add_argument("--serve", action="store_true", help="run Scriptorium in your browser (a local server for this Mac only)")
    ap.add_argument("--port", type=int, default=0, help="with --serve: the port (default 8765, or any free one)")
    ap.add_argument("--no-open", action="store_true", help="with --serve: do not open the browser")
    ap.add_argument("--list", action="store_true", help="list the stories in user-data/")
    ap.add_argument("--story", metavar="NAME", help="work on one story (its folder name in user-data/)")
    ap.add_argument("--viewable", nargs="?", const=".", metavar="DIR", help="write a viewable application copy of each story (or of --story NAME) into DIR (default: here)")
    ap.add_argument("--adopt", nargs="?", const="", metavar="FILE", help="make a copy exported from the app that story's data.json")
    a = ap.parse_args()
    if a.serve:
        return serve(a.port, not a.no_open)
    stories = list_stories()
    if a.list:
        for s in stories:
            try:
                title = (json.load(open(f"{s}/data.json", encoding="utf-8")).get("meta") or {}).get("title") or "Untitled story"
            except (OSError, ValueError):
                title = "(unreadable)"
            print(f"{os.path.basename(s)}\t{title}")
        return 0
    if a.story:
        folder = a.story if os.path.isabs(a.story) else f"{LIBRARY}/{a.story}"
        if os.path.dirname(os.path.abspath(folder)) != os.path.abspath(LIBRARY) and os.path.abspath(folder) != os.path.abspath(LIBRARY):
            print("A story is a folder inside user-data/.")
            return 2
        stories = [folder]
    if a.adopt is not None:
        if len(stories) != 1:
            print("Say which story with --story NAME (see --list).")
            return 2
        use_story(stories[0])
        adopt(a.adopt)
        return 0
    if a.viewable is not None:
        if not stories:
            print("There are no stories yet.")
            return 1
        os.makedirs(a.viewable, exist_ok=True)
        for folder in stories:
            use_story(folder)
            path = os.path.join(a.viewable, os.path.basename(folder.rstrip("/")) + "-viewable.html")
            write_viewable(load_data(), path)
            print(f"Wrote {path}")
        return 0
    ap.print_help()
    return 0


if __name__ == "__main__":
    sys.exit(main())
