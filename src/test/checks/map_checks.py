"""The server group test_map (item 16, 2026-12-25), the one server group kept in Python because the map tools are Python: the
Java runner (src/test/java/scriptorium/ServerTests.java) runs this script and reads back the JSON line it prints at its end: the traced test maps (make_map.py, map_trace.py).

On a scratch Scriptorium folder of a few files: --make-map --check says 2 while a map lacks what the trace found and 0 after
--make-map --partial; hand-written values and @all / @app entries survive a rebuild; a rebuild takes back only its own additions;
a changed file that brings in other code makes its group stale. Then the real thing: one server group traced through run.sh's
class-load log, and the page side's mapping of Chrome's coverage to files (Chrome itself runs only on GitHub).
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

CHECKS = os.path.dirname(os.path.abspath(__file__))
HOME = os.path.dirname(os.path.dirname(os.path.dirname(CHECKS)))
sys.path.insert(0, CHECKS)
import make_map   # noqa: E402
import map_trace   # noqa: E402
from testkit import map_entry   # noqa: E402

FILES = {
    "src/test/java/scriptorium/ServerTests.java": 'groups.put("alpha", scriptorium.alpha.AlphaTest::run);\ngroups.put("beta", scriptorium.alpha.AlphaTest::beta);\n',
    "src/test/java/scriptorium/alpha/AlphaTest.java": "package scriptorium.alpha;\nclass AlphaTest {}\n",
    "src/test/java/testsupport/Kit.java": "package testsupport;\nclass Kit {}\n",
    "src/test/checks/page_test.py": 'TESTS = [("one", "story", None, ["one.js"], None)]\n',
    "src/test/checks/scripts/one.js": "return 'ok';\n",
    "src/test/checks/prelude.js": "// helpers\n",
    "src/main/java/scriptorium/Foo.java": "package scriptorium;\nclass Foo { Bar bar; }\n",
    "src/main/java/scriptorium/Hand.java": "package scriptorium;\nclass Hand {}\n",
    "src/main/java/scriptorium/util/Bar.java": "package scriptorium.util;\npublic class Bar {}\n",
    "static/page/js/a.js": "function shown() { return 1; }\n",
    "static/page/js/b.js": "function other() { return 2; }\n",
}


def write(top, rel, text):
    os.makedirs(os.path.dirname(f"{top}/{rel}"), exist_ok=True)
    with open(f"{top}/{rel}", "w", encoding="utf-8") as f:
        f.write(text)


def jload(top, rel):
    return json.load(open(f"{top}/{rel}", encoding="utf-8"))


def scratch(prefix):
    top = tempfile.mkdtemp(prefix=prefix + "map-")
    for rel, text in FILES.items():
        write(top, rel, text)
    write(top, "src/test/checks/test-map.json", json.dumps({"files": {
        "src/main/java/scriptorium/util/": ["@all"], "src/main/java/scriptorium/": ["gamma"], "src/main/java/scriptorium/Hand.java": ["beta"]}}))
    write(top, "src/test/checks/page-map.json", json.dumps({"groups": {"g": ["one.js"]}, "files": {"static/page/js/a.js": ["@app"], "static/page/js/b.js": ["g"]}}))
    old = os.environ.get("SCRIPTORIUM_MAP_HOME")
    os.environ["SCRIPTORIUM_MAP_HOME"] = top
    try:
        now = make_map.codes(top, f"{top}/src/test/checks")
        sh = lambda *fs: {f: map_trace.shape(f"{top}/{f}") for f in fs}
        record = {"server": {"alpha": {"code": now["server"]["alpha"], "files": sh("src/main/java/scriptorium/Foo.java", "src/main/java/scriptorium/Hand.java", "src/main/java/scriptorium/util/Bar.java")},
                             "beta": {"code": now["server"]["beta"], "files": {}}},
                  "page": {"one.js": {"code": now["page"]["one.js"], "files": sh("static/page/js/a.js", "static/page/js/b.js")}}, "added": {}}
    finally:
        os.environ.pop("SCRIPTORIUM_MAP_HOME") if old is None else os.environ.__setitem__("SCRIPTORIUM_MAP_HOME", old)
    write(top, "src/test/checks/map-trace.json", json.dumps(record))
    return top


def run(top, *args):
    r = subprocess.run([sys.executable, f"{CHECKS}/make_map.py", *args], capture_output=True, text=True, env=dict(os.environ, SCRIPTORIUM_MAP_HOME=top))
    return r.returncode, r.stdout + r.stderr


def map_group(prefix):
    ck = {}
    top = scratch(prefix)
    try:
        code, out = run(top, "--check")
        ck["--check: 2 while the map lacks a traced file (Foo.java and Hand.java lack alpha)"] = code == 2 and "Foo.java lacks alpha" in out and "Hand.java lacks alpha" in out
        ck["--check: an entry with @all (util/) or @app (a.js) already runs what traced it"] = "Bar.java" not in out and "a.js" not in out
        ck["--check: b.js is covered by the page group g, which runs one.js"] = "b.js" not in out
        before = (open(f"{top}/src/test/checks/test-map.json").read(), open(f"{top}/src/test/checks/page-map.json").read())
        ck["--check writes nothing"] = before == (open(f"{top}/src/test/checks/test-map.json").read(), open(f"{top}/src/test/checks/page-map.json").read())
        code, out = run(top, "--partial")
        tm = jload(top, "src/test/checks/test-map.json")["files"]
        ck["--partial: nothing stale, so nothing traced, and the maps written"] = code == 0 and "traced 0 server group(s)" in out
        ck["--partial: a new entry starts from its folder entry (gamma) and adds the traced group"] = tm.get("src/main/java/scriptorium/Foo.java") == ["gamma", "alpha"]
        ck["--partial: a hand-written entry keeps its value (beta) and gains the traced one"] = tm.get("src/main/java/scriptorium/Hand.java") == ["beta", "alpha"]
        ck["--partial: the @all folder entry is kept, and no narrower entry is made under it"] = tm.get("src/main/java/scriptorium/util/") == ["@all"] and "src/main/java/scriptorium/util/Bar.java" not in tm
        ck["--partial: the page map's @app entry is kept as it was"] = jload(top, "src/test/checks/page-map.json")["files"] == {"static/page/js/a.js": ["@app"], "static/page/js/b.js": ["g"]}
        code, out = run(top, "--check")
        ck["--check: 0 after --make-map --partial"] = code == 0 and "up to date" in out
        rec = jload(top, "src/test/checks/map-trace.json")
        ck["the record keeps what the trace added, to take it back later"] = rec["added"]["test-map.json"].get("src/main/java/scriptorium/Hand.java") == {"values": ["alpha"], "new": False}
        rec["server"]["alpha"]["files"] = {}   # the next trace finds alpha no longer loads them
        write(top, "src/test/checks/map-trace.json", json.dumps(rec))
        code, out = run(top, "--partial")
        tm = jload(top, "src/test/checks/test-map.json")["files"]
        ck["a rebuild takes back only its own additions: Hand.java is [beta] again, the made Foo.java entry goes"] = code == 0 and tm.get("src/main/java/scriptorium/Hand.java") == ["beta"] and "src/main/java/scriptorium/Foo.java" not in tm
        ck["unknown files still run everything: no entry for a file the maps don't know"] = map_entry("src/main/java/elsewhere/New.java", tm) is None
        api = open(f"{HOME}/src/test/java/testsupport/ServerRunner.java", encoding="utf-8").read()
        ck["unknown files still run everything: the runner's rule is unchanged"] = "if (hit == null) {\n                full = true;" in api
        rec["server"]["alpha"]["files"] = {"src/main/java/scriptorium/Foo.java": map_trace.shape(f"{top}/src/main/java/scriptorium/Foo.java")}
        write(top, "src/test/checks/map-trace.json", json.dumps(rec))
        write(top, "src/main/java/scriptorium/Foo.java", "package scriptorium;\nclass Foo { Bar bar; int x = 2; }\n")
        code, out = run(top, "--check")
        ck["an edit that brings in no other code keeps the group's trace"] = "alpha needs a trace" not in out
        write(top, "src/main/java/scriptorium/Foo.java", "package scriptorium;\nclass Foo { Bar bar; Baz baz; }\n")
        code, out = run(top, "--check")
        ck["a file that now names another class makes the groups that ran it stale (exit 2)"] = code == 2 and "server group alpha needs a trace" in out
        write(top, "src/test/checks/scripts/one.js", "return 'changed';\n")
        code, out = run(top, "--check")
        ck["a changed page script needs a new trace, and --check says that needs Chrome"] = code == 2 and "page check one.js needs a trace (needs Chrome)" in out
        with tempfile.TemporaryDirectory(prefix=prefix + "map-else-") as other:
            moved = shutil.copytree(top, f"{other}/moved")
            ck["the same code in another folder has the same fingerprints (a map made in a copy, or on GitHub, is good here too)"] = \
                make_map.codes(top, f"{top}/src/test/checks") == make_map.codes(moved, f"{moved}/src/test/checks")
    finally:
        shutil.rmtree(top, ignore_errors=True)

    found = map_trace.trace_server(["basics"]) or {}
    ck["the real trace: a server group, through run.sh's class-load log, names the Java it loaded"] = {
        "src/main/java/scriptorium/Main.java", "src/main/java/scriptorium/App.java"} <= found.get("basics", set())
    ck["the class log is in run.sh and run.bat"] = all("SCRIPTORIUM_CLASS_LOG" in open(f"{HOME}/{f}", encoding="utf-8").read() and "-Xlog:class+load" in open(f"{HOME}/{f}", encoding="utf-8").read() for f in ("run.sh", "run.bat"))
    page = "function a(){}\n" + FILES["static/page/js/a.js"].strip() + "\n" + FILES["static/page/js/b.js"].strip() + "\n"
    with tempfile.TemporaryDirectory(prefix=prefix + "map-page-") as top:
        for rel in ("static/page/js/a.js", "static/page/js/b.js"):
            write(top, rel, FILES[rel] * 2)
        src = "<x>" + "\U0001F600" + (FILES["static/page/js/a.js"] * 2).strip() + ";" + (FILES["static/page/js/b.js"] * 2).strip()
        start = len(src[:src.index("function other")].encode("utf-16-le")) // 2
        rec = {"scripts": ["one.js"], "covered": [{"url": "http://127.0.0.1:1/story/s", "source": src, "starts": [start]}, {"url": "http://127.0.0.1:1/site.js", "source": page, "starts": []}]}
        write(top, "static/site.js", "// site\n")
        got = map_trace.files_of_coverage(rec, top)
        ck["page coverage: a function that ran is found in the part whose text holds it (UTF-16 offsets, as Chrome counts)"] = "static/page/js/b.js" in got and "static/page/js/a.js" not in got
        ck["page coverage: a script loaded by its own address is its file"] = "static/site.js" in got
    js = open(f"{CHECKS}/browser-run.js", encoding="utf-8").read()
    ck["browser-run.js takes Chrome's precise coverage when make_map asks (job.trace)"] = "Profiler.startPreciseCoverage" in js and "job.trace" in js
    return ck


if __name__ == "__main__":
    print(json.dumps(map_group("scriptorium-java-test-"), ensure_ascii=False))
