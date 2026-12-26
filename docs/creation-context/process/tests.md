# The tests, one by one

> **The Java app's checks (since 2026-12-16):** `src/test/run.sh`; page scripts in `src/test/checks/scripts/`, listed in `page_test.py`; server groups in Java in `src/test/java/scriptorium/ServerTests.java` (since 2026-12-26; in `api_test.py` before, now in `archive/deprecated-python-based/`); what covers which file in `page-map.json` and `test-map.json`. Java 45 of 45, server 281 of 281, page 672 of 672 (2026-12-24). With Restore a Previous Version (2026-12-24, on Linux in a cloud session): Java 45 of 45, server 332 of 332 (new groups `restore` and `restore_repair`); the page checks, `restore_web1–3` among them, run in GitHub's checks. **Five leftovers (2026-12-26, cloud Linux, 4 CPUs):** Java 202 of 202, server 732 of 732 in 2 min 20 s (Python 731 of 731 in 3 min 49 s; `restore_repair`, which mostly waits, runs beside the other groups: [server-tests-in-java.md](../restructure/server-tests-in-java.md)); new page checks `b2_folds1`, `b2_narrow1` (side panels and Cast groups start folded); the older page checks that use Cast open it first with `openCast()` from `prelude.js`, as a person would. `.github/workflows/windows.yml` runs the Java groups and most server groups on a real Windows ([windows.md](../architecture/windows.md)). The two suites below are the frozen versions'; how a page test works is the same.

## On GitHub (2026-12-24, the owner's ask: "similar to Pixel Studios")
- `.github/workflows/tests.yml` runs on every pull request, every push to `main` and by hand (Actions tab): Ubuntu, Java 21, Node 22, the runner's own Google Chrome, `LC_ALL=C.UTF-8`. First `src/test/check-pages.sh` (the page's script put together as the server does and checked with `node --check`, then every other script alone), then `src/test/checks/map_check.py` (files the test maps don't know, shown as warnings: they run everything), then the Java groups, the server checks and the page checks. A failed group or test is shown on the run's page; the output is the run's `test-log` download for 14 days. A newer push to the same PR stops the older run. The result is the badge on the README.
- **How much runs (the owner: "we only test all test cases on the 5th PR, multiples of 5"):** a PR whose number is a multiple of 5 (#5, #10, #15, …) gets the whole suite. Every other PR gets the Java groups (seconds) and only the server groups and page checks that `test-map.json` and `page-map.json` give its changed files (`--files` with the PR's diff from where it left its base). A file a map doesn't know, or one mapped to `@all`, still runs everything, as `--changed` does. A push to `main` and a run by hand run the whole suite; to give a PR the whole suite, run the workflow by hand on its branch and tick "full" (or leave "pr" empty).
- **Later pushes to a PR:** each run keeps a record, the `test-record` download (30 days): `tree.txt` (every file and its content hash), `api-failed.txt` (the server groups that failed) and `page-failed.txt` (the scripts of the page tests that failed), written only when both runners got to their end. The next run on the same branch takes the newest record and runs what failed there plus what the files changed since then need. It compares content, not commits, and counts a file only if it also differs from the base, so a rebase onto `main` doesn't rerun what `main`'s own run tested. With no record (the first run, a cancelled run) the PR's whole diff decides. There is no full run before merging.
- **On your own computer:** `src/test/run.sh --list --files a b …` says which checks those files would run; `src/test/run.sh --files a b …` runs them. `--changed` (what changed since the tests last passed here) and the full run work as before.
- **The map job (item 16, 2026-12-25, as in Pixel Studios):** before the tests, on a PR from this repository (not a fork, not a push to `main`), the `map` job runs `src/test/run.sh --make-map --partial` (the whole `--make-map` on PRs numbered in fives) and commits the maps to the PR's branch; only it has `contents: write`, and it pushes with the run's own token (no new run) and skips its own head commit. Server groups are traced to the Java classes they loaded, page checks to the page and add-on files that had a function run in Chrome; hand-written entries and `@all` stay, and a file the maps don't know still runs everything. `--make-map --check` says (exit 2) when a rebuild is needed. **First whole trace on the owner's Mac, 2026-12-25:** 34 server groups and 117 page checks in about 22 minutes, on a copy of the folder. The job runs only on pull requests, and commits here go straight to `main`, so run `--make-map --partial` by hand now and then; with a stale trace `--changed` can miss a check that only lately began to use a file (the whole suite never does). Pixel Studios' Windows models workflow is about its local models, which Scriptorium doesn't have.
- **Cost:** free while the repository is public.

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
| a story kept in pieces opens whole and saves only what changed | pieces1 | layout 4 save, in one request |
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

**Reading addresses (2026-12-25):** server group `read_api` (`read_checks.py`: one story in every layout, told the same; damaged, missing, shortcuts, history, backups) and `scripts/api_read1.js` (each answer against what the page itself has, before and after a save).

**The story's rules (2026-12-25):** Java group `story_rules` compares Java's checking, splitting, joining and merging with what the page's own functions answered (`src/test/resources/rules/cases.jsonl`); server group `rules` makes those cases again from the page and fails if they changed. How to make many more: `src/test/checks/rules/README.md`.
