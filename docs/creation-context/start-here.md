# Start here: picking Scriptorium up in a new chat

## First steps
1. Read [README.md](README.md) (this folder's map), then this file.
2. Read the rules below. The owner's general rules for every app are in his preferences folder: `<workspace>/app creation via claude/rules/non-negotiables.md` and `rules/working-with-ayan.md`. Read those two too.
3. Open only the file for the area you will touch (see the README's table).
4. `cd "<workspace>/Scriptorium"`, then `src/test/run.sh --changed` (or without `--changed` for everything, about 8 minutes). **Run no git command** unless the owner asks in that message.
5. For the user's view of any feature, search the user guide in `docs/guide/`, and [changelog.md](changelog.md) (every feature with its date).

## Rules for this project (all from the owner; see [decisions.md](decisions.md) for when and why)
- **Only the Java app is maintained.** `archive/` (the Mac app and the Python website) stays exactly as it is.
- **The layout:** a package or folder per feature, one way through the layers (`web` → a feature's `api` → `service` → `store/dao`), files under 300 lines (never over 500), a README in each code folder. The layout guard checks it.
- **Everything works on Windows too** (owner, 2026-12-24). What differs is asked of `util/Computer`, `util/ComputerUser`, `util/FileNames`, and `Links`, `Busy` and `Trash` in `store/`; other code never looks at the system itself. Write files through `Disk`; ask `Links.isShortcut`, never `Files.isSymbolicLink`; write paths inside a story with `Disk.inside` (/ everywhere). A change to how `run.sh` builds or starts goes into `run.bat` and `src/main/windows/AppBuilder.java` too. See [architecture/windows.md](architecture/windows.md).
- **Add-ons are independent:** everything of an add-on is in `user-additional-features/<id>/`, and the core works without it (`ADDONS.<id>`, `needAddon(id)`).
- **Shortcuts are in one table**, `static/page/js/core/shortcuts.js`: the keys, the menus and the hover texts all read it. The guide's list is `docs/guide/10-shortcuts.md`.
- **Nothing about a particular story in the code**, and nothing personal in any file (the repository is public).
- **Outside addresses and IDs** live in `src/main/resources/configs/addresses.json`, with the owner's values in `user-data/.settings/configs/addresses.json` (an older `settings.txt` is still read), never in code.
- **Never touch the real stories in `user-data/`.** Checks and tries by hand use a scratch folder and a free port: `SCRIPTORIUM_DATA_DIR=<scratch> SCRIPTORIUM_CLASSES=<scratch> ./run.sh --port <free> --no-open`.
- **Never quit, restart or kill the owner's running app.** It shows a change only after they restart it: say so.
- **Saving only when asked** (Save button; autosave only if turned on). **Nothing is lost**: versions, backups, undo, questions before leaving.
- After a change: a check that fails on the code before, the test maps, the guide, [changelog.md](changelog.md) and this folder ([process/handover-upkeep.md](process/handover-upkeep.md)).

## Gotchas that cost time before
(Those that name `web/`, `mac-app/` or the Mac app's test mode are about the frozen versions; the rest hold here too.)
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
