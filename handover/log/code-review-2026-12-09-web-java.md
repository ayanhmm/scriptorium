# Code review: Scriptorium in Java, web-java/ (2026-12-09)

## Status
2026-12-09: 1–14 fixed (`beb05c3`), 15–35 fixed (`8761abf`) except 23, left as it is on purpose (the Mac app and the Python server also name backups in local time; people find them in Finder by their clock). Every fix has a check that failed on the code before it.
Ported the same day: Mac app 1, 3, 4, 5, 21 and runner 11, 31 (`0c371ab`); website and local server 1, 3, 5 (in the server and the folder/Drive store), 4, 17, 21 (server) and runner 11, 12, 31, 32 (`4005243`). Not applicable there: the add-on, Java, build and memory findings (2, 6, 9, 10, 14, 16, 18–20, 22, 24–30, 33–35: Swift and Python already handle 16, 22, 24, 25 safely; 7, 8, 13 don't arise with their exact-name test maps).

## Summary
The Java server is in good shape where it matters most for safety: it answers only this Mac and only the secret link, its folder format matches the Mac app and the website exactly (all three honour each other's save lock), and it passes the old Python server's own 86-check scenario. The two serious problems are both about saving and add-ons: a brand-new story saved from two windows can lose the first window's work (the same flaw exists in the Python server), and an add-on folder that is present but incomplete is still treated as installed, which can stop the page opening. Most of the rest is in the test runners I built (they can skip tests they should run, or clash when both run at once) and smaller robustness gaps. Fit for your own use as it stands; findings 1–6 should be fixed before sharing a story folder with co-writers.

| Severity | Count |
|---|---|
| Critical | 0 |
| High | 2 |
| Medium | 12 |
| Low | 21 |

**Baseline:** `python3 web-java/tests/api_test.py` 196 of 196 pass; `python3 web-java/tests/page_test.py` 434 of 434 pass (on commit f444cb2; the one commit after it, 5f1748e, changed only docs).
**Reviewed:** the Java server core (Http, App, Main, Config, Json, Pages, Site, Rules), storage (Disk, Versions, Library, Store, AddOns) and both add-on servers, the seams between the page and its seven add-ons (with `tools/addon-uses.js` and load-order analysis), run.sh, both test runners and their maps, browser-run.js, the docs; and the folder format and HTTP answers against the Python server and the Mac app. Five reviewers in parallel, read-only; findings proved with scratch Java/Python programs where possible.
**Not reviewed:** the page's own script beyond the add-on seams (the same page as the Mac app and the website, reviewed on 2026-12-01 and 2026-12-08); the add-ons' inner logic; web/webstore.js line by line.
**Checked by hand:** nothing new in this review (no servers were started); the add-ons were checked by hand when built.

## Findings

### 1. Two windows' first saves: the second wipes the first's pieces, and they are never offered back (High, Confirmed)
**Where:** `src/main/java/scriptorium/Store.java:263`, `:283`, `:294-308`, `:531`, `:558`; `Library.java:401-403`; page side `static/page/js/10-saving.js:353`, `:398` (`fresh = FRESH`, decided once when the page opened the story).
**Problem:** a save marked "fresh" (the story's first save into pieces) skips every check and clears the piece folders, without looking at whether another window or writer has already split the story.
**What goes wrong:** make a new story (it starts as one data.json), open it in two tabs (or two writers through iCloud), edit both. Tab A saves: the story is split into pieces. Tab B saves: its "fresh" begin deletes every piece folder and writes its own; entries only A had are gone from the story, and the lost-save check doesn't find them (it only looks at files that exist). They survive only inside versions/, where nothing offers them back. The Python server does the same.
**Evidence:** reproduced with a scratch driver on a scratch story: after B's save `entries/` was empty and `checks` answered `lost=[]`.
**Fix:** when a save says "fresh" but the story on disk is already in pieces (layout 4), refuse with conflicts for every file, so the page reloads and merges as for any other change.

### 2. An add-on folder with a missing part or an unbuilt server is still "installed": the page can fail to open (High, Confirmed)
**Where:** `AddOns.java:64` (a missing part is only noted) and `:78` (the add-on is added anyway); also when its server class fails to load.
**Problem:** the page is told the add-on is installed (`ADDONS[id] = true`) while its code is absent.
**What goes wrong:** the timeline-chart folder is there but its .js was renamed or deleted → the page calls `renderChart()` at start → the page dies (no cast list, nothing), instead of saying "cannot connect". Pictures or AI agents with an unbuilt server part look live but answer "Not found" / "Unknown request".
**Evidence:** scratch probe with the real AddOns/Pages and a copy of the add-ons folder minus `timeline-chart.js`: `"timeline-chart": true` in ADDONS and `renderChart` not defined.
**Fix:** count an add-on as installed only if every part it lists was read and its server (when it names one) started; otherwise leave it out with a note, so its places say "cannot connect".

### 3. The first save of a single-file story keeps no copy of the file it replaces (Medium, Confirmed)
**Where:** `Store.java:275-283` (`migrate` is sent only for the old layout 2; `backup` only when not fresh), `:308` (`if (!fresh && cur != null) versions.keepUnlogged(...)`).
**Problem:** on that first save, the story's data.json (the whole story) is overwritten by the new index and nothing keeps the old one.
**What goes wrong:** a story made on the stories screen, or one from an older version, is saved for the first time; if the split had a bug or the save stopped part way, the original can't be restored from History or Backups.
**Evidence:** same scratch run: the original data.json's fingerprint appears only as a parent name; the file itself is in neither versions/ nor backups/.
**Fix:** on a fresh save of a story not yet in pieces, always keep the current data.json first (a `-before-split` backup).

### 4. Rename, dropping a conflicted copy, and the pictures add-on write through a folder that is a shortcut (Medium, Confirmed)
**Where:** `Disk.java:166-171` (`mkdirs` follows a link, though its comment says it refuses one); `Library.java:217-238` (rename); `Store.java:230-252` (dropCopy); `user-additional-features/pictures/server/PicturesAddOn.java:28-34`, `:60-63`; `Versions.java:85-89`.
**Problem:** "never through a shortcut" is enforced only when a save begins; these other writers don't ask, and the no-follow check only covers the file's own name, not the folders above it.
**What goes wrong:** in a shared folder, `versions/`, `backups/` or `images/` ends up as a link (a sync tool, a bad restore, or someone else). Renaming the story, dropping a conflicted copy or adding a picture then writes files wherever the link points; with `versions/` linked, the version trimming even deletes older .json files there.
**Evidence:** scratch driver with `story/versions` linked outside the story: rename wrote two files and dropCopy one into the outside folder.
**Fix:** `Disk.mkdirs` with no-follow; check the story's shortcuts (`lib.links`) in rename, dropCopy and both picture routes, as `begin` does.

### 5. Rename (and Duplicate, Delete) don't take the story's save turn (Medium, Likely)
**Where:** `Library.java:217-238` (rename), `:190-213` (duplicate), `:241-253` (trash); the same in `web/src/scriptorium.src.py` and `mac-app/src/main.swift`.
**Problem:** rename reads data.json, then writes the title back later, labelled as built on whatever is on disk by then, without the `.saving` lock.
**What goes wrong:** a co-writer's save of data.json lands between those two steps: rename writes the old meta back over it, and because it names their save as its parent, their change (for example new ids) is never offered back. Duplicate can copy a half-saved story; Delete during a save can leave an orphan piece folder.
**Evidence:** traced in all three versions; not reproduced.
**Fix:** take the lock around rename, duplicate and delete (answer "busy" when someone is saving), and build `_parent` from the same bytes that were read.

### 6. A large story runs the server out of memory, and the browser then waits forever (Medium, Confirmed)
**Where:** `run.sh:49` (`-Xmx192m`), `App.java:155` (`h.body(30_000_000)`), `App.java:83` (`catch (Exception e)` doesn't catch OutOfMemoryError); `Store.java:511` (story limit 60 MB).
**Problem:** the memory limit can't hold the request limit (30 MB) or the story limit (60 MB), and an out-of-memory error leaves the request unanswered.
**What goes wrong:** a story of about 20 MB with any curly quote or accented letter: opening it, the viewable copy, or the older save fails, the request hangs; two tabs with 8–10 MB stories at once can do it too.
**Evidence:** a scratch copy of the request path under run.sh's exact memory settings: fine up to 16 MB, out of memory at 20 MB and 29 MB.
**Fix:** size the heap to the limits (or the limits to the heap), and in App.handle catch OutOfMemoryError (or any Throwable), answer 413/500 and close the request.

### 7. The server test map hides the website's files behind "static/", so their checks never run on --changed (Medium, Confirmed)
**Where:** `tests/test-map.json` (`"static/page/"` and `"static/"` come before `static/landing.html` … `static/page/ai-guide.md`); `tests/api_test.py:806-810` (first match wins).
**Problem:** a change to the privacy page, front page, import page, 404, doc.css or site.js runs only `basics`, not `website`, and is then recorded as passed.
**What goes wrong:** break /privacy, run `api_test.py --changed` → PASS.
**Evidence:** ran the runner's own lookup on the real map.
**Fix:** exact match first, then the longest matching prefix.

### 8. page_test --changed crashes after editing page-map.json or static/page/README.md (Medium, Confirmed)
**Where:** `tests/page_test.py:927`; `tests/page-map.json:277`, `:306` (entries with `[]`).
**Problem:** an empty list falls through to `next()` on prefixes that don't match → StopIteration.
**What goes wrong:** edit the map (as its own note asks) → `page_test.py --changed` stops with a traceback, every time, until a full run.
**Fix:** `files[p] if p in files else next(..., [])`.

### 9. api_test's clean-up deletes the shared test build (Medium, Confirmed)
**Where:** `tests/api_test.py:32` (`scriptorium-java-test-classes`), `:36` (prefix `scriptorium-java-test-`), `:820-826` (sweep).
**Problem:** the build folder matches the scratch-folder prefix, so after 10 minutes any api_test run deletes it, even under page_test's running servers.
**What goes wrong:** spurious failures when both runners run, and a full rebuild on most runs.
**Fix:** name the build folder outside the prefix, or skip it in the sweep.

### 10. Both runners share one build folder that is rebuilt for each add-on set (Medium, Likely)
**Where:** `run.sh:28-43`; `tests/page_test.py` (each "without" test points at its own add-ons folder); `tests/api_test.py:730-752` (test, empty and real add-ons folders).
**Problem:** each change of add-on folder rebuilds and swaps the shared build under the other runner's live servers.
**What goes wrong:** with both runners going, a running server loads classes from a build with a different add-on set, or a server starts in the gap between the two moves and "did not start".
**Fix:** one build folder per runner and add-on set, or a lock around build and swap.

### 11. A test run records the files as they are at the end, not as they were tested (Medium, Confirmed)
**Where:** `tests/api_test.py:871-882`; `tests/page_test.py:988-994`.
**Problem:** fingerprints are taken after the run.
**What goes wrong:** you edit 10-saving.js during a long page run; it passes on the old code and the new file is recorded as passed, so the next --changed runs nothing for it.
**Fix:** take the fingerprints before building, and record those.

### 12. browser-run.js can take a real script error for a page change, so a test passes with checks missing (Medium, Confirmed)
**Where:** `tests/browser-run.js:109` (`/context|destroyed|navigat|Inspected target/i`).
**Problem:** ordinary errors match the pattern ("Cannot read properties of null (reading 'getContext')", anything with "navigator").
**What goes wrong:** in a multi-script test (stories1–6, newstory1–4…), a script throws such an error: nothing is reported, its checks are simply absent, and the earlier scripts' results make the test pass.
**Fix:** treat it as a page change only when the page really changed (`moved`), or match the exact DevTools messages.

### 13. page_test --changed never re-runs for changes to the test story or run.sh (Medium, Confirmed)
**Where:** `tests/page_test.py:888-899` (fixtures/ is skipped; run.sh isn't hashed).
**What goes wrong:** edit salt-road.json or run.sh → "Nothing changed" → no page test runs.
**Fix:** hash both and map them to everything.

### 14. web-java's guide still gives the web version's commands and paths (Medium, Confirmed)
**Where:** `README.md:379` (`python3 web/scriptorium.py --serve`), `:428-436` (section 22 "rebuilding the web version", `python3 web/tests/run-tests.py`), `:302` (pictures in `user-data/images/`), the CHANGELOG link to the Scriptorium folder's changelog; the folder table names only api_test.
**Problem:** a reader runs the web/ tools against web-java, or looks for pictures in the wrong place (they are in each story's `images/`).
**Fix:** replace those passages with the Java commands (`./run.sh --list|--viewable|--story`, `api_test.py`, `page_test.py`) and the right paths.

### 15. The tests run git (Low, Confirmed)
**Where:** `tests/api_test.py:162`, `:184` (`git check-ignore`).
**Problem:** read-only, but it runs git every time the tests run, against your rule that nothing runs git unless you ask.
**Fix:** check the ignore rules by reading `.gitignore` in the test instead.

### 16. The JSON reader throws on some bad text instead of saying "not JSON", and accepts some invalid text (Low, Confirmed)
**Where:** `Json.java:168-183` (`Character.isDigit` accepts any script's digits), `:150` (`\u` escapes accept a + or − sign), `:35-42` (only its own error is caught); writing a lone half of an emoji turns it into "?".
**What goes wrong:** one story's data.json with a non-Latin digit after a decimal point → the stories screen answers an error for every story. A signed `\u` escape is stored and later unreadable to the Mac app and the Python server.
**Evidence:** scratch runs of `Json.object` and `Json.parse`.
**Fix:** accept only 0–9 and real hex digits, catch number errors in `object()`, and write unpaired halves as `\uXXXX`.

### 17. A folder or writer name containing `__DATA__` breaks the story page (Low, Confirmed)
**Where:** `Pages.java:72` (each placeholder replaced everywhere, in turn).
**What goes wrong:** a story folder named `notes__DATA__` → the story is pasted inside the page's settings → the page's script fails. (Python has the same flaw.)
**Fix:** fill the page in one pass, by position.

### 18. One broken add-on stops the whole app from starting (Low, Confirmed)
**Where:** `AddOns.java:97` (throws on `</script`), `Pages.java:49`, `App.java:29`, `App.java:37` (`start()` not guarded); `run.sh:39` (`-Werror` under `set -e`).
**What goes wrong:** an add-on with `</script>` in a comment, a non-UTF-8 part, a compile warning in its Java, or an error in its `start()` → Scriptorium doesn't start at all.
**Fix:** drop that add-on with a note instead of stopping.

### 19. A page part listed twice in addon.json is put in twice (Low, Confirmed)
**Where:** `AddOns.java:62-66`. With the chart's part twice, every click on the chart is handled twice.
**Fix:** de-duplicate the list, with a note.

### 20. Add-on styles aren't checked for `</style` or unbalanced braces, nor scripts for `<!--<script` (Low, Confirmed)
**Where:** `AddOns.java:97`; `Pages.java:50-51` (brace check covers only the core stylesheet). None of today's parts has these.
**Fix:** refuse `</style` in css parts and `<!--` in js parts; brace-check each css part.

### 21. Reading a story still follows shortcuts (opening it, History, suggestions) (Low, Likely)
**Where:** `Store.java:185`, `:234-239`, `:353-361`, `:621`; `AiAgentsAddOn.java:54-82`; `Library.java:37-41` (a story folder that is itself a link counts as a story).
**What goes wrong:** a planted link in `bodies/` to a file elsewhere is read and shown in the page (nothing is written back: a save refuses).
**Fix:** read with no-follow in `Disk.readBytes`; refuse story folders and suggestion sets that are links.

### 22. "Who else has it open" fails as a whole on one bad presence file (Low, Likely)
**Where:** `Store.java:465-472` (only "no such file" is caught).
**What goes wrong:** one co-writer's stale presence file can't be removed (permissions, an iCloud placeholder) → presence stops for everyone.
**Fix:** catch any file error per file and carry on (as Python does).

### 23. Backups are named in local time and trimmed by name (Low, Likely)
**Where:** `Disk.java:38`; `Store.java:491`, `:501`, `:557`, `:588`. Same in the other versions.
**What goes wrong:** co-writers in other time zones (or the hour when clocks go back): the newest backups of the writer further west sort as older and are trimmed first.
**Fix:** name backups in UTC, as versions are.

### 24. Folder names depend on the Mac's language (Low, Confirmed)
**Where:** `Library.java:45` (`toLowerCase()`).
**What goes wrong:** with Turkish as the Mac's language, "Istanbul" becomes the folder `stanbul`.
**Fix:** `toLowerCase(Locale.ROOT)`.

### 25. Cutting a title at 120 characters can split an emoji into "?" (Low, Likely)
**Where:** `Library.java:167`, `:220`; `Store.java:479` (`cut`, used for presence and the lock).
**Fix:** cut by whole characters (code points).

### 26. The front page's clips may not play in Safari (Low, Likely)
**Where:** `Site.java:98-104` (no byte-range answers); `static/landing.html` (5 videos).
**Fix:** answer `Range` requests for .mp4 with 206 and `Accept-Ranges: bytes`.

### 27. A viewable copy made without an add-on tells its reader to contact "the app administrator" (Low, Confirmed)
**Where:** `App.java:175-182`, `Main.java:116`, `08-drawing-the-chart.js:6`.
**What goes wrong:** a copy exported without the chart has no chart for good, and tells the recipient to contact an administrator who is the sender's.
**Fix:** neutral wording in a read-only copy ("This copy was made without the timeline chart"), or say in the export what will be missing.

### 28. Five page tests are skipped because their scripts mention the Mac host, though the map counts them (Low, Confirmed)
**Where:** `tests/page_test.py:821-822`; `pieces1.js`, `fix_page1.js`, `fix_merge1.js`, `fix_merge2.js`, `old_fix1.js`; `tests/page-map.json` points 20+ files at them.
**What goes wrong:** a saving or merging change only those tests would catch passes on web-java.
**Fix:** give those scripts a path without the Mac host (record through the page's own hook), or take them out of the map.

### 29. Some server changes select too few tests (Low, Confirmed)
**Where:** `tests/test-map.json` (Pages.java and Store.java don't run `addons`; fixture changes don't run `cli`/`addons`); `tests/page-map.json` (AddOns.java and Pages.java run none of the eight "taken out" tests).
**Fix:** add those groups and scripts to the map.

### 30. run.sh decides "changed" by file time against a stamp made after compiling (Low, Confirmed)
**Where:** `run.sh:29-31`, `:40`.
**What goes wrong:** a file saved during a build, or an add-on folder replaced by an older-dated copy, isn't rebuilt (its page parts change but its Java doesn't).
**Fix:** make the stamp before compiling, or store content hashes of the sources.

### 31. Test clean-up is skipped when a test fails part way (Low, Confirmed)
**Where:** `tests/api_test.py:622-627` (folder made unreadable, restored only after), `:144-160`, `:711-718` (servers started directly, no finally); `tests/page_test.py:454-458`, `:968-982` (no finally, no sweep of its own scratch folders, though tests/README.md says the runs sweep).
**What goes wrong:** a timeout leaves a Java server running and an unreadable scratch folder no sweep can remove.
**Fix:** try/finally for chmod and process stop; a sweep in page_test too (chmod before removing).

### 32. Tests use the port they picked, not the one the server prints (Low, Likely)
**Where:** `tests/api_test.py:47-60`, `:287-291` (also reads only the first output line for the secret); `tests/page_test.py:833-848`; `Main.java:58-65` (falls back to any free port).
**What goes wrong:** with both runners going, the picked port is taken first; the server moves elsewhere and the test talks to another server (flaky 401s).
**Fix:** read the port from the printed link, and look for the secret on any line.

### 33. page_test.py repeats storyfixtures.py word for word (Low, Confirmed)
**Where:** `tests/page_test.py:16-187` vs `tests/storyfixtures.py` (api_test imports it); the server-start code is repeated too.
**Fix:** import from storyfixtures; share one server-start helper.

### 34. Small rules repeated in the Java, and two dead functions (Low, Confirmed)
**Where:** "has it changed" (`x == null ? y != null : !x.equals(y)`) 5 times in Store.java (268, 299, 305, 333, 536); `Json.list(v) == null ? List.of() : …` 6 times; `replace("+", "%2B")` done twice (App.java:76 and Http.java:45); AiAgentsAddOn builds `{ok, error}` by hand; `Versions.pieceBytes` and `recordReplaced` are never called.
**Fix:** `Objects.equals`, one `Json.listOrEmpty`, drop the extra replace, share Store's `ok()`/`no()`; delete the dead functions (or use them in a future restore).

### 35. Comments and docs that no longer match the code (Low, Confirmed)
**Where:** `App.java:10` ("everything but the icons needs the secret": the website pages don't), `App.java:36-37` (a comment on the wrong line); `static/page/style.css:425-428` (four writing-desk-only rules left in the core, though its README says only two hiding rules stay).
**Fix:** correct the comments; move those four rules into writing-desk.css.

## Bigger structure (observations, not urgent)
Findings 1, 3, 4, 5, 21, 23 also exist in the Python server, and 1/5 in the Mac app: they are the shared design of the folder format, not mistakes of the port. Fixing them in web-java alone would make it the safest of the three; the same fixes belong in mac-app/ and web/ when you want the three in step.

## Done well
- The server answers only this Mac and only the secret link, three ways over (Host, Origin, the X-TL header and an HttpOnly SameSite=Strict cookie compared in constant time); no open redirects, no directory listings, no internals in error answers.
- The folder format is identical to the Mac app's and the website's (stamps, lock, version and backup names, card, presence, the rules files compared field by field); each version honours the others' save lock.
- The lock is a faithful port: create-only, a lapsed lock moved aside with a token re-check, the turn always let go on an error.
- Writes are whole-or-nothing and never follow a shortcut at the file itself; a folder that can't be read fails a copy instead of being copied empty.
- Every add-on seam holds: all 51 core uses are guarded, any set of add-ons (all seven too) can be missing at once, no add-on code runs before the core is ready, and the split stylesheet is line for line the original.
- Start-up refuses a broken page (a part left out, unbalanced CSS, a missing slot), and the tests never touch your stories or your Trash.

## Checked and dropped
About 10 candidates were dropped on checking: the `place` uses in the view-addresses part (a local variable of the same name), the board's `S.board` restoring from prefs (prefs don't restore a view), `/api/save`'s missing lock (the page never sends it; noted under 5's family), and several suspected header/escaping issues that the code already handles (the JDK refuses CR/LF in headers; `<` and U+2028 are escaped in the page's data).
