# Code review: Scriptorium, app and website (2026-12-01)

Done with the new **code-review-for-projects** skill (`~/.claude/skills/code-review-for-projects/`).

**Status (2026-12-02):** findings **1–9 fixed** at the owner's word ("Fix 1–9 first"); see the CHANGELOG entry of 2026-12-02. Finding 9 turned out real (its new test fails without the fix), so it counts as Confirmed. Fixing 5 also found a race in the first attempt (the page's "save failed" could arrive before the app started waiting); the fix answers it from `__tlFlush` too. Findings 10–37 checked and fixed on 2026-12-08 (the CHANGELOG's entry "The 2026-12-01 review's findings 10–37"); 19 had already been fixed that day.

## Summary

Scriptorium is in good shape on the things that are hardest to get right. There is no way for story text to run as code in the page. The local server is properly locked down. Every file name is checked, and files are written whole or not at all, with every version kept. The risks sit in a few paths that **quietly lose writing**:

- renaming a character whose text was never opened;
- a damaged text file;
- texts longer than the hidden limits;
- undo after Import a Copy;
- the Mac app quitting 20 seconds after "Save" whether or not the save worked.

On the website, Google Drive can get stuck until the page is reloaded. Its sign-in script also loads earlier than the privacy page promises.

None of this has been reported as happening to a real story. These are paths that the existing 704 checks do not cover.

| Severity | Count |
|---|---|
| Critical | 1 |
| High | 8 |
| Medium | 16 |
| Low | 12 |

**Baseline:**
- `python3 app-src/build.py`: OK.
- `python3 tests/run-tests.py`: 704 of 704 pass.
- `node tests/webstore-test.js`: 202 of 202 pass.

**Reviewed:** every hand-written file in `app-src/` (page parts 00–39, style.css, main.swift, scriptorium.src.py, serve-web.py, webstore.js, webdrive.js, home.html, web-* pages, build.py, deploy-web.sh), the built `web/` folder, the tests, and the README and changelog. Five parallel reviewers covered:
1. page core;
2. page UI;
3. Mac app and local server;
4. website, Drive and build;
5. differences between the three versions, plus the tests.

**Not reviewed:**
- Real Google Drive behaviour; only the fake one was used.
- Behaviour that needs the running Mac app, such as timing.
- `icons.py`.
- The real story, which is private.

**Proved by running:**
- The `<!--<script>` page break (finding 10), in a real browser parser.
- The rename lost save (finding 12), on the website engine.
- The 60,000-character cut (finding 3), the merge order (15), the scene-detail no-op (16) and the long non-Latin name (18), each by running the real page functions in Node.
- The stuck Drive cache and the never-released tab lock (findings 6 and 7), by running the real web store against the fake Drive.
- The contrast ratios (finding 24), calculated with the WCAG formula.

Everything else was checked line by line in the code.

## Findings

### Critical

#### 1. Renaming a character or belonging whose text was never opened deletes that text on the next save (Confirmed)
**Where:**
- `page/js/21-editing-the-chart.js:126-144` (`renameEntity`) and `:219-231` (`renameWeapon`);
- `page/js/25-details-panel.js:13-22` (`moveDetails`);
- `page/js/10-saving.js:29-31, 296-299`.

**Problem:** a rename moves the entry to its new name, but the record of whether its text has been read stays under the old name. The text itself is not loaded first.

**What goes wrong:**
1. Open a story kept in pieces; texts load only when needed.
2. In the Cast list, rename Mira to Mirabel without opening Mira's details.
3. Press Save.

Then:
- `bodies/char--Mira.json` is removed and Mirabel's text is empty.
- Undo after the save does not bring it back.
- Review Unsaved Changes doesn't list the removal.

The text survives only in `versions/bodies/char--Mira/`, which History for "Mirabel" doesn't show.

**Fix:** make the rename load the old text first (`loadPieces([oldKey], true)`), then move it. Make Review Unsaved Changes use the same list of removals as the save. Add a test.

### High

#### 2. A text file that can be read but isn't valid JSON is shown as empty and then written over (Confirmed)
**Where:** `page/js/13-lazy-loading.js:14-19, 41`.

**Problem:** the "not read yet" marker is removed before the file is parsed. A parse failure then counts as "nothing on disk".

**What goes wrong:** a syncing service leaves `bodies/…json` truncated. The chapter opens empty with no warning, and the next save writes the empty text over the file. The stamp and fingerprint checks both pass.

**Fix:** treat a parse failure like a failed read. Keep it unread, show "could not be read", and remove the marker only after a successful parse.

#### 3. Long texts are silently cut when saved (Confirmed, run)
**Where:**
- the limits: `page/js/02-arcs.js:438, 441, 456-459` (60 scenes per chapter, 60,000 characters per scene and text, 200 notes, 24,000 characters per note);
- the save writes the cut copy: `page/js/10-saving.js:290-292`;
- nothing in the editors limits or warns.

**What goes wrong:** paste a 12,000-word chapter into one scene and save. The screen shows it all and says Saved. On disk it stops at 60,000 characters, and the next open loses the end. The same happens to a 61st scene or a 201st note.

**Fix:** never cut silently. Either raise the limits toward the file limit (12 MB), or refuse at entry with a clear message and a counter. Make the save refuse, with a message, when it would cut text.

#### 4. Import a Copy, then Undo, then Save empties the scenes of chapters never opened (Confirmed by trace)
**Where:**
- `page/js/35-search-everything.js:183-189` (import resets the record of what was read);
- `page/js/20-agent-suggestions.js:335-345` (`restore`);
- `page/js/10-saving.js:91-92`.

**What goes wrong:**
1. Open a story kept in pieces and read only chapter 1.
2. Import a Copy, then press ⌘Z. The dialog promises that Undo brings your version back.
3. Save.

Every unread chapter's text file is rewritten empty.

The same mechanism hits Apply in Import Agent Suggestions (`20-agent-suggestions.js:280`). If one read failed during "load everything", that entry is marked as read with no text, and the agent's version is ticked by default.

**Fix:**
- Keep the old read-records so undo restores them, or load the whole story first.
- Never mark an entry as read when its text isn't there.
- Refuse Apply while any text is still unread.

#### 5. Mac app: choosing "Save" on quit, close or restore can still lose the changes (Confirmed by trace)
**Where:**
- `main.swift:1436-1451` (quit) and `main.swift:1060-1069` (`saveThen`: close, Home, Reload, Restore), each with a 20-second timer;
- `page/js/10-saving.js:310` (`stop` tells the app nothing).

**Problem:** the app only learns that a save finished when it succeeds. If the save fails, or stops for a merge, or takes more than 20 s, the app quits or closes anyway.

**What goes wrong:** press ⌘Q and choose Save. A co-writer changed the same lines, so the merge window opens. Twenty seconds later the app quits and the edits are gone.

**Fix:** the page tells the app how every save ended. On failure the app asks "Cancel / Quit Anyway", as the older save path already does. While the page is still merging, ask instead of quitting.

#### 6. Website, Google Drive: remembered file ids go stale, so saves fail until reload (Confirmed, run)
**Where:**
- `webdrive.js:117-121` (`_find`), `:107`, `:199-200`, `:218`;
- callers at `webstore.js:648, 692`.

**What goes wrong:**
- Two devices share a Drive story, and device B is saving while A opens it. A remembers B's lock file. B finishes and deletes the lock. Every later Save on A fails with "cannot be found any more" until the page is reloaded.
- If B removes a text file and makes it again, A reads it as missing. A's next write goes to the old, deleted file.

**Fix:** when Drive answers "not found" or "trashed", forget that id, list the folder again and retry once. Re-list entries older than a few seconds, at least for the lock.

#### 7. Website: one failed step while taking the save turn blocks saving in that tab until reload (Confirmed, run)
**Where:** `webstore.js:732-753` (`takeLock`).

**Problem:** the browser's tab lock is released only on the "busy" path. Any error (a Drive hiccup, an expired sign-in) leaves it held.

**What goes wrong:** after one network blip, every Save says "another tab is saving", even after signing in again.

**Fix:** add `.catch(function (e) { release(); throw e; })` after the tab lock is taken.

#### 8. Website: Google's sign-in script loads before you ask for Drive, against the privacy page (Confirmed)
**Where:**
- `home.html:395` (`prepareDrive()` when the folders dialog opens), which on a first visit opens by itself (`:403-411`);
- the promise: `web-privacy.html:56`.

**What goes wrong:** a new visitor who only ever uses a folder on their computer still contacts Google. The privacy page says Google's scripts are contacted "only after you ask to use Drive".

**Fix:** load it only when the pointer or focus reaches "Add Google Drive…", or change the privacy text.

#### 9. Mac app: restoring a folder backup brings the newer edits back as "lost saves" (Likely)
**Where:** `main.swift:1156-1164` (restore), `main.swift:304-318`, `page/js/12-presence.js:94-97, 140-165`.

**Problem:** the restored files are put back without being recorded as built on the versions they replace. The newest version then looks like a save nobody merged.

**What goes wrong:** pieces are saved V1, V2, V3, and the backup is V1. After Restore, the page says "Found a save … merged back in", and the V2→V3 changes are merged back. With autosave on, the restore is partly undone without asking.

**Fix:** record each restored file as a new version whose parents include the file it replaced (a write does this already). Prove it first with one page test.

### Medium

#### 10. Story text containing `<!--<script>` stops the story opening in the Mac app and the local server (Confirmed in a real browser)
**Where:** `main.swift:52-55` and `scriptorium.src.py:555` escape only `</`. The website's `safe()` (`web-shell.html:77`) escapes every `<` and is fine.

**What goes wrong:** that literal text in any scene or note (typed, imported, or from an agent) makes the data block swallow the rest of the page. In the test page, the block grew from about 45 to 358 characters and the page's script never ran. The story won't open, and viewable copies are broken too. No one else's code runs; it only breaks the page.

**Fix:** escape every `<` as `<` (and U+2028/2029) in both, as `safe()` does. Add a test with this text.

#### 11. Mac app: Restore deletes the story first and copies back file by file, without taking the save turn (Confirmed by trace)
**Where:** `main.swift:1156-1164`.

**What goes wrong:** if a copy fails part way (a full disk, or an iCloud backup that isn't downloaded), the story is left with no `data.json`. It then disappears from the stories screen. A browser save running at the same moment causes the same failure.

**Fix:** copy into a temporary folder, take the save turn, then swap the folders. On error, put the before-restore copy back.

#### 12. Renaming from the stories screen leaves the old `data.json` as a "lost save", in all three versions (Confirmed on the website engine)
**Where:** `main.swift:736-749`, `scriptorium.src.py:1276-1294`, `webstore.js:432-456`.

**What goes wrong:** save twice, then rename. The next open finds the last save as lost and merges it back, which can bring back the old title or ask which title to keep.

**Fix:** the rename records the new `data.json` as built on the old one, as a normal write does.

#### 13. The three versions disagree about which story folder names are allowed (Confirmed)
**Where:**
- `main.swift:651` (`isStory`): allows any name without `/`.
- `scriptorium.src.py:1120` (`FOLDER_OK`): refuses Devanagari, because its vowel signs are not word characters.
- `webstore.js:13`: refuses `the owner's story`, `Story (old)`, `Part 1, draft` and `_drafts`.

**What goes wrong:**
- A folder renamed in Finder to `रामायण` or `Story (old)` opens in the Mac app, but is missing from the local server, the website, or both.
- `tests/run-tests.py:910` and the 2026-11-30 changelog say "as in the Mac app", which isn't true.

**Fix:** decide one rule, put it in `storage-rules.json`, and test the same names in all three.

#### 14. Website reads a damaged (non-UTF-8) file as garbled text; the Mac app and server refuse it (Confirmed)
**Where:** `webstore.js:231` (`readText` uses `f.text()`), used by read, readCopy, allPieces and keepUnlogged.

**What goes wrong:** on the website, the damaged file opens with replacement characters. Saving writes over it, and the copy kept beforehand is the garbled text, not the original bytes.

**Fix:** decode with `new TextDecoder('utf-8', { fatal: true })`, answer the same error as the other two, keep the raw bytes, and add the same test.

#### 15. Merging silently undoes the other writer's reordering (Confirmed, run)
**Where:** `page/js/18-merging.js:27-40` (`mergeList`), used for chapters, places, scenes and paragraphs.

**What goes wrong:** writer A moves chapter 9 to position 2. Writer B's save hits a conflict on chapters and merges. Chapter 9 goes back, with no question asked.

**Fix:** if you didn't reorder, take their order. If both of you reordered, ask about the order.

#### 16. A brought-back lost save that changed only scene details is applied but not marked unsaved (Confirmed, run)
**Where:** `page/js/12-presence.js:151, 157-160` (`bodyUp` used on `entries/` files).

**What goes wrong:** the change is in the story, but the Save button stays off and closing doesn't warn. On Drive it is not offered again.

**Fix:** compare through `bodyUp` only for `bodies/` files.

#### 17. Export a Copy, compile, story bible and search silently leave out texts that failed to load (Confirmed by trace)
**Where:** `page/js/14-autosave.js:70-77` (`readWhole`). Callers: `35-search-everything.js:122, 165, 172`, `34-story-bible-and-script-export.js:218, 306`, `23-filters-tools-legend-table.js:280`, `38-connections.js:567`.

**What goes wrong:** on Drive with an expired sign-in, Export a Copy writes a "backup" whose unopened chapters are empty, and nothing says so.

**Fix:** if any read failed, stop and say "N chapters could not be read; nothing was exported".

#### 18. A long non-Latin character or belonging name makes every save fail (Confirmed, run)
**Where:**
- `page/js/10-saving.js:11-14` (`pieceName` percent-encodes);
- `storage-rules.json` `piecePath` (at most 200 characters);
- the rename and add checks only count up to 60 characters.

**What goes wrong:** "गंगापुत्र भीष्म पितामह जी" (25 characters) becomes a 226-character file name. Every save then stops half done with "That is not a story file."

**Fix:** check the file name when adding or renaming, or name long ids by a short hash (the file already stores its own key).

#### 19. A text that can't be read makes four features retry forever (Confirmed by trace)
**Where:**
- `page/js/31-view-addresses.js:249` (Entire script);
- `page/js/37-scene-board.js:6-16, 303-305`;
- `page/js/27-foreshadowing.js:5`.

**What goes wrong:** with one damaged file, or Drive offline, opening the writing desk or a board card loops on "Part of the story could not be read" toasts.

**Fix:** after loading, check `readFailed(k)` and stop at the "Try again" state, as `31-view-addresses.js:252` already does.

#### 20. The chart freezes for seconds on hover in one-column-per-scene views (Confirmed, benchmark)
**Where:** `page/js/08-drawing-the-chart.js:103-118`. It re-reads every cell once per column, and runs on every hover fan-out (`09-pointer.js:128, 158`).

**What goes wrong:** with 600 scene columns and 40 rows, each redraw takes about 3.7 s.

**Fix:** go through the cells once, grouped by column.

#### 21. The website's File, Elements and View menus and the pop-ups can't really be used from the keyboard (Confirmed)
**Where:** `page/js/22-cast-list.js:58-70` (`openPop`), `31-view-addresses.js:39-123`.

**Problem:**
- Focus stays on the button.
- There are no arrow keys.
- There is no `aria-expanded`.
- The menu is placed at the end of the page.

On the website these menus are the only way to Export, Import, Compile and Rename.

**Fix:** focus the first item, move between items with the arrow keys, and return focus to the button on close.

#### 22. The scene board, Connections and table rows are mouse-only (Confirmed)
**Where:**
- `37-scene-board.js:34, 39, 167, 192, 196`;
- `38-connections.js:179-245`;
- `23-filters-tools-legend-table.js:340, 354`;
- `22-cast-list.js:251-252`.

**Fix:** use real buttons (or `tabindex` plus Enter/Space). On Connections, add an "Add a link…" button with two pickers.

#### 23. Stories screen: the story card is one big button holding three buttons, and its actions never show on touch screens (Confirmed)
**Where:** `home.html:279, 285-296, 33-34`.

**What goes wrong:**
- Screen readers may not reach Rename, Duplicate and Delete.
- On a phone, tapping the card opens the story, so the actions never appear.

**Fix:** make the card a plain container with an open button. Add `@media (hover: none) { .card .acts { opacity: 1; } }`.

#### 24. Grey hint and status text is too faint in light mode (Confirmed, calculated)
**Where:** `page/style.css:5, 15, 24` (`--text-muted: #898781` in both themes), and `:76` (`#c2410c`).

**Problem:**
- The muted grey is 3.41:1 on the light page and 4.11:1 on dark cards. Text needs 4.5:1. This colour carries "Unsaved changes", hints and counts.
- The removal colour in suggestions is 3.36:1 in dark mode.

**Fix:** use about `#6f6d68` in light mode and a slightly lighter grey in dark mode. Make the removal colour a theme colour.

#### 25. The README and help still promise old behaviour (Confirmed)
**Where:**
- `README.md:37, 53` say the last save wins and nothing checks for changes made elsewhere.
- `README.md:21` says cards show character and scene counts.
- `README.md:408, 410` and the `main.swift:1126` alert describe backups as one whole file each and give old menu names.
- `page.html:14` gives a tooltip shortcut ⇧⌘O that no longer exists.
- `data-format.md:22` says the newest 60 backups in total (it is now 60 of each kind).

**Fix:** update these to match today's behaviour.

### Low

#### 26. Versions and backups are named in local time, so trimming can drop the wrong ones across time zones (Likely)
**Where:** `scriptorium.src.py:586-605`, `main.swift:75-89`.

**What goes wrong:** writers in India and California share a folder. Once a file has more than 30 versions, the Californian's newest versions sort as older and are trimmed first.

**Fix:** name new ones in UTC, or trim by the recorded time.

#### 27. Local server: a folder backup that fails part way is left behind and offered by Restore (Confirmed)
**Where:** `scriptorium.src.py:1375-1389`. The Mac app (`main.swift:445-449`) removes a failed one.

**Fix:** on error, remove the partial folder.

#### 28. Mac app: Duplicate of a story kept in pieces shows "0 chapters" on its card (Confirmed)
**Where:** `main.swift:726`. The server and website use the original card, and no test checks the copy's chapter count.

#### 29. Local server: History fails on a kept version that isn't UTF-8 (Confirmed)
**Where:** `scriptorium.src.py:1555-1562` catches `OSError` but not `UnicodeDecodeError`.

**Fix:** catch both and answer nothing, as the Mac app does.

#### 30. Size limits are counted differently, and no test really reaches them (Confirmed)
**Where:** `webstore.js:979, 1055` count UTF-16 characters; `scriptorium.src.py:1307, 1318` count characters; the rest count bytes.

**Problem:** the web tests at `webstore-test.js:153-154` are refused for a different reason (an old message format), so they don't test the limit.

**Fix:** count UTF-8 bytes everywhere, and send real oversized files in the tests.

#### 31. Lost saves reported during an interrupted save are forgotten (Confirmed by trace)
**Where:** `page/js/10-saving.js:329, 359-391`. Only the success path hands them on.

**Fix:** hand them to `handleFound` on every way out.

#### 32. Website: "Sign in again" doesn't check that the same Google account was chosen (Confirmed by code)
**Where:** `webdrive.js:255`, `webstore.js:218-223, 380-383`, `home.html:371`.

**What goes wrong:** picking another account leaves the row "folder not found", with no Reconnect button.

**Fix:** after signing in, check the account's address and say which one to choose.

#### 33. Website, Drive: failed "create" requests are retried, which can make two files of one name (Likely)
**Where:** `webdrive.js:68`. A POST is retried on 5xx.

**Fix:** retry a create only on rate limits. On 5xx, look for the file first.

#### 34. The website build never empties `web/`, so an old sample story is published (Confirmed)
**Where:** `build.py:326-331`, `deploy-web.sh:8`. `web/_fixture-order.json` (a test sample from 2026-11-20) is uploaded by every deploy.

**Fix:** build into an empty folder.

#### 35. Some tests don't test what their names say (Confirmed)
**Where:**
- `webstore-test.js:135-137`: "there is no check for a change made elsewhere…" passes whatever the stamp check does.
- `run-tests.py:910`: see finding 13.
- `run-tests.py:958-961`: these checks only search the page's source text.

**Fix:** rename them, or drive the real page.

#### 36. Two smaller differences between the versions (Confirmed)
- History order: the website sorts by "time + name" joined together, so a version with no time lists first; elsewhere it lists last (`webstore.js:889`).
- A lock file that can't be read: the Mac app and server wait 20 s, but the website overwrites it at once (`webstore.js:736-738`).

#### 37. Leftovers (Confirmed)
- `window.__tlWhole` (`12-presence.js:202-206`) is never called, and its comment says the opposite.
- `window.__tlTest` (`38-connections.js:530`) ships in the real page.
- `handleFound`/`mergeFound` live in `12-presence.js`, and `loadPieces`/`readWhole` in `14-autosave.js`, not in the files their names suggest; `frontend.md` points to the wrong place.

## Bigger structure (observations, not urgent)

- **Lazy loading is the common cause of findings 1, 2, 4, 17 and 19.** Several features each decide on their own whether an entry's text is "read". One small set of helpers would close most of these at once:
  - `ensureLoaded(keys)`, which rejects on any failed read;
  - `isUnread(k)`;
  - `moveEntry(oldKey, newKey)`, which carries the read-state, the cache and the file path together.
- **Save outcome to the host:** one "save ended {ok, why}" message from the page would let all three hosts behave correctly on quit and close (finding 5).

## Done well

- No HTML injection anywhere: all story, suggestion and folder text goes through `textContent` or `h()`, colours are checked against a pattern, and the HTML export escapes everything.
- The local server is properly defended:
  - it listens only on 127.0.0.1;
  - it checks the Host header and the Origin;
  - it requires a custom header that forces a CORS preflight it never answers;
  - it uses an HttpOnly, SameSite=Strict secret cookie, compared in constant time.
- Every file name from the page is checked against strict patterns, and no `..` gets through.
- Files are written whole or not at all, every version is kept, the save lock has a lease, and stamps and fingerprints are checked before every write.
- The shared storage rules are written into all three versions from one file, with a test.
- Agent suggestions are careful: removals and rewrites start unticked, and Apply is one undoable, unsaved change.
- Drive uses only the narrow `drive.file` permission, and the token is kept out of URLs.

## Checked and dropped

- About 10 candidate points were dropped or merged: duplicates between reviewers (the 60,000-character cut, the export gap, `<!--<script>`, folder names), and the missing Content-Security-Policy, which is recorded as deliberate until Drive sign-in is tested live.
- The unpinned `npx wrangler` version in `deploy-web.sh` was noted only.
