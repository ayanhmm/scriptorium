#!/usr/bin/env python3
"""Rebuilds the traced part of the test maps (item 16, 2026-12-25, after Pixel Studios' MakeMap).

    src/test/run.sh --make-map              trace every server group and page check, then rewrite the maps
    src/test/run.sh --make-map --partial    trace only what is stale (its check code, or what a traced file brings in, changed)
    src/test/run.sh --make-map --check      exit 0 when the maps are up to date, 2 when they are not; runs nothing, writes nothing

A server group is traced to the Java classes its servers loaded; a page check to the page and add-on files that had a function run
in Chrome (map_trace.py). The trace is kept in map-trace.json, with what it added to test-map.json and page-map.json, so a rebuild
takes back only its own additions: hand-written values stay, an entry with @all (or @app in the page map) is never narrowed, a new
entry starts from the folder entry it was under, and a file the maps don't know still runs everything. The page checks need Google
Chrome: without it their part keeps its last trace (and --check still says when it is stale). Standard library only.
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import map_trace   # noqa: E402
from testkit import map_entry   # noqa: E402

COVERS_ALL = {"test-map.json": {"@all"}, "page-map.json": {"@all", "@app"}}


def paths():
    top = map_trace.home()
    c = f"{top}/src/test/checks"
    return top, c, {"test-map.json": f"{c}/test-map.json", "page-map.json": f"{c}/page-map.json", "record": f"{c}/map-trace.json"}


def load(p, default):
    try:
        return json.load(open(p, encoding="utf-8"))
    except (OSError, ValueError):
        return default


def save(p, data):
    with open(p, "w", encoding="utf-8", newline="\n") as f:
        f.write(json.dumps(data, indent=2, ensure_ascii=False) + "\n")


RUNNER = "src/test/java/scriptorium/ServerTests.java"   # the server's groups, one "groups.put(name, Class::method)" a line
GROUP_LINE = re.compile(r'groups\.put\("([a-z0-9_]+)",\s*(?:([\w.]+)::\w+|Script\.of\("([\w.-]+)"\))\)')


def server_groups(checks):
    """{group: the files that hold its code}, from ServerTests.java's group lines (read as text, nothing is run): a Java group's
    whole package folder (a group may be split into several classes there), or a group's own script in src/test/checks."""
    top = os.path.dirname(os.path.dirname(os.path.dirname(checks)))
    out = {}
    for g, cls, script in GROUP_LINE.findall(read(f"{top}/{RUNNER}") if os.path.isfile(f"{top}/{RUNNER}") else ""):
        if script:
            out[g] = [f"{checks}/{script}"]
        else:
            folder = f"{top}/src/test/java/" + "/".join(cls.split(".")[:-1])
            out[g] = sorted(f"{folder}/{f}" for f in os.listdir(folder) if f.endswith(".java")) if os.path.isdir(folder) else [f"{folder}/gone"]
    return out


def page_scripts(checks):
    """The page scripts page_test.py's TESTS run."""
    return sorted(set(re.findall(r'"([\w-]+\.js)"', read(f"{checks}/page_test.py"))) & set(os.listdir(f"{checks}/scripts")))


def read(p):
    return map_trace.read(p)


def codes(top, checks):
    """{"server": {group: hash of its check code}, "page": {script: hash of it and prelude.js}}."""
    kit = f"{top}/src/test/java/testsupport"
    shared = sorted(f"{kit}/{f}" for f in os.listdir(kit) if f.endswith(".java")) if os.path.isdir(kit) else []
    return {"server": {g: map_trace.code_hash(fs + shared) for g, fs in server_groups(checks).items()},
            "page": {s: map_trace.code_hash([f"{checks}/scripts/{s}", f"{checks}/prelude.js"]) for s in page_scripts(checks)}}


def stale(record, now, top):
    """{"server": [...], "page": [...]}: never traced, its check code changed, or a file it ran now brings in other code."""
    out = {}
    for kind in ("server", "page"):
        had = record.get(kind, {})
        out[kind] = sorted(n for n, h in now[kind].items() if n not in had or had[n].get("code") != h
                           or any(map_trace.shape(f"{top}/{f}") != s for f, s in had[n].get("files", {}).items()))
    return out


def traced_values(record, kind):
    """{file: set of groups (or scripts)} as the saved trace has them."""
    out = {}
    for name, rec in record.get(kind, {}).items():
        for f in rec.get("files", {}):
            out.setdefault(f, set()).add(name)
    return out


def expand(values, groups):
    out = set(values)
    for v in values:
        out |= set(groups.get(v, []))
    return out


def missing(mapdoc, traced, which):
    """Traced files whose map entry doesn't run what traced them (an entry with @all runs it)."""
    files, groups, out = mapdoc.get("files", {}), mapdoc.get("groups", {}), []
    for f, names in sorted(traced.items()):
        hit = map_entry(f, files)
        if hit is not None and (COVERS_ALL[which] & set(hit)):
            continue
        lack = sorted(names - expand(hit or [], groups))
        if lack:
            out.append(f"{which}: {f} lacks {', '.join(lack)}")
    return out


def merge(mapdoc, traced, added, which):
    """Takes back what the last trace added (added: {file: {"values": [...], "new": bool}}), then adds this trace's. Answers the new
    added. Hand-written values and entries with @all (or @app) are kept as they are."""
    files, groups = mapdoc["files"], mapdoc.get("groups", {})
    for f, a in added.items():
        if f not in files:
            continue
        files[f] = [v for v in files[f] if v not in a.get("values", [])]
        if a.get("new"):
            under = map_entry(f, {k: v for k, v in files.items() if k != f})
            if files[f] == list(under or []):
                del files[f]
    now = {}
    for f in sorted(traced):
        hit = map_entry(f, files)
        if hit is not None and (COVERS_ALL[which] & set(hit)):
            continue
        add = sorted(traced[f] - expand(hit or [], groups))
        if not add:
            continue
        if f in files:
            files[f] = files[f] + add
            now[f] = {"values": add, "new": False}
        else:
            files[f] = list(hit or []) + add
            now[f] = {"values": add, "new": True}
    return now


def reasons(top, checks, p):
    record = load(p["record"], {})
    now = codes(top, checks)
    st = stale(record, now, top)
    why = [f"server group {g} needs a trace" for g in st["server"]] + [f"page check {s} needs a trace (needs Chrome)" for s in st["page"]]
    for kind in ("server", "page"):
        why += [f"{kind}: {n} is traced but no longer exists" for n in record.get(kind, {}) if n not in now[kind]]
    for kind, which in (("server", "test-map.json"), ("page", "page-map.json")):
        mapdoc = load(p[which], {"files": {}})
        added = record.get("added", {}).get(which, {})
        why += [f"{which}: {f} is gone but the trace still adds to it" for f in added if not os.path.exists(f"{top}/{f}")]
        why += missing(mapdoc, {f: v for f, v in traced_values(record, kind).items() if os.path.exists(f"{top}/{f}")}, which)
    return why, st, now, record


def main(args):
    top, checks, p = paths()
    why, st, now, record = reasons(top, checks, p)
    if "--check" in args:
        print("the test maps are up to date" if not why else "the test maps need a rebuild:\n" + "\n".join("  - " + x for x in why))
        return 0 if not why else 2
    full = "--partial" not in args
    groups = sorted(now["server"]) if full else st["server"]
    scripts = sorted(now["page"]) if full else st["page"]
    traced = {"server": map_trace.trace_server(groups) if groups else {}, "page": {}}
    if traced["server"] is None:
        return 1
    if scripts and not map_trace.have_chrome():
        print(f"no Chrome here: {len(scripts)} page check(s) keep their last trace (GitHub's map job traces them)")
    elif scripts:
        traced["page"] = map_trace.trace_pages(None if full else scripts)
        if traced["page"] is None:
            return 1
    new = {"_about": "The test maps' trace (src/test/run.sh --make-map, src/test/checks/make_map.py): what each server group and page check ran, "
                     "each file with the shape it had when traced, and what the trace added to the maps (taken back at the next rebuild). Do not edit by hand.",
           "server": {}, "page": {}, "added": record.get("added", {})}
    for kind in ("server", "page"):
        for n, h in now[kind].items():
            if n in traced[kind]:
                new[kind][n] = {"code": h, "files": {f: map_trace.shape(f"{top}/{f}") for f in sorted(traced[kind][n])}}
            elif n in record.get(kind, {}):
                new[kind][n] = record[kind][n]
    for kind, which in (("server", "test-map.json"), ("page", "page-map.json")):
        mapdoc = load(p[which], {"files": {}})
        tv = {f: v for f, v in traced_values(new, kind).items() if os.path.exists(f"{top}/{f}")}
        new["added"][which] = merge(mapdoc, tv, new["added"].get(which, {}), which)
        save(p[which], mapdoc)
    save(p["record"], new)
    left = reasons(top, checks, p)[0]
    print(f"traced {len(traced['server'])} server group(s) and {len(traced['page'])} page check(s); maps written"
          + ("" if not left else "; still to do:\n" + "\n".join("  - " + x for x in left)))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
