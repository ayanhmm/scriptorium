"""The invented story every test starts from (fixtures/salt-road.json), and the story layouts as the page makes them, for setting up scratch folders.
(Written for Scriptorium's own tests: nothing here comes from outside the Scriptorium folder.)"""
import copy, json, os, re

FIXTURE = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures", "salt-road.json"), encoding="utf-8"))


def detail_file(key):   # the file a detail entry is kept in (the same name the page makes)
    import urllib.parse
    kind, _, i = key.partition(":")
    enc = i if re.fullmatch(r"[A-Za-z0-9_-]{1,20}", i) else re.sub(r"[!'()*~.]", lambda m: "%%%02X" % ord(m.group(0)), urllib.parse.quote(i, safe=""))
    return f"{kind}--{enc}.json"


def split3(d, cache=True):
    """A whole story in layout 3, as the page splits it: the index (each detail entry as a description, no text) and { 'bodies/…json' | 'snaps/…json': text }."""
    d = copy.deepcopy(d)
    det = d.pop("details", {})
    d["meta"] = dict(d["meta"], layout=3)
    meta, files = {}, {}
    for k, e in det.items():
        m = {f: v for f, v in e.items() if f not in ("text", "notes", "scenes")}
        body, sn = {"key": k, "text": e.get("text") or {}, "notes": {}, "scenes": {}}, {"key": k, "scenes": {}}
        has_body, has_sn = bool(body["text"]), False
        m["notes"] = []
        for n in e.get("notes") or []:
            m["notes"].append({f: v for f, v in n.items() if f not in ("text", "comments")})
            body["notes"][n["id"]] = dict({"text": n.get("text", "")}, **({"comments": n["comments"]} if "comments" in n else {}))
            has_body = True
        m["scenes"] = {}
        for tid, lst in (e.get("scenes") or {}).items():
            m["scenes"][tid] = []
            for sc in lst:
                o = {f: v for f, v in sc.items() if f not in ("text", "snaps")}
                if cache:
                    _t = re.sub(r"\[([^\[\]\n]{1,600})\]\(#[^)]*\)", r"\1", sc.get("text", "")); o["words"], o["preview"] = len(_t.split()), re.sub(r"\s*\n\s*", "  ·  ", _t).strip()[:300]   # as the page counts and previews
                m["scenes"][tid].append(o)
                body["scenes"].setdefault(tid, {})[sc["id"]] = sc.get("text", "")
                has_body = True
                if sc.get("snaps"):
                    sn["scenes"].setdefault(tid, {})[sc["id"]] = sc["snaps"]
                    has_sn = True
        meta[k] = m
        if has_body:
            files["bodies/" + detail_file(k)] = json.dumps(body)
        if has_sn:
            files["snaps/" + detail_file(k)] = json.dumps(sn)
    d["details"] = meta
    return d, files


AREAS = [("index/chapters.json", ("moments", "arcs", "subarcs")), ("index/cast.json", ("groups", "entities")), ("index/places.json", ("places",)), ("index/belongings.json", ("weapons",)), ("index/storylines.json", ("plotlines",)), ("index/links.json", ("links", "relations", "relpos"))]


def split4(d):
    """A whole story in layout 4, as the page splits it: { path: object }."""
    d = copy.deepcopy(d)
    index, files = split3(d)
    out = {}
    used = {"details", "keys", "wkeys", "meta", "version"}
    data = {"version": d["version"], "meta": dict({k: v for k, v in d["meta"].items() if k in ("id", "title", "source") and v != ""}, layout=4)}
    for path, fields in AREAS:
        out[path] = {f: d[f] for f in fields if f in d}
        used.update(fields)
    for f, v in d.items():
        if f not in used:
            data[f] = v
    out["data.json"] = data
    for k in d.get("keys") or []:
        out.setdefault(f"chart/{k['m']}.json", {"keys": [], "wkeys": []})["keys"].append(k)
    for k in d.get("wkeys") or []:
        out.setdefault(f"chart/{k['m']}.json", {"keys": [], "wkeys": []})["wkeys"].append(k)
    for k, m in index["details"].items():
        out[f"entries/{detail_file(k)}"] = dict({"key": k}, **m)
    for n, t in files.items():
        out[n] = json.loads(t)
    return out


def disk_stamp(folder, rel):   # "ms:size", the stamp every host gives a file
    try:
        st = os.stat(os.path.join(folder, rel))
    except OSError:
        return None
    return f"{st.st_mtime_ns // 1_000_000}:{st.st_size}"


def write_layout4(path, d, by="Someone", at="2026-11-01T10:00:00"):   # a story kept in pieces (layout 4)
    for rel, o in split4(d).items():
        write_json(f"{path}/{rel}", dict(o, _by=by, _at=at))


def save4(folder, d, fresh=False, migrate=False, only=None, removed=(), backup=None, bases=None, by="Tester"):
    """A save message the way the page sends it (layout 4): the changed files (all, or the paths in `only`), the removed ones, and the stamps they were read with
    (by default, what is on disk now: as if the page had just read them)."""
    files = {rel: json.dumps(dict(o, _by=by, _at="2026-11-22T10:00:00")) for rel, o in split4(d).items() if only is None or rel in only}
    b = bases if bases is not None else {rel: disk_stamp(folder, rel) for rel in list(files) + list(removed)}
    return json.dumps({"files": files, "removed": list(removed), "bases": b, "backup": backup, "fresh": fresh, "migrate": migrate, "writer": by, "card": {"title": d["meta"].get("title", ""), "chapters": len(d.get("moments") or [])}})


def pieces(d, fresh=False, migrate=False, backup=None, only=None, removed=()):
    """A save message the way the page sends it: the index, and the piece files (all, or just the paths in `only`), as JSON text."""
    index, files = split3(d)
    files = {n: t for n, t in files.items() if only is None or n in only}
    return json.dumps({"index": json.dumps(index), "files": files, "removed": list(removed), "backup": backup, "fresh": fresh, "migrate": migrate})


def load_json(path, default=None):   # a JSON file, or default when it is missing or cannot be read
    try:
        return json.load(open(path, encoding="utf-8"))
    except (OSError, ValueError):
        return default


def pt(v):   # a text in bodies/: paragraphs [{id, t}] (or plain text in older files) -> plain text
    return "\n".join(x.get("t", "") for x in v) if isinstance(v, list) else (v if isinstance(v, str) else None)


def story(title=None, mutate=None):
    d = copy.deepcopy(FIXTURE)
    if title:
        d["meta"]["title"] = title
    if mutate:
        mutate(d)
    return d


def write_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False)


# ---- setups: how the temporary folder is laid out before the app starts -----------------------------------------------


def write_layout3(path, d):   # a story kept in pieces (layout 3): data.json is the index, the text in bodies/, snapshots in snaps/
    index, files = split3(d)
    write_json(f"{path}/data.json", index)
    for n, t in files.items():
        write_json(f"{path}/{n}", json.loads(t))


def write_layout2(path, d):   # the layout before this one: data.json is the index, one file per entry in details/
    d = copy.deepcopy(d)
    det = d.pop("details", {})
    d["meta"] = dict(d["meta"], layout=2)
    write_json(f"{path}/data.json", d)
    for k, v in det.items():
        write_json(f"{path}/details/{detail_file(k)}", {"key": k, "entry": v})


