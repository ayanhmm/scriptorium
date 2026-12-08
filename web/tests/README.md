# tests/

Checks for the app, run against a **copy** of a small invented story. Nothing in `user-data/` is touched.

```bash
python3 app-src/build.py          # the checks use the built app
python3 tests/run-tests.py        # everything (about a minute)
python3 tests/run-tests.py -k writing   # only tests whose name contains "writing"
python3 tests/run-tests.py --keep       # keep the temporary folders to look at them
python3 tests/run-tests.py --changed    # only the tests of the files changed since the tests last passed (tests/test-map.json)
```

- `run-tests.py`: lays out a temporary folder for each test, starts the app in its hidden test mode (`--data-dir` for one story, `--library` for the stories screen, `--test-script a.js,b.js` for the scripts), reads back what the scripts reported and what ended up on disk.
- `scripts/*.js`: the checks themselves. Each runs inside the page and returns `{checks: {name: true/false}}`; a script that leaves the page (opening a story, going back to the stories) reports first with `note()`.
- `fixtures/salt-road.json`: the invented story every test starts from.
- `make-screenshots.py`: retakes the pictures in `docs/screenshots/` from that story (see the script's header).

When you add a feature, add a script here for it; when you change what a screen looks like, run `make-screenshots.py`.

`--changed` compares every file in `app-src/` and `tests/` with its fingerprint when the tests last passed (`tests/.last-pass.json`, written after any run where everything passed) and runs only the tests `tests/test-map.json` lists for the changed ones. A shared file, or one the map does not know, runs everything. Once in a while it runs everything by itself: after 10 runs of only the changed files' tests, or 7 days (`tests/.last-full.json`). When you add a test or a page part, add it to the map.
