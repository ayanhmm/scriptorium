# The tests, one by one

> **Since 2026-12-09:** two suites. `mac-app/tests/run-tests.py` (the page checks in the built Mac app, as below, plus source checks; 487 checks; helper `storyfiles.py` for the version log instead of borrowing the web's Python tool). `web/tests/run-tests.py`: the same page checks, run in the built website in **headless Chrome** by `web/tests/browser-run.js` (fresh profile per test, the test folder put into the browser's own storage, the web store's test mode, read back afterwards for the checks on disk), leaving out the Mac app's own checks (named "(Mac app)" or using `window.webkit`); then `webstore-test.js`, the command-line tool, the local server, and the built site. Both have `--changed` with their own `test-map.json` (Mac groups `@app`, `@source`; web groups `@page`, `@web`, `@server`, `@python`, `@shortcut`). Each folder's `prelude.js` differs only in `note()` (Mac host message vs. console line).
> Where the website behaves differently by design, the **web copies** of the tests say so (2026-12-09): the stories-screen setup puts both stories in folders (the website doesn't adopt the old one-story layout) and expects the *Read the guide* link; exports are caught as downloads and checked under the page's own names (no `test-export-` prefix); the writer is named Tester by the runner's answer to the name prompt, and autosave's test sets the name first (the website autosaves only once it knows your name); pictures come from `blob:` addresses; the damaged-text test counts reads at `WS.call` instead of the Mac's `__tlReply`. Left to the Mac suite: the 15 tests named "(Mac app)" or talking to `window.webkit` (restores, several folders, leave requests, the Mac's message spies in `pieces1`, `fix_page1`, `fix_merge1`, `old_fix1`).


Run everything: `python3 tests/run-tests.py` (about 693 checks, ~5 minutes) and `node tests/webstore-test.js` (about 196). One test: `python3 tests/run-tests.py -k "<words from its name>"`; `--keep` keeps its scratch folder for a look.

## How a page test works
Each entry of `TESTS` in `tests/run-tests.py` is `(name, kind, setup, [scripts], verify)`:
- **kind**: `story` (the app opens one story: `--data-dir`), `lib` (the stories screen: `--library`), `multi` (two stories folders).
- **setup(tmp)** writes scratch data (helpers: `story()` the sample story, `write_layout4`, `write_layout2`, `write_json`, `detail_file(key)`).
- **scripts** run inside the built Mac app's offscreen window (`--test-script`), use `window.__tlTest` (T) and `window.__tlMenu`, and report `ck(name, bool)` results with `postMessage({type:'testNote', text})`.
- **The shared helpers** (`wait`, `q`, `qa`, `checks`, `ck`, `note`, `until`) are in `tests/prelude.js`: the runner (`with_prelude`) puts it in front of each script and runs the script inside its own block, so a script can still define its own variant (some use a longer `until`). Don't copy them into scripts.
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
| restore a version (pieces / whole) | restore_split1–2, restore1–2 | Restore |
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

## Other checks in run-tests.py
- `python_tool_checks`: the local server over HTTP (secret link, host names incl. `scriptorium.localhost`, saves, every op, versions, presence, suggestions per story with decoys, a non-UTF-8 file answers an error).
- `web_checks`: the built website (pages, clips, settings, no external requests).

## webstore-test.js
The website's store against an in-memory folder and against `tests/fake-drive.js` (Google Drive): saves, ops, locks, lost saves, copies, presence, suggestions with decoys, folders, Drive sign-in.

## Adding a test
Write `tests/scripts/<name>.js` (the helpers come from `tests/prelude.js`; start with `const T = window.__tlTest;`), add a `TESTS` entry with a setup on scratch data (never `user-data/`), run it with `-k`, then the full suite. When an old test expected behaviour that changed on purpose, update it and say why.
