# web/tests/

Checks for the web version (the website in `web/site/` and the local tool `web/scriptorium.py`), run against a **copy** of a small invented story. Your own stories are never touched. The Mac app has its own checks, in `mac-app/tests/`.

```bash
python3 web/src/build.py                    # the checks use the built website and tool
python3 web/tests/run-tests.py --changed    # only the tests of the files changed since the tests last passed (tests/test-map.json); everything once in a while
python3 web/tests/run-tests.py              # everything
python3 web/tests/run-tests.py -k writing   # only tests whose name contains "writing"
python3 web/tests/run-tests.py --keep       # keep the temporary folders to look at them
```

Needs Node 22 and Google Chrome (nothing to install: the page checks talk to Chrome through its own DevTools connection).

- `run-tests.py`: for each page check, lays out a temporary folder, serves `web/site/` on this computer (`src/serve-web.py`) and runs the scripts in it with `browser-run.js`; then the web store against a fake folder (`webstore-test.js`, with `fake-drive.js` for Google Drive), the command-line tool, the local server, and the built website's files (and that nothing here needs `mac-app/`).
- `browser-run.js`: opens the website in a headless Chrome with a fresh profile, puts the test folder in the browser's own private storage (the web store's test mode, which works only on this computer's addresses), runs each script when its page is ready (as the Mac app's test mode does), and reads the folder back for the checks on disk.
- `scripts/*.js`: the checks themselves. Each runs inside the page and returns `{checks: {name: true/false}}`; a script that leaves the page reports first with `note()` (here it writes to the console, which `browser-run.js` reads).
- Checks of the Mac app's own window, menus, file chooser and folders (named "(Mac app)", or talking to the Mac app directly) are left to `mac-app/tests/`; the run says how many.
- `fixtures/salt-road.json`: the invented story every test starts from.

`--changed` compares every file in `src/` and `tests/` with its fingerprint when the tests last passed (`tests/.last-pass.json`) and runs only the tests `tests/test-map.json` lists for the changed ones. A shared file, or one the map does not know, runs everything. Once in a while it runs everything by itself: after 10 runs of only the changed files' tests, or 7 days (`tests/.last-full.json`). When you add a test or a page part, add it to the map.
