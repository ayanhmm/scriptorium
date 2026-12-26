#!/usr/bin/env python3
"""Black-box tests for Scriptorium in Java: they start the real server on a throwaway stories folder and port, talk to it
the way the pages do, and check its answers and the files it leaves.

    python3 archive/deprecated-python-based/checks/api_test.py                 every group
    python3 archive/deprecated-python-based/checks/api_test.py basics library  only some groups
    python3 archive/deprecated-python-based/checks/api_test.py --changed       only the groups of the files changed since the tests last passed
                                                       (everything once in a while: after 10 such runs, or 7 days)
    python3 archive/deprecated-python-based/checks/api_test.py --list          the groups
    python3 archive/deprecated-python-based/checks/api_test.py --files a b …   the groups test-map.json gives these files (GitHub's runs on a PR;
                                                       groups named before --files run too; --list only says which)

Needs Python 3.9+ (standard library) and Java 21. Never touches user-data/. Builds into its own classes folder.
"""
import atexit
import copy
import glob
import hashlib
import http.client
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

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from windows_checks import windows_group   # noqa: E402
from drafts_checks import drafts_group   # noqa: E402
from flags_checks import flags_group   # noqa: E402
from page_logic_checks import page_logic_group   # noqa: E402
from pages_checks import pages_group   # noqa: E402
from read_checks import read_group   # noqa: E402
from restore_checks import restore_group   # noqa: E402
from restore_repair_checks import restore_repair_group   # noqa: E402
from rules_checks import rules_group   # noqa: E402
from window_checks import window_group   # noqa: E402
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'src', 'test', 'checks'))
from map_checks import map_group   # noqa: E402  (still lives in src/test/checks)
from log_checks import log_group   # noqa: E402
from etag_checks import etag_group   # noqa: E402
from limit_checks import limit_group   # noqa: E402
from access_checks import access_group   # noqa: E402
from backup_checks import backup_group   # noqa: E402
from menus_checks import menus_group   # noqa: E402
from guide_checks import guide_group, guide_reader_group   # noqa: E402
from basics_checks import group_basics, group_settings, group_sources, group_library   # noqa: E402
from scenario_checks import group_server   # noqa: E402
from edges_checks import group_edges, group_cli, group_website, group_addons   # noqa: E402
from review_checks import group_review, group_review2   # noqa: E402
from older_checks import group_mac_web, group_maps, group_dec24   # noqa: E402
from testkit import end, in_trash, inside, map_entry, starter   # noqa: E402
from storyfixtures import AREAS, story, split3, split4, write_json, write_layout4, write_layout3, write_layout2, load_json, detail_file, disk_stamp, save4, pieces, pt   # noqa: E402
from server_kit import HOME, CLASSES, JAVA, TMP_PREFIX, SHELF, Server, shelf, stop, build, page_css, java_sources, ignore_rules, stories_listed, source_files, fingerprints, load, sweep   # noqa: E402,F401

LAST_PASS = f"{HOME}/archive/deprecated-python-based/checks/.last-pass.json"   # (archived 2026-12-26: its own records, not the Java runner's)
LAST_FULL = f"{HOME}/archive/deprecated-python-based/checks/.last-full.json"
FULL_EVERY_RUNS, FULL_EVERY_DAYS = 10, 7   # the owner: mostly only the tests of what changed, everything once in a while


def group_runner():
    """The two test runners themselves (review 2026-12-09 #7-#13): which tests a change selects, what they record, where they build."""
    global LAST_PASS
    ck = {}
    tm = load(f"{HOME}/src/test/checks/test-map.json", {}).get("files", {})
    pm = load(f"{HOME}/src/test/checks/page-map.json", {}).get("files", {})
    ck["#7 a change to a website page selects the website checks (its own map entry wins over the static/ folder's)"] = all("website" in (map_entry(p, tm) or []) for p in ("static/privacy.html", "static/landing.html", "static/404.html", "static/site.js"))
    saved = LAST_PASS
    tmpd = tempfile.mkdtemp(prefix=TMP_PREFIX)
    try:
        now = fingerprints()
        LAST_PASS = f"{tmpd}/last.json"
        json.dump(dict(now, **{"static/privacy.html": "an older version"}), open(LAST_PASS, "w"))
        changed, wanted, full = changed_groups(now)
        ck["#7 and --changed runs them for that change"] = changed == ["static/privacy.html"] and "website" in wanted and not full
    finally:
        LAST_PASS = saved
    import importlib.util
    spec = importlib.util.spec_from_file_location("page_test_for_runner_checks", f"{HOME}/src/test/checks/page_test.py")
    pt_mod = importlib.util.module_from_spec(spec)
    old_argv = sys.argv; sys.argv = ["x"]
    try:
        spec.loader.exec_module(pt_mod)
    finally:
        sys.argv = old_argv
    pnow = pt_mod.source_files()
    pt_mod.LAST_PASS = f"{tmpd}/page-last.json"
    json.dump(dict(pnow, **{"src/test/checks/page-map.json": "older", "static/page/README.md": "older"}), open(pt_mod.LAST_PASS, "w"))
    try:
        sel = pt_mod.changed_selection(pnow)
        ok8 = sel[0] == ["src/test/checks/page-map.json", "static/page/README.md"] and not sel[3]
    except Exception as e:   # (it raised StopIteration before the fix)
        ok8 = False
    ck["#8 editing the page map (an entry with nothing to run) selects nothing and doesn't crash"] = ok8
    json.dump(dict(pnow, **{"src/test/checks/fixtures/salt-road.json": "older", "run.sh": "older"}), open(pt_mod.LAST_PASS, "w"))
    sel = pt_mod.changed_selection(pnow)
    ck["#13 a change to the test story or run.sh re-runs every page check"] = "src/test/checks/fixtures/salt-road.json" in pnow and "run.sh" in pnow and sel[3] is True
    ck["#9 the build folder is not one the clean-up sweeps"] = not os.path.basename(CLASSES).startswith(TMP_PREFIX)
    ck["#10 each runner builds into its own folder"] = CLASSES != pt_mod.CLASSES
    src = open(f"{HOME}/archive/deprecated-python-based/checks/api_test.py", encoding="utf-8").read() + open(f"{HOME}/src/test/checks/page_test.py", encoding="utf-8").read()
    ck["#11 a pass records the files as they were when the run began (fingerprinted before building)"] = "    tested = fingerprints()   # the files as they are tested" in src and "        now = tested\n" in src and "    tested = source_files()   # the files as they are tested" in src and "        now, last = tested, load_json" in src
    shutil.rmtree(tmpd, ignore_errors=True)
    return ck


GROUPS = {"basics": group_basics, "settings": group_settings, "sources": group_sources, "library": group_library, "server": group_server, "edges": group_edges, "cli": group_cli, "website": group_website, "addons": group_addons, "review": group_review, "runner": group_runner, "review2": group_review2, "mac_web": group_mac_web, "maps": group_maps, "dec24": group_dec24, "windows": lambda: windows_group(Server, TMP_PREFIX), "restore": lambda: restore_group(Server, TMP_PREFIX), "restore_repair": lambda: restore_repair_group(Server, TMP_PREFIX), "read_api": lambda: read_group(Server, TMP_PREFIX), "pages": lambda: pages_group(Server, TMP_PREFIX), "flags": lambda: flags_group(Server, TMP_PREFIX), "rules": lambda: rules_group(TMP_PREFIX), "drafts": lambda: drafts_group(Server, TMP_PREFIX), "window": lambda: window_group(Server, TMP_PREFIX), "log": lambda: log_group(Server, TMP_PREFIX), "etag": lambda: etag_group(Server, TMP_PREFIX), "test_map": lambda: map_group(TMP_PREFIX), "page_logic": page_logic_group, "access": lambda: access_group(Server, TMP_PREFIX), "guide": lambda: guide_group(Server, TMP_PREFIX), "guide_reader": lambda: guide_reader_group(TMP_PREFIX), "menus": lambda: menus_group(Server, TMP_PREFIX), "backup": lambda: backup_group(Server, TMP_PREFIX), "limit": lambda: limit_group(Server, TMP_PREFIX)}




def changed_groups(now):
    """Answers (changed files, groups to run, everything?) for the files as they are now (fingerprinted before anything ran). A file the map does not know runs
    everything, so nothing is skipped by accident."""
    last = load(LAST_PASS, None)
    if not isinstance(last, dict):
        return sorted(now), set(GROUPS), True
    changed = sorted(p for p in set(now) | set(last) if now.get(p) != last.get(p))
    groups, full = groups_for(changed)
    return changed, groups, full


def groups_for(changed):
    """(groups to run, everything?) for these changed files, from test-map.json. A file the map does not know runs everything."""
    tm = load(f"{HOME}/src/test/checks/test-map.json", {}).get("files", {})
    groups, full = set(), False
    for p in changed:
        hit = map_entry(p, tm)   # (review 2026-12-09 #7: its own entry first, then the longest folder: "static/" no longer hides "static/privacy.html")
        if hit is None:
            full = True
        elif "@all" in hit:
            full = True
        else:
            groups.update(hit)
    return (set(GROUPS) if full else groups & set(GROUPS)), full


def files_arg():
    """The files after --files (GitHub's runs on a pull request give its changed files), or None without --files."""
    if "--files" not in sys.argv:
        return None
    return [a for a in sys.argv[sys.argv.index("--files") + 1:] if not a.startswith("--")]


def write_record(failed):
    """GitHub's runs keep what failed, so the next push to the same PR reruns it (SCRIPTORIUM_TEST_RECORD: the folder)."""
    d = os.environ.get("SCRIPTORIUM_TEST_RECORD")
    if d:
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, "api-failed.txt"), "w", encoding="utf-8").write("".join(g + "\n" for g in failed))



def main():
    given = files_arg()
    cut = sys.argv.index("--files") if given is not None else len(sys.argv)
    args = [a for a in sys.argv[1:cut] if not a.startswith("--")]
    if given is not None:   # groups named by hand, plus the groups the map gives these files (--list: only say which)
        wanted, everything = groups_for(given)
        wanted |= {a for a in args if a in GROUPS}
        print(f"Files ({len(given)}): " + ", ".join(given[:12]) + (" …" if len(given) > 12 else ""))
        print("Server checks: " + ("everything (a shared file, or one test-map.json does not know)" if everything else (", ".join(g for g in GROUPS if g in wanted) or "none for these files")))
        if "--list" in sys.argv:
            return 0
        if not wanted:
            write_record([])
            return 0
        args = [g for g in GROUPS if g in wanted]
    elif "--list" in sys.argv:
        print("\n".join(GROUPS))
        return 0
    sweep()
    tested = fingerprints()   # the files as they are tested: what a pass records (review 2026-12-09 #11: a file changed during the run is not counted as passed)
    full, changed = not args, []
    if "--changed" in sys.argv:
        changed, wanted, full = changed_groups(tested)
        lf = load(LAST_FULL, {}) or {}
        due = lf.get("runs", 0) >= FULL_EVERY_RUNS or time.time() - lf.get("at", 0) > FULL_EVERY_DAYS * 86400
        if not changed and not due:
            print("Nothing changed since the tests last passed: nothing to run.")
            return 0
        if due and not full:
            full, wanted = True, set(GROUPS)
            print(f"Time for a full run (everything runs once in a while: after {FULL_EVERY_RUNS} changed-only runs, or {FULL_EVERY_DAYS} days).")
        print(f"Changed since the tests last passed ({len(changed)}): " + ", ".join(changed[:12]) + (" …" if len(changed) > 12 else ""))
        print("Running: " + ("everything" if full else ", ".join(sorted(wanted))) + "\n")
        args = [g for g in GROUPS if g in wanted]
    elif full:
        args = list(GROUPS)
    unknown = [a for a in args if a not in GROUPS]
    if unknown:
        sys.exit("No such group: " + ", ".join(unknown) + " (see --list)")
    build()
    total = failed = 0
    failed_groups = []
    for g in args:
        try:
            found = GROUPS[g]()
        except Exception as e:   # a group that stops part way is a failure, never a stop of the run
            found = {f"the group ran to the end ({type(e).__name__}: {str(e)[:160]})": False}
        bad = [k for k, v in found.items() if not v]
        total += len(found); failed += len(bad)
        if bad:
            failed_groups.append(g)
        print(("PASS " if not bad else "FAIL ") + f"{g}  ({len(found)} checks)")
        for b in bad:
            print("     ✗ " + b)
    print(f"\n{total - failed} of {total} checks passed" + ("" if not failed else f", {failed} failed"))
    write_record(failed_groups)
    picked = not full and "--changed" not in sys.argv   # groups named by hand prove too little to count as "passed"
    if not failed and total and not picked:
        now = tested
        last = load(LAST_PASS, None)
        if full or not isinstance(last, dict):
            json.dump(now, open(LAST_PASS, "w"), indent=0, sort_keys=True)
        else:   # --changed: only the files that changed are now known to pass
            for p in changed:
                if p in now:
                    last[p] = now[p]
                else:
                    last.pop(p, None)
            json.dump(last, open(LAST_PASS, "w"), indent=0, sort_keys=True)
        lf = load(LAST_FULL, {}) or {}
        json.dump({"at": time.time(), "runs": 0} if full else {"at": lf.get("at", 0), "runs": lf.get("runs", 0) + 1}, open(LAST_FULL, "w"))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
