# The server checks in Java (A1, 2026-12-26)

The server checks were Python (`src/test/checks/api_test.py` and its `*_checks.py`, 34 groups). They are now Java: `src/test/java/scriptorium/ServerTests.java` names the groups in the same order, each class beside the code it tests, run by `src/test/run.sh server [group …]`. The Python ones are kept, not kept up to date, in `archive/deprecated-python-based/`.

Every Python check became a Java check with the same sentence: both runners were run side by side on the same code and gave the same sentences in the same groups, all passing. To prove each Java group can fail, one thing in the server (or in what the group tests) was broken for a moment, the Java group was seen to fail, and the change was put back: the "broken" column says what.

**Totals:** Python 731 checks, Java 732 checks (one more, in `page_logic`). Two groups were renamed because the Java unit groups already had the names: `flags` → `flags_api`, `log` → `log_server`.

The invented story (`storyfixtures.py` → `testsupport/StoryFixtures`, `Save`) writes the same bytes: both wrote the story in layouts 2, 3 and 4 and the save messages into two folders, and 92 of the 94 files were the same byte for byte; the other two are save messages that carry the files' stamps (the time each file was written), which differ by nature.

| Group | Checks in Python | Checks in Java | Broken for a moment → what failed | Differences and why |
|---|---|---|---|---|
| `basics` | 18 | 18 | nosniff→sniff → "every answer says not to keep it, and not to guess its type" | none |
| `settings` | 3 | 3 | settings.txt note prefix → "settings.txt is read: notes and blanks skipped, bad or unknown lines named and ignored" | none |
| `sources` | 5 | 5 | MAX_SCENES 60→61 → "the page's text limits are the storage rules' (…agree)" | none |
| `library` | 30 | 30 | Cards folder check → "a card that names another folder (copied by hand) is ignored and made again" | none |
| `server` | 90 | 90 | SavingService turn check never refuses → "a write that does not hold the turn is refused" | own RawHttp helper for requests without X-TL |
| `edges` | 13 | 13 | SavingService lockLost → "a turn that lapsed is taken over…" | root skip by permission test; 14 as non-root |
| `cli` | 6 | 6 | --list tab→space → "--list shows each story (folder and title)" | none |
| `website` | 18 | 18 | 308→302 → "an address with .html or a closing slash goes to the clean one (308)" | none |
| `addons` | 19 | 19 | missing add-on text cut → "a missing add-on's place says to contact the app administrator" | none |
| `review` | 12 | 12 | 507→500 → "#6 a story too large for the memory the server may use is answered (507), not left hanging" | none |
| `runner` | 7 | 7 | ServerRunner: the files fingerprinted as they are tested, the line removed → #11 fails | tests the Java runner (ServerRunner: --changed, --files, --list, the records of what passed) where the Python one tested api_test.py; the page runner parts still call page_test.py |
| `review2` | 22 | 22 | AssetRoute 206→200 → "#26 the front page's clips answer part requests (Safari asks for them)" | #15 reads the Java test sources for git calls (was Python source) |
| `mac_web` | 9 | 9 | 60 MB→70 MB → "#40 a set of suggestions over 60 MB is refused…" | none |
| `maps` | 7 | 7 | SymbolPackDao follows links → "a pack that is a shortcut, or a file that is not a pack, is left out and named" | none |
| `dec24` | 8 | 8 | "Too large."→"Too big." → "a request larger than 30 MB is answered (Too large), not cut off" | none |
| `windows` | 13 | 13 | Computer: the Recycle Bin named "the Bin" → "the stories screen says where a deleted story goes on Windows" | none; the groups that need a Mac's or Linux's file permissions skip those checks on Windows and say so (as before) |
| `restore` | 30 | 30 | beforeRestore marker → "each says its date, chapters, characters and words, and whether it was kept before a restore" | none |
| `restore_repair` | 21 | 21 | repairAll returns at once → 8 checks incl. "and the next start puts the story back byte for byte" | none |
| `read_api` | 33 | 33 | "(at most " text → "what is past a limit is said to be left out" | none |
| `pages` | 15 | 15 | StoryRoute fallback → "a view there is not goes to the chart" | none |
| `flags_api` | 13 | 13 | developer-tools allowed false → "the flag file ships Developer tools allowed (item 29)" | renamed from flags |
| `rules` | 2 | 2 | extra line in cases.jsonl → "the kept cases are what the page answers today" | none |
| `drafts` | 53 | 53 | DraftService stale empty → "and is told which files someone else has changed since" | none |
| `window` | 19 | 19 | "leave" as presence → "who else has the story open is told, and a window that closes is gone from the list" | none |
| `log_server` | 8 | 8 | 500 message changed → "an unexpected error is answered with 500 and a plain message" | renamed from log; fixed 0.3s sleep → wait up to 0.3s |
| `etag` | 28 | 28 | no-cache→no-store → 4 "…says no-cache" checks | "a changed file is sent again, with a new tag" now also needs the ETag header (stricter) |
| `test_map` | 22 | 22 | (unchanged: still the Python map_checks.py) | stays in Python beside the map tools, as a script of its own; the Java runner calls it |
| `page_logic` | 50 | 51 | the old fake-dom.mjs (root from new URL(...).pathname) → the new check fails from a folder with a space | one new check: "fake-dom.mjs finds the Scriptorium folder from a folder with a space in its name" (fake-dom.mjs now uses fileURLToPath) |
| `access` | 13 | 13 | skip link removed from privacy.html → "/privacy: the skip link comes first and leads to the main part" | none |
| `guide` | 33 | 33 | no-cache only → "a picture in pictures/ is sent, as a picture, kept private" | none |
| `guide_reader` | 9 | 9 | hr block t:'line' → "the guide's Markdown reader: blocks: …" | none |
| `menus` | 42 | 42 | card created+1 → "renaming keeps the time it was made" | none |
| `backup` | 55 | 55 | ZipRules symlink refusal off → "refused: a symbolic link" | replaced story in Trash counts as passed on Windows (Recycle Bin), as Kit.inTrash; hand-made zips by HandZip |
| `limit` | 5 | 5 | Retry-After "0" → "over the limit the answer is 429, with Retry-After and a plain sentence" | none |

**Times** (cloud Linux, 4 CPUs, nothing else running, one after the other on the same code):

| Run | Checks | Time |
|---|---|---|
| Python, `api_test.py` (before) | 731 of 731 | 3 min 49 s |
| Java, one group after another | 732 of 732 | 3 min 58 s |
| Java, `restore_repair` beside the others (what `run.sh server` does now) | 732 of 732, five runs in a row | 2 min 20 s – 2 min 22 s |

Nearly all of the time is `restore_repair` (about 2 min 15 s in both languages): it starts servers on stories whose restore stopped dead, and each start waits for the stopped restore's save turn to lapse. It mostly waits, so `ServerRunner` runs it on a thread of its own beside the other groups (`BESIDE`, only when more than one group runs and without `--trace`); its result is reported last. Two things keep the groups apart: each group's servers are stopped by the thread that started them (`Sweep`), and a server started with an add-ons folder of its own builds into classes of its own (`TestServer`), so `run.sh` never rebuilds the shared classes under a server another group is starting (that happened once, in the fifth of the first five runs).

**The archived Python checks** were run once more from their new place on this branch (`python3 archive/deprecated-python-based/checks/api_test.py`): 730 of 731. The one that fails is `sources` #14, which looks for the old wording of the developer guide's test command; the guide now names `src/test/run.sh --changed`, and the Java check (`BasicsTest`) was changed with it. The archive is kept as it was, so that check stays failing there.

**What stays in Python:** the page checks (`page_test.py`, its set-ups and scripts), the map tools (`make_map.py`, `map_trace.py`, `map_check.py`) and `map_checks.py` (group `test_map`). The Node scripts some groups start (`page_logic/*.mjs`, `menus/menu-logic.mjs`, `markdown_check.js`) are unchanged but for `fake-dom.mjs`.
