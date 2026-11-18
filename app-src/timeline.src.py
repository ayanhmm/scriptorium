#!/usr/bin/env python3
"""Story timeline: who was where, and when.

The app is the way to use it: double-click "Story Timeline.app" (built by app-src/build.py), edit in its window,
and every change is saved into user-data/data.json (the last 60 versions are kept in user-data/backups/).
Everything you create lives in user-data/; the rest of this folder is the app and its sources.

This script is the command-line side:

    python3 timeline.py --build      rewrite user-data/timeline.html (a read-only copy of the page) from data.json
    python3 timeline.py --adopt FILE make a copy exported from the app (File > Export a Copy) the folder's data.json;
                                         with no FILE it takes the newest timeline-*.json from Downloads
    python3 timeline.py --reimport   start again: data.json keeps only the lists of characters, belongings and locations,
                                         read from the Obsidian story notes (the old data.json goes to backups/)

Everything stays on your machine; nothing is sent anywhere.
data.json is the story data. timeline.html is a copy that is rewritten whenever data.json changes.

Data shape (version 4; version 3 files are upgraded when read): the chart is a set of time points ("moments", the columns) and locations (the rows). A key says where
a character was at a moment; until their next key they stay there. A belonging key says where a belonging was, or who held it.
"""
import argparse, datetime, glob, json, os, re, secrets, shutil, sys, time

HERE = os.environ.get("TIMELINE_DIR") or os.path.dirname(os.path.abspath(__file__))
ROOT = os.environ.get("TIMELINE_ROOT") or os.path.dirname(HERE)      # the TL folder (the one that holds timeline/)
VAULT = f"{ROOT}/StoryLine/Story Timeline"
DATA_DIR = os.environ.get("TIMELINE_DATA_DIR") or f"{HERE}/user-data"   # everything the author creates; the rest of the folder is the app
DATA = f"{DATA_DIR}/data.json"
BACKUPS = f"{DATA_DIR}/backups"
STATIC = f"{DATA_DIR}/timeline.html"


def tidy_legacy():
    """Older versions kept the author's files next to the app: move them into user-data/ once (nothing is overwritten)."""
    for name in ("data.json", "backups", "timeline.html"):
        old, new = f"{HERE}/{name}", f"{DATA_DIR}/{name}"
        if os.path.exists(old) and not os.path.exists(new):
            shutil.move(old, new)

# Colour slots 1-8 are the validated categorical palette (slot 0 = neutral). Groups can also carry their own hex colour.
GROUPS = [   # the starting character groups; from then on the groups live in data.json and are edited in the app
    {"id": "main",    "label": "Main characters",       "kind": "char", "slot": 1, "color": "", "icon": "circle"},
    {"id": "support", "label": "Supporting characters", "kind": "char", "slot": 2, "color": "", "icon": "square"},
    {"id": "antag",   "label": "Antagonists",           "kind": "char", "slot": 3, "color": "", "icon": "invtriangle"},
    {"id": "other",   "label": "Others",                "kind": "char", "slot": 4, "color": "", "icon": "ring"},
]

# ---- the starting lists, read from the Obsidian story notes ------------------------------------------------------------
SECTION_GROUP = {}
HEADING_GROUP = {}
NAME_GROUP = {}

WEAPONS = []   # name, note


def _frontmatter(path):
    t = open(path, encoding="utf-8").read()
    m = re.match(r"^---\n([\s\S]*?)\n---\n?", t)
    d = {}
    for line in m.group(1).splitlines():
        k, _, v = line.partition(":")
        v = v.strip()
        try:
            d[k.strip()] = json.loads(v)
        except Exception:
            d[k.strip()] = v.strip('"')
    return d, t[m.end():]


def _clean(x):
    return re.sub(r"\|.*$", "", re.sub(r"^\[\[|\]\]$", "", str(x))).split("#")[0].strip()


def place_names(used_in_order):
    """Every location from the story notes: the ones the old episodes used first (in story order), then the rest A to Z."""
    names = list(used_in_order)
    try:
        extra = sorted(f[:-3] for f in os.listdir(f"{VAULT}/Codex/Locations") if f.endswith(".md"))
    except OSError:
        extra = []
    return names + [n for n in extra if n not in names]


def new_data(entities, weapons, places, meta_id="", source=""):
    return {"version": 4,
            "meta": {"nextId": len(places) + 1, "saved": "", "id": meta_id, "rev": "", "source": source},
            "groups": [dict(g) for g in GROUPS], "places": [{"id": f"p{i + 1}", "name": n, "group": ""} for i, n in enumerate(places)],
            "entities": entities, "weapons": [{"id": n, "note": note} for n, note in weapons],
            "moments": [], "keys": [], "wkeys": [], "filters": []}


def seed_from_notes():
    sec, sections = None, {}
    for line in open(f"{ROOT}/sheet-01-characters.md", encoding="utf-8"):
        m = re.match(r"^(#{1,2}) (.+?)\s*$", line)
        if m:
            if m.group(1) == "#":
                sec = m.group(2)
                sections[sec] = sec
            else:
                sections[m.group(2)] = sec
    used = []
    for f in sorted(os.listdir(f"{VAULT}/Scenes")):
        if f.endswith(".md"):
            loc = _clean(_frontmatter(f"{VAULT}/Scenes/{f}")[0]["location"])
            if loc not in used:
                used.append(loc)
    ents = []
    for f in sorted(os.listdir(f"{VAULT}/Codex/Characters")):
        if not f.endswith(".md"):
            continue
        d, body = _frontmatter(f"{VAULT}/Codex/Characters/{f}")
        m = re.search(r"\[\[sheet-01-characters#([^\]|]+)", body)
        heading = m.group(1).strip() if m else None
        group = NAME_GROUP.get(d["name"]) or HEADING_GROUP.get(heading) or SECTION_GROUP.get(sections.get(heading, ""), None) or "other"
        ents.append({"id": d["name"], "name": d["name"], "group": group, "role": d.get("role", "")})
    return new_data(ents, WEAPONS, place_names(used), source="the lists were read from the story notes on " + datetime.date.today().isoformat())


def migrate_v2(old):
    """The earlier shape (one set of characters per episode). The chart is cleared: only the three lists are kept."""
    used = []
    for s in old.get("scenes", []):
        if s.get("loc") and s["loc"] not in used:
            used.append(s["loc"])
    ents = [{"id": e["id"], "name": e["id"], "group": e["group"], "role": e.get("role", "")} for e in old["entities"]]
    weapons = [(w["id"], w.get("note", "")) for w in old["weapons"]]
    meta = old.get("meta") or {}
    return new_data(ents, weapons, place_names(used), meta_id=str(meta.get("id") or ""),
                    source="chart cleared on " + datetime.date.today().isoformat() + "; the lists were kept")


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
    "episode": [_t("premise", "Premise"), _t("plot", "Plot", "plot"), _t("appears", "Appearances", "appearances"), _t("foreshadow", "Foreshadowing", "foreshadow"), _t("sidenotes", "Side notes", "notes")],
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
        raise ValueError("this timeline file is from an older version")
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
        tabs["episode"].insert(len(tabs["episode"]) if ai is None else ai + 1, {"id": fid, "label": "Foreshadowing", "type": "foreshadow"})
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
                for sc in lst[:60]:
                    if isinstance(sc, dict) and isinstance(sc.get("id"), str) and ID.match(sc["id"]) and sc["id"] not in sids and isinstance(sc.get("text"), str):
                        sids.add(sc["id"])
                        ns = {"id": sc["id"], "title": str(sc.get("title") or "")[:120], "text": sc["text"][:60000]}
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
                                sn.append({"id": q["id"], "name": (q.get("name") if isinstance(q.get("name"), str) else "")[:80], "at": (q.get("at") if isinstance(q.get("at"), str) else "")[:40], "title": (q.get("title") if isinstance(q.get("title"), str) else "")[:120], "text": q["text"][:60000]})
                        if sn:
                            ns["snaps"] = sn
                        out_s.append(ns)
                if out_s:
                    o["scenes"][tid] = out_s
        for tid, txt in (v.get("text") or {}).items():
            if isinstance(tid, str) and ID.match(tid) and isinstance(txt, str) and txt.strip():
                o["text"][tid] = txt[:60000]
        for n in (v.get("notes") or [])[:200]:
            if isinstance(n, dict) and isinstance(n.get("id"), str) and ID.match(n["id"]) and isinstance(n.get("text"), str):
                on = {"id": n["id"], "text": n["text"][:24000]}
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
        raise ValueError("the timeline is larger than expected")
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
                                   "id": str(meta.get("id") or "")[:40], "rev": str(meta.get("rev") or "")[:40]},
            "groups": groups, "places": places, "entities": ents, "weapons": weapons, "moments": moments, "arcs": spans["arcs"], "subarcs": spans["subarcs"], "keys": keys, "wkeys": wkeys, "filters": filters, "tabs": tabs, "tabsRev": 11, "placesRev": 1, "plotlines": plotlines, "links": links, "relations": relations, "relpos": relpos, "details": details}


# ---- files -------------------------------------------------------------------------------------------------------------
PAGE = None  # __PAGE__ (filled in when this script is packaged)


def render_page(data):
    page = PAGE or open(os.environ["TIMELINE_TEMPLATE"], encoding="utf-8").read()
    return page.replace("__TOKEN__", "").replace("__DATA__", json.dumps(data, ensure_ascii=False).replace("</", "<\\/"))


def write_data(data):
    data["meta"]["saved"] = datetime.datetime.now().isoformat(timespec="seconds")
    data["meta"]["id"] = data["meta"].get("id") or secrets.token_hex(8)   # identity of this story file, never changes
    data["meta"]["rev"] = secrets.token_hex(4)                           # changes on every write
    tmp = DATA + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write("\n")
    os.replace(tmp, DATA)


def write_static(data):
    tmp = STATIC + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(render_page(data))
    os.replace(tmp, STATIC)


def keep_copy(label):
    os.makedirs(BACKUPS, exist_ok=True)
    keep = f"{BACKUPS}/data-{label}-{time.strftime('%Y%m%d-%H%M%S')}.json"
    shutil.copy2(DATA, keep)
    return keep


def load_data():
    with open(DATA, encoding="utf-8") as f:
        raw = json.load(f)
    if isinstance(raw, dict) and raw.get("version") == 2:      # the earlier shape: clear the chart, keep the lists
        print("Kept your earlier chart in", keep_copy("before-reset"))
        new = validate(migrate_v2(raw))
        write_data(new)
        print(f"The chart is cleared. data.json keeps {len(new['entities'])} characters, {len(new['weapons'])} belongings and {len(new['places'])} locations.")
        return new
    return validate(raw)


def adopt(path):
    if not path:
        found = sorted(glob.glob(os.path.expanduser("~/Downloads/timeline-*.json")), key=os.path.getmtime)
        if not found:
            sys.exit("No exported copy found in Downloads. In the app use File > Export a Copy, then run this again.")
        path = found[-1]
    try:
        with open(path, encoding="utf-8") as f:
            new = validate(json.load(f))
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as e:
        sys.exit(f"{path} cannot be used: {e}")
    if os.path.exists(DATA):
        print("Kept the previous data.json in", keep_copy("before-adopt"))
        new["meta"]["id"] = load_data()["meta"]["id"] or new["meta"]["id"]
    write_data(new)
    write_static(new)
    print(f"data.json now holds {path}: {len(new['moments'])} chapters, {len(new['entities'])} characters, {len(new['places'])} locations.")


def main():
    ap = argparse.ArgumentParser(description="Story timeline tools")
    ap.add_argument("--build", action="store_true", help="rewrite timeline.html from data.json")
    ap.add_argument("--reimport", action="store_true", help="start again: keep only the lists, read from the Obsidian story notes")
    ap.add_argument("--adopt", nargs="?", const="", metavar="FILE", help="make a copy exported from the app the folder's data.json")
    a = ap.parse_args()
    os.makedirs(DATA_DIR, exist_ok=True)
    tidy_legacy()
    if a.adopt is not None:
        adopt(a.adopt)
        return 0
    old_id = ""
    if os.path.exists(DATA):
        try:
            old_id = str((json.load(open(DATA, encoding="utf-8")).get("meta") or {}).get("id") or "")
        except (OSError, ValueError):
            pass
    if a.reimport and os.path.exists(DATA):
        print("Kept the current data in", keep_copy("before-reimport"))
    if a.reimport or not os.path.exists(DATA):
        seeded = validate(seed_from_notes())
        seeded["meta"]["id"] = old_id or seeded["meta"]["id"]
        write_data(seeded)
        print("Read the story notes and wrote data.json (lists only).")
    data = load_data()
    if not data["meta"]["id"] or not data["meta"]["rev"]:
        write_data(data)
    write_static(data)
    print(f"Wrote {STATIC}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
