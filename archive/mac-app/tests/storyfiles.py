"""The story folder's version log (layout 4), as the checks need it: make saves the way a save logs them, and find lost saves the way the page does.
The Mac app's checks use this instead of another engine, so mac-app/ needs nothing from web/. The rules come from mac-app/src/storage-rules.json."""
import hashlib, json, os, re, time

_RULES = json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "src", "storage-rules.json"), encoding="utf-8"))
LOGGED = re.compile(_RULES["loggedVersion"])
FP_OK = re.compile(_RULES["fingerprint"])
TOMB = _RULES["removedMark"].encode()


def fingerprint(data):   # the first 16 hex digits of the SHA-256 of the exact bytes
    return hashlib.sha256(data.encode("utf-8") if isinstance(data, str) else data).hexdigest()[:16]


def read_bytes(path):
    try:
        with open(path, "rb") as f:
            return f.read()
    except OSError:
        return None


def parents_of(data):   # what a file says it was built on: _parent and _merged
    try:
        o = json.loads(data)
    except (ValueError, UnicodeDecodeError, TypeError):
        return []
    if not isinstance(o, dict):
        return []
    out = [o["_parent"]] if isinstance(o.get("_parent"), str) and FP_OK.match(o["_parent"]) else []
    out += [x for x in (o.get("_merged") if isinstance(o.get("_merged"), list) else []) if isinstance(x, str) and FP_OK.match(x) and x not in out]
    return out[:5]


def version_dir(folder, rel):
    return os.path.join(folder, "versions", rel[:-5])


def logged(folder, rel):   # [(name, fingerprint, [parents])]
    vdir = version_dir(folder, rel)
    out = []
    for n in (os.listdir(vdir) if os.path.isdir(vdir) else []):
        m = LOGGED.match(n)
        if m:
            out.append((n, m.group(2), [] if m.group(3) == "0" else m.group(3).split("+")))
    return out


def log_version(folder, rel, data, parents, at=None):
    vdir = version_dir(folder, rel)
    os.makedirs(vdir, exist_ok=True)
    name = f"{time.strftime('%Y%m%d-%H%M%S', time.gmtime(at))}-{fingerprint(data)}-{'+'.join(parents[:5]) or '0'}.json"
    with open(os.path.join(vdir, name), "wb") as f:
        f.write(data)


def save(folder, rel, change):
    """One save of a file, as a save does it: the version on disk is logged if it never was, the changed one is written with _parent set and logged as built on it."""
    path = os.path.join(folder, rel)
    cur = read_bytes(path)
    fp = fingerprint(cur)
    if not any(e[1] == fp for e in logged(folder, rel)):
        log_version(folder, rel, cur, parents_of(cur), at=time.time() - 2)
    o = json.loads(cur)
    change(o)
    o["_parent"] = fp
    new = json.dumps(o).encode()
    with open(path, "wb") as f:
        f.write(new)
    log_version(folder, rel, new, [fp])


def lost_saves(folder, rel):
    """Saves of this file that no later save was built on and that the version in use does not come from (as the page finds them on opening)."""
    entries, data = logged(folder, rel), read_bytes(os.path.join(folder, rel))
    if not entries or data is None:
        return []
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
    return [sorted(es)[-1][0] for fp, es in by_fp.items() if fp not in seen and fp not in has_child and fp != fingerprint(TOMB)]


def write_card(folder, name, title, chapters):   # card.json, as the stories screen keeps it
    with open(os.path.join(folder, "card.json"), "w", encoding="utf-8") as f:
        json.dump({"v": 1, "folder": name, "title": title, "chapters": chapters}, f, ensure_ascii=False)
        f.write("\n")
