# Start here: picking Scriptorium up in a new chat

## First steps
1. Read [README.md](README.md) (this folder's map), then this file.
2. Read the rules below. The owner's general rules for every app are in his preferences folder: `<workspace>/app creation via claude/rules/non-negotiables.md` and `rules/working-with-ayan.md`. Read those two too.
3. Open only the file for the area you will touch (see the README's table).
4. `cd "<workspace>/Scriptorium"`, then build and check the side you will touch: `/usr/local/bin/python3 mac-app/src/build.py` + `mac-app/tests/run-tests.py --changed`, and/or `web/src/build.py` + `web/tests/run-tests.py --changed`. **Run no git command** unless the owner asks in that message.
5. For the user's view of any feature, search the user guides `mac-app/README.md` and `web/README.md`, and [changelog.md](changelog.md) (every feature with its date; it was `CHANGELOG.md` at the top until 2026-12-24).

## Rules for this project (all from the owner; see [decisions.md](decisions.md) for when and why)
- **Two separate folders since 2026-12-09** (the owner's decision): `mac-app/` (the Mac app) and `web/` (the website and the local tool `scriptorium.py`). **Neither may need anything from the other** (each has its own copy of the page, `storage-rules.json`, home screen, demo story, icon, build and tests; the checks fail on a path from one into the other). **Every change still goes to both** (all three versions): make it in `mac-app/src/…` and again in `web/src/…`, and run both suites. If one can't have it, say why.
- **Edit only `mac-app/src/` and `web/src/`**, then rebuild. Made by the builds and overwritten: `mac-app/Scriptorium.app`, `web/site/`, `web/scriptorium.py`, both `AI-IMPORT-SKILL.md`.
- **Nothing about a particular story in the code.** The app knows nothing of *the novel*; a story's names live in its data.
- **Outside addresses and IDs** (Google client ID, Google's addresses, feedback form, contact) live in `web/settings.txt` (gitignored; template `web/src/web-settings.txt`), never in code.
- **Never touch the real stories in `mac-app/user-data/` while testing** (above all `mac-app/user-data/my-story/`, the owner's own story; moved there from `Scriptorium/user-data/` on 2026-12-09, with this handover folder). Use scratch copies: `--data-dir` / `--library` with a scratch folder, or `TIMELINE_DATA_DIR=<scratch> python3 web/scriptorium.py --serve`.
- **Never quit or kill the owner's running app.** Check the Mac app with the built binary in test mode on scratch data (see [process/build-test-deploy.md](process/build-test-deploy.md)), or a renamed copy (`Scriptorium QA`, bundle id `local.scriptorium.qa`).
- **Saving only when asked** (Save button; autosave only if he turns it on). **Nothing is lost**: versions, backups, undo, questions before leaving.
- After a change: update the user guide in each folder (`mac-app/README.md`, `web/README.md`) and [changelog.md](changelog.md), add tests, rebuild, run the full suite, check by hand, tell him to quit and reopen the Mac app (⌘Q). **Commit only on "Commit locally"; never push.**
- **Keep this folder up to date** in every task: see [process/handover-upkeep.md](process/handover-upkeep.md).

## Gotchas that cost time before
- **The web page checks run in headless Chrome** (`web/tests/browser-run.js`, a fresh profile per test, the story in the browser's own storage); the Mac app's own window, menus and folders are tested only in `mac-app/tests/`. A web check that needs the Mac host (`window.webkit…`) is left out of the web run automatically.
- **Startup order in the page:** a `var` used by `fromPieces`, `snap` or anything that runs at load must be declared on the top state line (in `page/js/00-opening.js`), not further down, or it is `undefined` at startup.
- **One-line code and comments:** long single lines were split up on 2026-11-30 (`src/tools/split-long-lines.js` in each folder), but some remain; a `//` comment put in the middle comments out the rest of the line (it once broke "copy a story"). Add comments only at a line's end.
- **Test mode is offscreen:** animations and some timers don't advance; screenshots may show the start state. The page finishes such things with timers (the stories-screen threads).
- **Timers in tests are slow:** keep waits short; use the `window.__tlTest` hooks (`flush`, `edit`, `save`, `loadAll`, `host`, `autosave`, `idle`, `fileMenu`…) instead of waiting.
- **A test that holds an entry before its text is read** holds a stale object: reading the text in replaces `D.details[key]`. Take it after loading.
- **Browser pane clicks:** the scaled screenshot's coordinates don't always match the page; click by element (`find` → ref) instead.
- **Ports:** the owner sometimes runs `serve-web.py` on 8792 himself; use other ports for checks and stop your own servers afterwards (`pkill -f "port <n>"`, never by app name).
- **The Bash safety checker** refuses some command texts (recursive-delete phrases, JS names with two dollar signs) with a misleading message; reword, and use literal paths when deleting.
- **Flaky checks under load:** if a full run fails once, re-run; look for a real cause before dismissing it (one flaky failure hid a real bug).
- **Test store in the browser:** `?store=test` uses the browser's own storage (per origin and session); the flag must be in the address, before `?story=…`.
- **The running Mac app is the old build** until the owner quits and reopens it; a "bug" he reports right after a change may be that (check the process start time against the build time).
