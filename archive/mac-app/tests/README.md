# mac-app/tests/

Checks for the Mac app, run against a **copy** of a small invented story. Nothing in `mac-app/user-data/` is touched. The web version has its own checks, in `web/tests/`.

```bash
python3 mac-app/src/build.py                    # the checks use the built app
python3 mac-app/tests/run-tests.py --changed    # only the tests of the files changed since the tests last passed (tests/test-map.json); everything once in a while
python3 mac-app/tests/run-tests.py              # everything
python3 mac-app/tests/run-tests.py -k writing   # only tests whose name contains "writing"
python3 mac-app/tests/run-tests.py --keep       # keep the temporary folders to look at them
```

- `run-tests.py`: lays out a temporary folder for each test, starts the app in its hidden test mode (`--data-dir` for one story, `--library` for the stories screen, `--test-script a.js,b.js` for the scripts), reads back what the scripts reported and what ended up on disk. Its last group reads the sources themselves (and checks that nothing here needs `web/`).
- `scripts/*.js`: the checks themselves. Each runs inside the page and returns `{checks: {name: true/false}}`; a script that leaves the page (opening a story, going back to the stories) reports first with `note()`.
- `prelude.js`: the helpers put in front of every script (`note()` hands results to the Mac app's test mode).
- `storyfiles.py`: the story folder's version log, as the checks need it (making logged saves, finding lost saves).
- `fixtures/salt-road.json`: the invented story every test starts from.
- `make-screenshots.py`, `make-videos.py`: retake the pictures in `docs/screenshots/` and the clips in `docs/videos/` from that story (see each script's header). The website keeps its own copy of both: copy new ones into `web/docs/` by hand.

When you add a feature, add a script here for it; when you change what a screen looks like, run `make-screenshots.py`.

`--changed` compares every file in `src/` and `tests/` with its fingerprint when the tests last passed (`tests/.last-pass.json`, written after any run where everything passed) and runs only the tests `tests/test-map.json` lists for the changed ones. A shared file, or one the map does not know, runs everything. Once in a while it runs everything by itself: after 10 runs of only the changed files' tests, or 7 days (`tests/.last-full.json`). When you add a test or a page part, add it to the map.
