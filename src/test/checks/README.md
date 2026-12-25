# src/test/checks/

Checks for Scriptorium in Java, run against the real server on a **scratch** stories folder and port. Nothing in `user-data/` is touched.

```bash
python3 src/test/checks/api_test.py --changed     # the server's checks for what changed (everything once in a while)
python3 src/test/checks/page_test.py --changed    # the page's checks for what changed, in a headless Chrome (everything once in a while)
python3 src/test/checks/api_test.py               # every server check;   api_test.py basics   one group (see --list)
python3 src/test/checks/page_test.py              # every page check;     page_test.py -k stories   by name;   --keep   keep the scratch folders
```

Needs Python 3.9+ (standard library only), Java 21, and for the page checks Node 22 and Google Chrome (nothing to install). The tests build into their own classes folder, so a server you are running is never disturbed, and they sweep scratch folders older runs left behind.

- `api_test.py`: the server, from outside. Each group starts the server (`Server()`), talks to it as the page does, and checks the answers and the files. The `server` group is the local Python server's own 86-check scenario, unchanged, now passed by the Java server; `edges` adds its edge cases (shortcuts, sizes, the lock…). A group that stops part way is a failure, never a stop of the run.
- `page_test.py`: the page. Each test lays out a scratch folder, starts the Java server on it (the writer named Tester), opens the page in Chrome with `browser-run.js` (the secret link first), runs its scripts from `scripts/` (with `prelude.js` in front) when each page is ready, and checks what they reported and what is on disk; downloads (exports, copies) are kept in the story's folder. A script can be another writer: `await saveAs('Priya', { file: o => { … } })` changes files of the story and saves them; `host({op, …})` is one step of a save by itself.
- **The two runners are small (item 15, 2026-12-25):** `api_test.py` keeps the `GROUPS` line, the runner and the `runner` group; the groups themselves are in files by subject (`basics_checks.py`, `scenario_checks.py`, `edges_checks.py`, `review_checks.py`, `older_checks.py`, and the other `*_checks.py`), and what they share (the `Server`, the build, the files read) is `server_kit.py`. `page_test.py` keeps `TESTS` and the runner; the set-up and verify functions are in `page_story_setups.py` and `page_review_setups.py`, the paths in `page_kit.py`. The layout guard holds every test file to 500 lines.
- `storyfixtures.py` and `fixtures/salt-road.json`: the invented story every test starts from, and its layouts as the page makes them.
- `test-map.json` (server checks) and `page-map.json` (page checks): which checks cover which file, for `--changed` and `--files` (a file a map doesn't know runs everything). `map_check.py` lists the files they don't know and names in them that no longer exist (`--strict`: exit 1 then). The runners' own records (`.last-*.json`, `.page-last-*.json`) are not in git; on GitHub, `SCRIPTORIUM_TEST_RECORD` names a folder where each runner writes what failed (`api-failed.txt`, `page-failed.txt`).
- `--files a b …` on either runner: the checks the map gives those files (GitHub's runs on a pull request; with `api_test.py`, groups named before `--files` run too). Add `--list` to only see the pick.

**A page script that goes from page to page** is in parts, one for each page, with a line `// ==== next page` between them; what stands above `// ==== on every page` goes in front of each part. A part ends by leaving: `goTo(view)`, `goMenu(command)` or `leave(() => …)`. `keep(name, value)` and `kept(name)` hand something on.
