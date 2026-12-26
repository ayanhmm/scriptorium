"""Traces what each check runs, for the test maps (item 16, 2026-12-25, after Pixel Studios' MapTracer). Used by make_map.py.

- A server group (src/test/java/scriptorium/ServerTests.java): every Java class its servers loaded. run.sh (and run.bat) add the JVM's class-load log when
  SCRIPTORIUM_CLASS_LOG names a file (`%p` in it becomes the process id); each loaded scriptorium class is turned back into its
  source file (src/main/java/... or an add-on's server/*.java). Runs anywhere Java runs.
- A page check (page_test.py): every page or add-on file that had a function run in Chrome (precise coverage over browser-run.js's
  DevTools connection, written where SCRIPTORIUM_PAGE_TRACE says). The page's parts are put into one page, so a covered function
  is found by where each part's text sits in the page's script. Needs Google Chrome.
Standard library only.
"""
import glob
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

CHECKS = os.path.dirname(os.path.abspath(__file__))


def home():
    """The Scriptorium folder (SCRIPTORIUM_MAP_HOME: another one, for the checks of this file)."""
    return os.environ.get("SCRIPTORIUM_MAP_HOME") or os.path.dirname(os.path.dirname(os.path.dirname(CHECKS)))


def rel(path, top):
    return os.path.relpath(path, top).replace(os.sep, "/")


def read(path):
    with open(path, encoding="utf-8", errors="replace") as f:
        return f.read()


def java_sources(top):
    """{fully qualified class: source file} for the app's Java and each add-on's server part."""
    out = {}
    files = glob.glob(f"{top}/src/main/java/**/*.java", recursive=True) + glob.glob(f"{top}/user-additional-features/*/server/**/*.java", recursive=True)
    for p in files:
        m = re.search(r"^\s*package\s+([\w.]+)\s*;", read(p), re.M)
        name = os.path.splitext(os.path.basename(p))[0]
        out[(m.group(1) + "." if m else "") + name] = rel(p, top)
    return out


def page_sources(top):
    """The page side's script files: static/**/*.js and each add-on's page part."""
    files = glob.glob(f"{top}/static/**/*.js", recursive=True) + glob.glob(f"{top}/user-additional-features/*/page/**/*.js", recursive=True)
    return sorted(rel(p, top) for p in files)


def shape(path):
    """What decides which other code a file brings in: for Java the classes it names, for a script the functions it calls. A change
    that keeps this (an edit inside a method, a fixed string) can't change what a check runs, so the check needs no new trace."""
    try:
        text = read(path)
    except OSError:
        return "gone"
    text = re.sub(r"//[^\n]*|/\*[\s\S]*?\*/", " ", text)
    names = re.findall(r"\b[A-Z][A-Za-z0-9_]*\b", text) if path.endswith(".java") else re.findall(r"([A-Za-z_$][\w$]*)\s*\(", text)
    return hashlib.sha256("\n".join(sorted(set(names))).encode()).hexdigest()[:16]


def code_hash(paths):   # by name, not by where the folder is: a map made in a copy, or on GitHub, is good everywhere
    h = hashlib.sha256()
    for p in paths:
        h.update(os.path.basename(p).encode() + b"\0")
        h.update(open(p, "rb").read() if os.path.isfile(p) else b"gone")
    return h.hexdigest()[:16]


def classes_in_log(text, sources):
    """The source files of the scriptorium classes a class-load log names (inner classes A$B count as A)."""
    out = set()
    for m in re.finditer(r"\[class,load\]\s+([\w.$]+)", text):
        top = m.group(1).split("$")[0]
        if top in sources:
            out.add(sources[top])
    return out


def trace_server(groups):
    """{group: set of Java source files its servers loaded}. The groups run in one go (src/test/run.sh server --trace DIR …), each
    group's servers writing their class-load log to DIR/<group>/; None when one fails."""
    top = home()
    sources = java_sources(top)
    out = {}
    logs = tempfile.mkdtemp(prefix="scriptorium-map-")
    try:
        print(f"tracing server group(s): {' '.join(groups)}", flush=True)
        shell = ["bash"] if os.name == "nt" else []
        r = subprocess.run(shell + [f"{top}/src/test/run.sh", "server", "--trace", logs, *groups], capture_output=True, text=True, encoding="utf-8", errors="replace")
        if r.returncode != 0:
            print(r.stdout[-3000:] + r.stderr[-1500:])
            print("a group failed: fix it, then trace again (the saved trace is untouched)")
            return None
        for g in groups:
            found = set()
            for p in glob.glob(os.path.join(logs, g, "*.log")):
                found |= classes_in_log(read(p), sources)
            out[g] = found
    finally:
        shutil.rmtree(logs, ignore_errors=True)
    return out


def parts_in(source, files, top):
    """[(start, end, file)] in UTF-16 units (as Chrome counts) for each known script file whose text stands in this page script."""
    spans = []
    for f in files:
        text = read(f"{top}/{f}").strip()
        i = source.find(text) if len(text) > 20 else -1
        if i >= 0:
            a = len(source[:i].encode("utf-16-le")) // 2
            spans.append((a, a + len(text.encode("utf-16-le")) // 2, f))
    return spans


def files_of_coverage(record, top, files=None):
    """The page or add-on files with a function run in one browser-run.js trace: {"scripts": [...], "covered": [{url, source, starts}]}.
    The script's own top level (it always runs when the page loads) doesn't count."""
    files = files if files is not None else page_sources(top)
    out = set()
    for c in record.get("covered", []):
        path = re.sub(r"^\w+://[^/]+", "", c.get("url", "")).split("?")[0].lstrip("/")
        for cand in (f"static/{path}", path):   # a script the page loads by its own address
            if cand in files:
                out.add(cand)
        spans = parts_in(c.get("source", ""), files, top)
        for s in c.get("starts", []):
            inside = [x for x in spans if x[0] <= s < x[1]]
            if inside:
                out.add(min(inside, key=lambda x: x[1] - x[0])[2])
    return out


def trace_pages(scripts, py=sys.executable):
    """{script: set of page files} for these page scripts (None for all), by page_test.py in Chrome; None when a check fails."""
    top = home()
    traces = tempfile.mkdtemp(prefix="scriptorium-map-page-")
    try:
        env = dict(os.environ, SCRIPTORIUM_PAGE_TRACE=traces)
        pick = [] if scripts is None else ["--files"] + [f"src/test/checks/scripts/{s}" for s in scripts]
        print("tracing page checks" + ("" if scripts is None else f": {len(scripts)} scripts"), flush=True)
        r = subprocess.run([py, f"{top}/src/test/checks/page_test.py"] + pick, env=env, capture_output=True, text=True)
        if r.returncode != 0:
            print(r.stdout[-3000:] + r.stderr[-1500:])
            print("a page check failed: fix it, then trace again (the saved trace is untouched)")
            return None
        files, out = page_sources(top), {}
        for p in glob.glob(os.path.join(traces, "*.json")):
            rec = json.load(open(p, encoding="utf-8"))
            found = files_of_coverage(rec, top, files)
            for s in rec.get("scripts", []):
                out.setdefault(s, set()).update(found)
        return out
    finally:
        shutil.rmtree(traces, ignore_errors=True)


def have_chrome():
    """Can the page checks run here (page_test.py's Chrome, and Node)?"""
    c = os.environ.get("SCRIPTORIUM_CHROME") or "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    return (os.path.isfile(c) or bool(shutil.which(c))) and bool(shutil.which("node"))
