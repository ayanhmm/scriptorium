# The tests, one by one

> **The Java app's checks (since 2026-12-16):** `src/test/run.sh`; page scripts in `src/test/checks/scripts/`, listed in `page_test.py`; server groups in `api_test.py`; what covers which file in `page-map.json` and `test-map.json`. Java 45 of 45, server 281 of 281, page 672 of 672 (2026-12-24). With Restore a Previous Version (2026-12-24, on Linux in a cloud session): Java 45 of 45, server 329 of 329 (new groups `restore` and `restore_repair`); the page checks, `restore_web1–3` among them, run in GitHub's checks. `.github/workflows/windows.yml` runs the Java groups and most server groups on a real Windows ([windows.md](../architecture/windows.md)). The two suites below are the frozen versions'; how a page test works is the same.

Two suites, one per folder (rewritten for the two folders by review 2026-12-09 mac/web #43):
- **Mac app:** `python3 mac-app/tests/run-tests.py`: the page tests in the built Mac app (as below) plus source checks. Helper `mac-app/tests/storyfiles.py` writes the version log as the app does. Problem messages on the stories screen are written to a file the runner names (`SCRIPTORIUM_PROBLEMS`); a test that expects one reads and removes it, and any left over fails the test.
- **Website and local tool:** `python3 web/tests/run-tests.py`: the same page tests in headless Chrome against the built website (`src/test/checks/browser-run.js`, the test story in the browser's own storage), `node src/test/checks/webstore-test.js` (the folder and Drive store, run by the suite), the local tool and its server over HTTP (saves made the way the page makes them, file by file at `/api/call`), and the website's files. Tests of the Mac app's own window, menus, folders and Restore are skipped by name (`(Mac app)` or `WEB_SKIP`), and `--changed` says when it skips one it chose.
- One test: `-k "<words from its name>"`; `--keep` keeps its scratch folder for a look. Counts change as tests are added: the handover's README has the latest.

## How a page test works
Each entry of `TESTS` in `src/test/checks/run-tests.py` is `(name, kind, setup, [scripts], verify)`:
- **kind**: `story` (the app opens one story: `--data-dir`), `lib` (the stories screen: `--library`), `multi` (two stories folders).
- **setup(tmp)** writes scratch data (helpers: `story()` the sample story, `write_layout4`, `write_layout2`, `write_json`, `detail_file(key)`).
- **scripts** run inside the built Mac app's offscreen window (`--test-script`), or in Chrome for the website, use `window.__tlTest` (T) and `window.__tlMenu`, and report `ck(name, bool)` results (`note()` hands them to the runner). Page functions are not reachable from a script: use T, the menus and the dialogs, as a person would.
- **The shared helpers** (`wait`, `q`, `qa`, `checks`, `ck`, `note`, `until`) are in `src/test/checks/prelude.js`: the runner (`with_prelude`) puts it in front of each script and runs the script inside its own block, so a script can still define its own variant (some use a longer `until`). Don't copy them into scripts.
- **verify(tmp)** reads the files on disk afterwards and returns more checks.

## The page tests
| Test (name in `TESTS`) | Script | Covers |
|---|---|---|
| top bar, menus and help | topbar | top bar, menus, help, view addresses |
| filters and cast dropdowns | filters_cast | filters, Cast groups |
| writing desk and entire script | writing | desk, Jump to… sections, entire script folds, zoom |
| folding sections start folded | fold1 | details panel and entire script start folded |
| one order for chart, board and desk | order | reading/chronological order |
| a story kept in pieces opens whole and saves only what changed | pieces1 | layout 4 save, file by file |
| lazy loading: text read when needed | lazy1 | step 2 |
| texts not used for 10 minutes are let go | idle1 | trimIdle |
| autosave every 2, 5 or 10 minutes … warning when it fails | autosave1 | autosave, File menu groups, failure warning |
| lazy loading: texts let go, undo size limit | lazy2 | steps 3–4 |
| several people: merging, conflicts, undo, ids, history | merge4 | merges, History |
| paragraphs: ids, paragraph merges, review | paras1 | paragraph ids, review |
| compare versions and snapshots | compare1 | compare |
| who else has the story open | presence1 | presence |
| the AI import guide | guide1 | guide example opens, Help tab |
| snapshots end to end | snaps1 | snapshots lazy, save, let go, undo |
| agent suggestions | suggest1 | suggestions per story, apply, Choose lines |
| fixes from the code review | review1 | damaged file untouched, `<words>` in manuscript, ⌘J |
| saves take turns | turns1 | lock, busy, replaced save merged |
| lost saves and conflicted copies | found1 | handleFound |
| older pieces layout converted | layout2 | conversion |
| restore a version (pieces / whole) | restore_split1–2, restore1–2 (Mac app); restore_web1–3 (browser: list, Cancel, keyboard, refused while someone saves, failed save, Save and go back, success) | Restore |
| copying and renaming (pieces) | splitlib1–3 | stories screen actions |
| saving only on Save | savebtn | no save on its own |
| locations reorder only when asked | rowsbtn | rows button |
| light or dark from the View menu | theme1 | Appearance ▸ |
| legend and help only on the chart | legend | help button |
| viewable application copy | viewcopy | export view copy, no story.html |
| pictures | pictures | captions, fetch |
| split scene wise | split | split view |
| old column name upgraded | migration | tabs migration |
| stories screen cards / stories screen | cards, stories1–6 | stories screen, Import a story… link |
| several folders (Mac app) | multi1–8 | folders |
| new story and examples | newstory1–4 | New story |

## Other checks in web/tests/run-tests.py
- `server_checks`: the local server over HTTP (secret link, host names incl. `scriptorium.localhost`, saves, every op, versions, presence, suggestions per story with decoys, a non-UTF-8 file answers an error).
- `web_checks`: the built website (pages, clips, settings, no external requests).

## webstore-test.js
The website's store against an in-memory folder and against `src/test/checks/fake-drive.js` (Google Drive): saves, ops, locks, lost saves, copies, presence, suggestions with decoys, folders, Drive sign-in.

## Adding a test
Write `src/test/checks/scripts/<name>.js` (the helpers come from `src/test/checks/prelude.js`; start with `const T = window.__tlTest;`), add a `TESTS` entry with a setup on scratch data (never `user-data/`), run it with `-k`, then the full suite. When an old test expected behaviour that changed on purpose, update it and say why.
