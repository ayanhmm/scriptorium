# Code review: Scriptorium, the Mac app and the web version (2026-12-09)

**Status (2026-12-09): all 43 fixed.** 1–21 in `4c2069d`, 22–43 in the commit after it; each fix has a test that failed on the old code. Left as noted: Google Drive's `drive.file` permission limit is documented, not solved; #31, #32 and #35 have source checks only. The same page bugs likely remain in web-java's own copy of the page.

## Summary
Both folders are in good shape where safety is built in: every save is checked file by file, the save turn is held and given back on every failure, other people's text is never put into the page as HTML, and the page copies in `mac-app/` and `web/` are identical (no drift). The most important problems are in the moments around merging: today's port of fix #1 stops a late first save from deleting the other window's pieces, but the merge that follows has nothing to compare against, so edited lines come back doubled and deletions undone (1); a merge window that stays open while texts load or a second merge happens ends by restoring an old copy (2). On the Mac, Restore can be pointed at another folder through a shortcut planted in a shared story (3). The rest are edge cases, the website's Google Drive speed and permissions, accessibility, and stale docs and tests. Fit for daily use by its author; 1–3 should be fixed before sharing a story folder with others.

| Severity | Count |
|---|---|
| Critical | 0 |
| High | 3 |
| Medium | 18 |
| Low | 22 |

**Baseline:** `python3 mac-app/src/build.py` then `python3 mac-app/tests/run-tests.py` → 515 of 515; `python3 web/src/build.py` then `python3 web/tests/run-tests.py` → 770 of 770 (both run 2026-12-09 on this code; only the handover notes moved since).
**Reviewed:** `mac-app/src/main.swift`, `build.py`, `home.html`; `web/src/scriptorium.src.py`, `serve-web.py`, `build.py`, `webstore.js`, `webdrive.js`, `home.html`, the site pages and headers; the page (`src/page/`: all 40 script parts, `page.html`, `style.css`, `ai-guide.md`), identical in both folders; both test runners, maps, drivers and the docs; consistency between Swift, Python and the browser store. Seven read-only reviewers, one area each; every finding re-checked in the code. **Not reviewed:** `web-java/` (reviewed separately today); `make-screenshots.py`, `make-videos.py`; real Google Drive (its findings rest on Google's documented behaviour and a fake Drive); the chart and pointer parts (06–09) only skimmed for accessibility.
**Checked by hand:** small Node and Swift probes on the real functions (merge with no base, the arc swap, names like "constructor", the 560-character link, the Restore move through a shortcut, the website store against the tests' fake folder and fake Drive); the viewable-copy escaping in headless Chrome. Nothing was run against real stories.

## Findings

### 1. After a refused first save (today's #1 port), the merge has no base: edited lines come back twice and deletions are undone, without a question (High, Confirmed)
**Where:** `mac-app/src/page/js/10-saving.js:380` and `web/src/page/js/10-saving.js:380`; `18-merging.js:140` (`base = … SAVED[p] ? JSON.parse(SAVED[p]) : null`), `18-merging.js:77` (`if (base === null) return … merge3({}, theirs, ours …)`); hosts answer every piece as a conflict: `main.swift:513-516`, `webstore.js:877`, `scriptorium.src.py:1496`.
**Problem:** a page that opened a one-file story has no `SAVED` texts, so the merge after the refusal compares theirs and ours against nothing.
**What goes wrong:** a new story open in two windows; A edits a scene line and deletes a paragraph and a character; B saves first (the story is split); A saves: the host refuses, the page merges with no base. A's edited line appears twice (old and new), the deleted paragraph and character come back, and fields only A changed show as false "both changed" questions. The page then saves that.
**Evidence:** `mergePiece` run in Node: original "Line one / The old second line / Line three", ours changed line 2 and deleted line 3 → `["Line one.","The old second line.","Line three.","The NEW second line."]`, 0 questions. (Before today the late save deleted the other window's pieces instead, which was worse; the port's own test only checked that both windows' new things survive.)
**Fix:** before merging a refused fresh save, fill `SAVED` from the story as this page opened it (`toPieces` of the opening story, kept at start), so the opening story is the base; add a check for doubled lines to the two-windows test.

### 2. A merge or "lost save" window ends by putting back the story as it was when the window opened (High, Likely)
**Where:** `18-merging.js:135` (`var now = toPieces(clean, true)`), `:159-163` (`finish`: `useStory(overlayPieces(now, merged))`); the same in `12-presence.js:142,156-158,167`; `13-lazy-loading.js:28-38`; `11-lost-saves.js:13` (`verifyWrites` waits only for `saving`).
**Problem:** while the window is open, texts keep loading and other merges can finish; pressing the button replaces everything with the copy taken at opening.
**What goes wrong:** (a) a chapter's text is still being read (slow on Google Drive) when a merge question opens; the read finishes; "Keep the result and save" restores a copy where that text was not loaded, it is now marked loaded, so it is saved empty (it survives only in versions/). (b) a second merge with no questions finishes while the first window is open; closing the first window undoes it, and the next save overwrites the other writer without a conflict.
**Evidence:** traced in the code; not run in a browser.
**Fix:** in `finish`, rebuild from the story as it is at that moment (`toPieces(validateData(D))`) with only the merged pieces laid over; or hold text loading, other merges and `verifyWrites` while a merge or found window is open.

### 3. Mac app: Restore follows a backup that is a shortcut and moves another story's files into the shared one (High, Confirmed)
**Where:** `mac-app/src/main.swift:1185` (`listBackups`), `:1242-1252` (`restoreNow`), `:1197`, `:1260` (whole-file backups).
**Problem:** neither the Restore list nor the restore checks for a shortcut; copying keeps the shortcut, and the following moves take the real files out of the folder it points at.
**What goes wrong:** a co-writer with write access to a shared story plants `backups/data-20991231-000000` as a shortcut to a story folder on your Mac (an absolute path); it tops your File ▸ Restore list, with that story's chapter counts; choosing it moves that story's `data.json` and pieces out of their folder and into the shared one, where the co-writer can read them. A shortcut to a `.json` file copies its content in.
**Evidence:** a Swift probe repeating `restoreNow`'s file calls: afterwards the other folder was empty and the shared story held its files.
**Fix:** leave out and refuse any backup that is a shortcut or contains one (walk it as `links()` does), and check the staged copy is not a shortcut.

### 4. Mac app: "Don't Save" while an autosave is running cuts that save in half (Medium, Likely)
**Where:** `main.swift:1163` (`whenSettled`: `case .alertSecondButtonReturn: go()`), `:958` (closing the window), `:1522` (quitting); `page/js/12-presence.js:201` (`__tlDirty` says only "changed").
**Problem:** the app asks "save?" while a save is already writing files; "Don't Save" replaces the page at once, and the save's later steps are dropped.
**What goes wrong:** autosave is writing the index, entries, texts and data.json one by one; you press ⌘W and "Don't Save": some files hold the new save and some the old (a new chapter with no entry file), and the save turn stays held for 20 seconds, so co-writers are told you are saving.
**Fix:** the page says when a save is in flight; "Don't Save" then waits for that save to end (the existing wait-for-save path) before going on.

### 5. Applying agent suggestions throws away a co-writer's changes merged in while the dialog was open (Medium, Likely)
**Where:** `20-agent-suggestions.js:189-190` (`now = toPieces(clean, false)` once, when the dialog opens), `:277` (`sugApply(now, units)`), `:284` (`D = r2.doc`); a menu Save or autosave can merge while the dialog is open (`38-connections.js:520`, `10-saving.js:345`).
**What goes wrong:** the suggestions dialog is open; an autosave meets a co-writer's save and merges it in; Apply rebuilds the story from the copy taken at opening plus the suggestions; the next save writes the old version over the co-writer's work.
**Fix:** apply onto the story as it is when Apply is pressed, or refuse with "the story changed, open the suggestions again".

### 6. Moving a chapter with ▲/▼ in Elements ▸ Chapters silently deletes an arc (Medium, Confirmed)
**Where:** `24-dialogs.js:29-33,62` (plain swap), `10-saving.js:161` (`touch` tidies spans), `02-arcs.js:20` (an overlapping arc is dropped); the arc-safe `moveChapter` (`21-editing-the-chart.js:191`) is not used.
**What goes wrong:** arcs "Part one" (A–B) and "Part two" (C–D); press ▲ on C: "Part two", its colour and description are gone, with no message.
**Evidence:** Node probe on the real functions.
**Fix:** have ▲/▼ call `moveChapter`, as the chart and the board do.

### 7. Undo or redo with a dialog or pop-up open leaves it editing a copy that is no longer the story (Medium, Confirmed by trace)
**Where:** `20-agent-suggestions.js:544-549` (⌘Z skips only when typing), `:353` (`D = snapDoc(sn)` makes new objects); the open dialogs keep the old ones (`24-dialogs.js:31,53,212,250`; `29-scene-snapshots.js:42-46,52`); a merge's `useStory` does the same.
**What goes wrong:** in Chapters…, click ▲ (focus on a button), press ⌘Z: the dialog still shows the old rows; a name typed then is never saved; in the Snapshots pop-up, Restore says "Restored" and nothing changes.
**Fix:** close any pop-up and refill open dialogs after undo, redo and merges, or ignore ⌘Z while a dialog or pop-up is open.

### 8. A name or a line of text such as "constructor" or "toString" stops every save (Medium, Confirmed)
**Where:** `02-arcs.js:295-300,311-313,320` (`names`, `pnames`, `wids` are plain objects); `17-paragraphs.js:21-22` (`q` keyed by paragraph text); `18-merging.js:232-236`, `17-paragraphs.js:163-165`.
**What goes wrong:** add a location "Constructor" or a character "valueOf" (the add dialogs accept it): every save says "duplicate or empty … name"; a scene line that is just "constructor" makes saving and undo throw with no message.
**Evidence:** Node: `validateData` with a character "constructor" → `duplicate or empty character name "constructor"`; `paraList("He said:\nconstructor")` → `a.shift is not a function`.
**Fix:** use `Object.create(null)` or `Map` for these lookups.

### 9. Website: a viewable copy of a story containing `<!--<script>` opens blank (Medium, Confirmed; still present, was 2026-12-01 #10)
**Where:** `web/src/webstore.js:511` (`.replace(/<\//g, '<\\/')`); the Mac app (`main.swift:53`), the local server and the website's own page escape every `<`.
**What goes wrong:** a scene quotes `<!--<script>`; File ▸ Export a Viewable Application Copy… on the website makes a file that opens as an empty, dead page.
**Evidence:** the same fill parsed in Chrome: the data block swallowed the page's script.
**Fix:** escape every `<` (and U+2028/2029) as the website's page does; add a check to `webstore-test.js`.

### 10. Unchecked arc and mini-icon colours still reach styles when a story opens unvalidated (Medium, Confirmed in code; still present in part, was 2026-12-08 #19)
**Where:** `02-arcs.js:40` (`if (sp.color) return sp.color;`, used in a style at `:61`), `07-marks.js:100` (`miniColOf`); the raw paths: `03-state.js:3` (`catch (e) { D = EMBEDDED; }`), `18-merging.js:186`.
**What goes wrong:** a story that fails validation (finding 8 makes that easy) opens raw; an arc colour like `#fff;cursor:url(https://…/x.png)` makes the offline Mac app fetch that address when the arc is hovered.
**Fix:** pass both through `safeColor`; when a story fails validation, open a validated copy read-only instead of the raw one.

### 11. Website: Delete gives back the save turn before a slow copy-then-remove (Medium, Likely)
**Where:** `webstore.js:1209` (`dropLock(…).then(function () { return trash(ref); })`), `:495-501` (folder on the device: `copyTree`, then `removeEntry`); Duplicate on Drive holds the 20-second turn without renewing it.
**What goes wrong:** a co-writer saves during the copy; their files reach the original after it was copied and are deleted with it; "Deleted stories" lacks their last save. (Swift and Python move in one step.)
**Fix:** keep the turn until the original is removed, leave `.saving` out of the copy, and renew the turn during long copies.

### 12. Website: the first save of a visit fails if one file fails during the folder backup, and leaves a half backup (Medium, Confirmed)
**Where:** `webstore.js:942-960` (`snapshotBackup`, no clean-up), `:1014`; Swift (`main.swift:484-494`) and Python remove the half copy and save without a backup.
**Evidence:** probe with the fake Drive: one read failing → `{"ok":false,"error":"Google Drive answered 503."}` and `backups/data-…/` left with an empty `entries/`.
**Fix:** catch inside `snapshotBackup`, remove the half copy, answer false so the save goes on.

### 13. Website: History shows nothing once one kept version is not readable text (Medium, Confirmed)
**Where:** `webstore.js:918-937` (`versions`: one failed `readText` rejects the whole list), `:905` (damaged bytes are kept as a version on purpose); Python lists such a version anyway.
**What goes wrong:** a synced file arrives damaged; you save; you open History to get the text back: it lists nothing, not even the good earlier versions.
**Fix:** catch per version and list it without its details, as Python does.

### 14. Website on Google Drive: opening or renaming a story downloads every file, one request at a time (Medium, Confirmed)
**Where:** `webstore.js:542-551` (`readWholeText` for layout 4 reads every text to fingerprint it), `:887-899`, `:483` + `:591-593` (rename reads the whole story, then ignores it for layout 4).
**Evidence:** fake Drive, a story of 102 files: 315 requests to open, 345 to rename, all in sequence.
**What goes wrong:** a story of a few hundred files takes a minute or more to open; after 20 s the page says it is taking too long; rename runs past the 20-second save turn.
**Fix:** list each piece folder once with sizes, times and Drive's SHA-256 (no downloads); in rename, check the layout first.

### 15. Website on Google Drive: the narrow permission hides files the website did not make (Medium, Likely)
**Where:** `webdrive.js:16` (`drive.file`), `:95-113`, `:152-158`; `home.html:148,395`; the front page's "Write it together" section.
**What goes wrong:** Google lets this permission see only files the website itself made or opened. Stories the Mac app writes through Google Drive for desktop, agent suggestions put into Drive by hand, and a co-writer's files look missing; the next website save makes a second file of the same name.
**Evidence:** Google's documented meaning of `drive.file`; not tried on real Drive.
**Fix:** decide what is supported and say it (a Drive story is used only from the website), or let people grant the folder through Google's Picker; correct the "together" and import wording for Drive.

### 16. Running two local servers at once logs the first one's tabs out (Medium, Confirmed by the cookie rules)
**Where:** `scriptorium.src.py:1742` (`tl=` cookie on `scriptorium.localhost`), `:1723-1728`, `:1777-1778`; web-java sets the same cookie.
**What goes wrong:** browsers keep cookies per host, not per port; opening web-java's (or a second Python run's) link replaces the first server's secret; the first tab's next save fails with "Not allowed.".
**Fix:** name the cookie per port, and make the refusal say "open the link printed in the Terminal again".

### 17. The AI guide (also in Help) sends local-server stories to the Mac app's folder (Medium, Confirmed)
**Where:** `mac-app/src/page/ai-guide.md:51`, `web/src/page/ai-guide.md:51`, both `AI-IMPORT-SKILL.md:51` ("the same `user-data` folder as the Mac app"); since the split the server uses `web/user-data/` (`scriptorium.src.py:29`). The server's start-up line (`:1889`) still says "Close the Mac app first".
**Fix:** correct line 51 in both copies and rebuild; reword the start-up line.

### 18. The website's page tests skip 15 tests, including "saves only what changed" and the merge-window fixes, though the map counts them (Medium, Confirmed)
**Where:** `web/tests/run-tests.py:786-787` (a test is skipped if any script mentions `webkit.messageHandlers`); e.g. `pieces1.js:15`, `fix_merge1.js:45`, `fix_page1.js`; the web map still points 20 page files at them.
**What goes wrong:** a change that breaks saving only what changed on the website runs those tests under `--changed`, skips them silently, and is recorded as passed. (web-java ported these scripts today: its review #28.)
**Fix:** port the scripts to work on any host (as web-java did), and print selected tests that were skipped.

### 19. No keyboard way to make a connection or move a scene to another chapter (Medium, Confirmed; still present in part, was 2026-12-01 #22)
**Where:** `38-connections.js:208-242` (links only by dragging), `:273-286` (the card's keyboard menu: "Open details", "Take off this page"); `37-scene-board.js:347-379` (`moveSceneTo` only from a drag).
**Fix:** add "Link to…" to the card's menu and "Move to chapter…" to a board card.

### 20. Text contrast below 4.5:1 on the blue buttons and some labels (Medium, Confirmed by calculation)
**Where:** `style.css:123,349,479` (white on `--s1`: 4.42 light, 3.64 dark: the Save button when there are changes, the first answer in every question), `:340,342` (search result labels on the active row: 3.34–3.90), `:385` (note links 4.06–4.42); `web/src/home.html:83` and the same in `mac-app/src/home.html` (muted grey 3.79–4.08).
**Fix:** a darker blue for filled buttons and blue text, and a darker muted grey in the light look.

### 21. Agent suggestions list: every checkbox reads "Keep this change", and ticking one throws focus to the top (Medium, Confirmed)
**Where:** `20-agent-suggestions.js:239` (`'aria-label': 'Keep this change'` hides the row's description), `:235,241-243` (each tick repaints the list).
**Fix:** drop that label (the row's text names it), and update the row in place or put focus back on it.

### 22. A first save into pieces clears the pieces when data.json cannot be read at that moment (Low, Likely; all three)
**Where:** `main.swift:227-230,513,528`; `scriptorium.src.py:1099-1103,1496`; `webstore.js:874-879`: an unreadable data.json counts as "not split".
**What goes wrong:** in a synced folder data.json is briefly missing or half-synced while another window has split the story; the late window's fresh save clears the other window's pieces (on the Mac with no before-split copy).
**Fix:** allow "fresh" only when data.json was read and is not layout 4, or when no piece folder exists; otherwise refuse with conflicts.

### 23. History and lost-save reading still follow shortcuts in versions/ (Low, Confirmed; still present, was web-java #21)
**Where:** `main.swift:250,258` (`Data(contentsOf:)`, `String(contentsOf:)`), `scriptorium.src.py:1650,1664` (`open`); lesser: `main.swift:634,715,1186,1197`; suggestion files check the set folder but not the folder above (`main.swift:426`, `scriptorium.src.py:961`).
**What goes wrong:** a planted `versions/data/…json` shortcut is read when the story opens (as a lost save) and shown locally. Saves refuse while it exists.
**Fix:** read versions with `readNoLink` / `read_bytes`, and refuse when `versions/` or its sub-folder is a shortcut.

### 24. Mac app: a folder-copy restore is not all or nothing, as its comment says (Low, Likely)
**Where:** `main.swift:1243-1253` (data.json replaced and current pieces deleted before the backup's pieces are moved in).
**Fix:** move the current pieces aside, and put everything back if any move fails.

### 25. Every save start walks all of backups/ and versions/ on the main thread (Low, Confirmed)
**Where:** `main.swift:447-456` (`links()`, from begin, dropCopy, picture, rename, duplicate); `scriptorium.src.py:725` (`story_links`).
**Evidence:** 60 folder copies and 30 versions of a 300-file story: 0.17–0.27 s per call on an SSD; the window freezes on each save and pasted picture, more in iCloud.
**Fix:** check only where a shortcut can be written or copied through; check backups/versions when they are read (3, 23).

### 26. Mac app: whole-story backups are never trimmed; small leftovers (Low, Confirmed)
**Where:** `main.swift:614-616` (`trimBackups(folders: false)` is never called), `:526` (a fixed `-before-split` name, two in one second overwrite), `:234-242` (`keepVersion` unused); Python trims and names them uniquely.
**Fix:** trim after each whole-story backup, name it uniquely, remove `keepVersion`.

### 27. Web: an unused second save path (`/api/save`, `Library.save`, the store's `save`) that tests still cover (Low, Confirmed)
**Where:** `scriptorium.src.py:1394-1464,1785-1790,1136-1145`; `page/js/00-opening.js:75,104`; `webstore.js:1100`; tests `web/tests/run-tests.py:108-110` and 12 uses.
**Problem:** the page never sends it; it takes no save turn, makes no shortcut or fingerprint check, yet several server tests check it rather than the path the page uses, and every save rule now needs a copy there.
**Fix:** remove it and move those tests to begin/write/end.

### 28. Local server: some bad input drops the connection instead of answering (Low, Confirmed by reading)
**Where:** `scriptorium.src.py:1289,1293` (`"moments": 5` in a hand-copied story empties the stories screen), `:1657`, `:1726` (a non-ASCII cookie), `:1779` (a bad Content-Length); no catch-all in `do_GET`/`do_POST`. Also no `X-Frame-Options` on its pages; `serve-web.py:42-46` turns `//privacy/` into a redirect to the host "privacy"; no test sends a foreign `Origin`.
**Fix:** skip bad stories one by one, check types, compare the cookie as bytes, a catch-all answering 500; add `X-Frame-Options: DENY`; fix the redirect; add an Origin test.

### 29. `--adopt` replaces a story without its save turn or a shortcut check (Low, Confirmed by reading)
**Where:** `scriptorium.src.py:1163-1196`.
**Fix:** take the turn (refuse when busy), refuse a story holding a shortcut, and say clearly when `--story` names no story.

### 30. Linking a passage of about 560–600 characters or more breaks the link and shows the raw markup (Low, Confirmed)
**Where:** `26-text-formatting.js:257-262` (the 560 check is made before adding a run) against the 600 limit (`:19-20`, `27-foreshadowing.js:3`).
**Fix:** cut runs so the link text stays under the limit, or refuse a longer selection with a message.

### 31. The callback editor can tie a link to its own place; the save then drops it silently (Low, Confirmed)
**Where:** `27-foreshadowing.js:107,113`; `02-arcs.js:533`. The add form refuses this; editing does not.
**Fix:** run the same check when editing and put the old value back.

### 32. Lost saves found while an earlier batch is being handled are dropped for this visit (Low, Likely)
**Where:** `12-presence.js:100` (`if (!items.length || FOUND_BUSY) return;`), callers `10-saving.js:398,461`.
**Fix:** queue them and handle them when the first batch is done.

### 33. Esc in Search (and in the side panel's comment box) also leaves the Writing Desk (Low, Confirmed)
**Where:** `35-search-everything.js:148-151`, `38-connections.js:365-370`, `32-appearances.js:652`.
**Fix:** the writing desk's Esc ignores events already handled or coming from a text box.

### 34. The Writing Desk stays on, empty, when its chapter disappears (Import a Copy, undo, deleting it) (Low, Likely)
**Where:** `35-search-everything.js:197-209`, `10-saving.js:200-202` (nothing clears writing mode).
**Fix:** leave writing mode (or move to the first scene) when its chapter is gone.

### 35. "Show entire script" recounts every word twice a second (Low, Confirmed)
**Where:** `31-view-addresses.js:289`, `30-writing-mode.js:11-14`. About 13 ms each time for 200 scenes, even while idle.
**Fix:** recount after an edit only.

### 36. Error messages disappear after 1.9 seconds (Low, Confirmed)
**Where:** `22-cast-list.js:16-21`; e.g. the ~200-character suggestion errors (`20-agent-suggestions.js:184,188,279`).
**Fix:** longer for longer messages and errors, or until clicked.

### 37. Screen reader details (Low, Confirmed)
**Where:** icon buttons named by their symbol (`page.html:44,73`: ◀ ▶ − + ⤢); search results not announced (`page.html:69`, `35-search-everything.js:101,114-121`); the picture viewer gets no focus and its image no description (`32-appearances.js:754-757`); cast rows are buttons with buttons inside (`22-cast-list.js:235,239,260-261`); the stories screen's folder messages are not announced (`home.html` reconnect messages).
**Fix:** labels, `aria-activedescendant` and `aria-selected` on search, focus and alt text in the viewer, a plain row with the name as the button, `role="status"` on the messages.

### 38. Website: a story titled "Agent suggestions" becomes the suggestions folder (Low, Confirmed)
**Where:** `webstore.js:307-310,427-429,793,496-504` (the name `agent-suggestions` is not set aside). The other versions likely the same.
**What goes wrong:** assistants then put every story's suggestions inside that story; deleting it takes them all.
**Fix:** treat `agent-suggestions` and `Deleted stories` as taken names and leave them off the list.

### 39. The stories screen's "edited …" and order ignore most saves (Low, Confirmed)
**Where:** `webstore.js:383`, `scriptorium.src.py:1284`, `main.swift:709` (the time of `data.json`, which a story in pieces rarely rewrites).
**Fix:** keep a "saved" time in `card.json`, updated at the end of a save.

### 40. Suggestion sets over the size limit are cut without a word, differently in each version (Low, Confirmed)
**Where:** `webstore.js:817` (characters, keeps adding smaller files), `scriptorium.src.py:974-977`, `main.swift:431` (bytes, stops).
**Fix:** count bytes everywhere and refuse an oversize set with a message.

### 41. Mac app: copying a story that holds a shortcut says only "could not be copied" (Low, Confirmed)
**Where:** `main.swift:745` (`lastError` not set; rename and the local server say why).
**Fix:** set the shortcut message as rename does.

### 42. Tests that can pass without proving their point (Low, Confirmed)
**Where:** Mac: the #5 stories-screen test has no positive control and does not check "Priya is saving", and any problem dialog on the stories screen is printed as a passed check (`main.swift:1290`, `run-tests.py:695-700`); the two-windows test depends on the app starting within 6 seconds (`run-tests.py:634-643`). Web: `--changed` does not run the server checks when `home.html` or the page changes (`test-map.json`); `site_server` still picks a port and never checks the server came up (`run-tests.py:801-815`); several runner checks only search the runner for its own lines.
**Fix:** record problem dialogs as their own checks, assert the message, add a story that does rename; let the script trigger the other window; map those files to `@server`; read the site server's port; test the runner's behaviour where cheap.

### 43. Docs that no longer match (Low, Confirmed)
**Where:** `handover/process/build-test-deploy.md` and `handover/process/tests.md` (pre-split commands: `app-src/build.py`, `tests/run-tests.py`, old counts); `mac-app/README.md:438`, `web/README.md:450` (an "old chart" kept in `user-data/backups/` that does not exist); `ai-guide.md:148` (side notes "up to 24,000 characters"; the limit is 100,000); `web/src/web-privacy.html:44-47` (leaves out the Google account's email and name kept in the browser, and the writer's name kept in the browser and written into story files); `web/src/home.html:147` ("unclear, It never writes").
**Fix:** rewrite the two process files for the two folders, drop the "old chart" line, correct the limit, add two rows to the privacy table, fix the sentence.

## Bigger structure (observations, not urgent)
- **One rule, three copies.** Every save rule exists in Swift, Python and the browser store, and today's ports showed how easily one copy is missed (23, 22, 9). A shared table-driven test (the same scenarios run against all three hosts) would catch drift; web-java's scenario is a start.
- **Merging is spread over state taken at different moments** (1, 2, 5, 7). A single "story as it is now" snapshot function that every window and merge uses at the moment it acts, never at opening, would remove a family of bugs.

## Done well
- Saves are staged carefully: stamps and fingerprints checked per file, data.json last, every failure path gives the turn back and says so; lazy loading never takes a failed read for empty.
- Other people's and AI agents' text is always put into the page as text (`h()`/`textContent`); exports escape every value; paste is plain text; links are limited to note and callback anchors.
- The local server is well locked down (this computer only, host and origin lists, a header that forces a preflight, HttpOnly SameSite cookie, constant-time compare, no-store, nosniff).
- The page copies in `mac-app/` and `web/` are byte-identical; the rules come from one `storage-rules.json`; both test maps cover every file.
- Today's ports are consistent across Swift, Python and the browser store (with the gaps in 1, 22 and 23).
- Google sign-in tokens stay in memory or the tab's storage, never in addresses; Google's scripts load only when Drive is used.

## Checked and dropped
About 6 duplicates merged (the viewable copy, delete's turn, "constructor" names, History through shortcuts, fresh saves with an unreadable data.json were each found by two reviewers). Not reported: the missing content security policy and local-time backup names (recorded decisions); lock-expiry races between machines (the per-file checks still protect); the app's ad-hoc signing (a local app).
