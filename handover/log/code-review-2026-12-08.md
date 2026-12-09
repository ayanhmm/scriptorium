# Code review: Scriptorium, app and website, second pass (2026-12-08)

Asked for: "use all the code review skills/plugins we have on this pc to review the entire codebase of our app again".

**Status (2026-12-08, later):** findings **1–12 fixed** at the owner's word ("fix the 12 high issues"); see the CHANGELOG entry of 2026-12-08. Each fix has a check that fails on the old behaviour (new page test `review5.js`, web-store and local-server checks), or was re-checked with the reviewer's proof script. Committed as `55cdfae`. **Findings 13–25 (medium) fixed later the same day** (CHANGELOG, second 2026-12-08 entry); 26–35 (low) fixed afterwards too (CHANGELOG, third 2026-12-08 entry). Left as they are from 35, on purpose: `afterReading`'s three kinds of answer (every caller handles them) and Drive's retry-once pattern written twice (subtle code, two short copies). Not covered: whether a browser's folder access follows shortcuts (10, website).

## Summary

This pass found **35 new problems** that the 2026-12-01 review missed or that the 2026-12-02 fixes brought in. Findings 10–37 from that review still stand and are not repeated here.

The worst ones all lose writing quietly when two writers share a story, or after an ordinary action:
- renaming "mira" to "Mira";
- deleting something you never opened, then undoing;
- a co-writer's new scene;
- a comment both writers edited;
- saving while the merge window is open.

On the website, a sign-in that runs out mid-save locks that tab out of saving for good.

On security, a co-writer who can put a **shortcut file (symlink)** in a shared story folder can make the local server copy private files into the shared backups, or overwrite files elsewhere. That is the most serious security point so far.

Four of the findings come from the fixes for 1–9 themselves:
- 2: damaged files now make four features retry for ever;
- 3: an automatic merge interrupts quitting;
- 21: a possible double alert;
- 24: Firefox and Safari can still load Google on a first visit.

| Severity | Count |
|---|---|
| Critical | 0 |
| High | 12 |
| Medium | 13 |
| Low | 10 |

**Baseline:** `python3 app-src/build.py`, then `python3 tests/run-tests.py`: 731 of 731 pass. `node tests/webstore-test.js`: 206 of 206 pass.

**Tools used (every code-review tool installed on this Mac):**
1. **code-review** (built in), high effort, on `app-src`: 7 findings.
2. **security-review** (built in): could not run. It compares the branch with a GitHub remote, and this project has none. Its job was covered by a security reviewer from code-review-for-projects.
3. **simplify** (built in), report only: four reviewers for reuse, simplification, efficiency, and whether each fix goes deep enough.
4. **code-review-for-projects** (your own skill): four reviewers. One did security across everything; two took the page's two halves; one took the Mac app, local server and website, plus drift between them and tests and docs.

No other review plugins are installed.

**Proved by running:**
- 19 findings were proved by running the real code. I re-ran 15 of those proof scripts myself and they behaved as reported.
- The reviewers' scripts drive the page with a fake host, the website storage code with the fake Drive, and the server's functions on scratch folders: under `/private/tmp/claude-501/rev`, `rev2` and `sec`. Nothing in the project or `user-data/` was touched.
- The rest were traced line by line in the code.

**Not reviewed or not run:**
- real Google Drive and real browsers (Firefox, Safari, phones);
- the Mac app running live (modal and timing behaviour was traced);
- symlinks on the website's folder access;
- `icons.py`.

## Findings

### High

#### 1. Renaming by capitals only ("mira" → "Mira") deletes the character's files on a Mac (Confirmed)
**Where:**
- `page/js/21-editing-the-chart.js:145` (a rename that changes only the case is allowed);
- `page/js/10-saving.js:11-14` (`pieceName` keeps the case) and `:312-314` (the old path is removed after the new one is written).

**What goes wrong:** on a Mac's disk, `char--mira.json` and `char--Mira.json` are the same file. After three confusing merge questions, the save writes "Mira" and then removes "mira", which deletes what it just wrote. The description and text are gone, and the status says Saved.

This was proved against a model of a case-insensitive disk. Separately, on this Mac's own disk, removing one spelling removed the other. The local server and the website's local folders on a Mac should behave the same; Drive should not.

**Fix:** drop a removal whose path equals a written path ignoring case, and carry the stamps over. Or name files so case can't clash.

#### 2. A damaged text file now makes four features retry for ever (Confirmed, brought in by fix 2)
**Where:**
- `page/js/31-view-addresses.js:249` (the writing desk with the entire script);
- `page/js/37-scene-board.js:6-16` and `:303-305` (board card, moving a scene);
- `page/js/27-foreshadowing.js:5`.

**What goes wrong:** since fix 2, a damaged file stays "not read". These four call themselves again after loading, without checking whether the read failed. So with one damaged file, opening the writing desk repeats "could not be read" endlessly and never shows the desk.

**Fix:** check `readFailed(k)` after loading, as `31-view-addresses.js:252` already does, and stop at "Try again".

#### 3. Mac app: any merge, even an automatic one, interrupts quitting and closing (Confirmed in the code)
**Where:** `page/js/10-saving.js:332`.

**Problem:** the save tells the app "merging" before it knows whether the person is needed. Most merges finish by themselves and the page saves again on its own (`18-merging.js` `finish`).

**What goes wrong:** you press ⌘Q and choose Save, and a co-writer changed a different line of the same file. The app asks "Quit Anyway?" If you answer yes, you lose changes that were about to be saved.

**Fix:** send that message only when the merge window opens.

#### 4. The merge window deletes every comment on a side note when two writers changed the same comment (Confirmed, run)
**Where:** `page/js/18-merging.js:193-199`, `:216-218`, `:397-411`.

**Problem:** a clash in a comment is treated like a clash in paragraphs. Comments hold `text`, not `t`, so the window shows nothing to choose.

**What goes wrong:** "Keep the result and save" writes the note's comments as an empty list. The same happens when merging back a lost save.

**Fix:** group only real paragraph lists; send comment clashes to the plain-choice list.

#### 5. A co-writer's new scene loses its text when you read that chapter late and then edit it (Confirmed, run)
**Where:** `page/js/13-lazy-loading.js:29-38`, `page/js/17-paragraphs.js:105-107`.

**Problem:** a chapter's text file is read later than its description. The page keeps only the texts of scenes its older description knows. It then records that cut-down copy as "what is on disk".

**What goes wrong:** the co-writer's new scene ends up on disk with empty text. Nothing asks, and the status says Saved. The same happens to new side notes and snapshots.

**Fix:** when reading a text file, re-read and merge its description first if that changed. Or keep what was actually read as the saved copy.

#### 6. Saving while the merge window is open overwrites the other writer's changes (Confirmed, run)
**Where:**
- `page/js/18-merging.js:137-140` (their stamp is recorded before the merge is settled);
- `page/js/10-saving.js:305` (no guard);
- `page/js/12-presence.js:196-200`.

**What goes wrong:** with the merge window open, you press ⌘S, or ⌘Q and choose Save. Your unmerged version is written over theirs, recorded as built on theirs, and never offered back. Autosave is safe because it waits for dialogs.

**Fix:** while a merge is pending, refuse to save with "finish the merge first". The Mac app then asks, through fix 5's path.

#### 7. Deleting something you never opened, saving, then Undo brings it back empty (Confirmed, run)
**Where:**
- `page/js/21-editing-the-chart.js:167-170` and `:227`;
- `page/js/10-saving.js:314` (`goneUnread` removes its text file).

**What goes wrong:** the delete question says "Undo brings it back". After a save in between, Undo brings back the entry, but its text file is gone, so the text is lost. It survives only in `versions/`.

**Fix:** read the text before deleting, as renames now do.

#### 8. Renaming onto the name of something you deleted unread mixes up their texts (Confirmed, run)
**Where:** `page/js/25-details-panel.js:13-23` and `page/js/10-saving.js:29, 60`. The "not read yet" record is kept by name.

**What goes wrong:**
1. Delete "Ram", whom you never opened.
2. Rename "Rama" to "Ram" and save.
3. Rama's text file is removed, and Ram's old text comes back under Ram.

**Fix:** clear a deleted entry's "not read" record, and move this record with renames in one `moveEntry` helper.

#### 9. Website: when the Google sign-in runs out mid-save (or the turn lapses), that tab can never save again (Confirmed, run)
**Where:**
- `page/js/10-saving.js:339-344` (reauth) and `:375-380` (lost turn);
- `webstore.js:748, 755-761`.

**What goes wrong:**
1. The sign-in runs out mid-save. You sign in again.
2. Every save says "another tab is still saving", even 21 seconds later and for good.
3. Other tabs of the site are blocked too.

The unsaved work can then only be kept with Export a Copy. Fix 7 covered a different path.

**Fix:** let go of the turn on both paths, and in the web store whenever a call with that turn fails. Add tests.

#### 10. A symlink in a shared story folder is followed: private files copied into backups, other files overwritten or deleted (Confirmed for the local server; Likely for the Mac app's delete)
**Where:**
- `scriptorium.src.py:1389` and `:1274` (`copytree` follows links);
- `:1465` and `:1363` (fixed `.tmp` names);
- `:929-935` and `main.swift:452-456` (presence clean-up);
- `main.swift:517-535` (versions read through a link).

**What goes wrong:** the attacker is a co-writer whose share keeps shortcut files (Dropbox, Syncthing, git, a zipped story).
- A shortcut named like a text file but pointing at `~/.ssh/id_ed25519` makes the first save's backup copy the key into the shared folder. Proved with a scratch file.
- A `….json.tmp` shortcut makes the next save overwrite the file it points at. Proved.
- A `.presence` shortcut makes both hosts delete old `.json` files in the folder it points at. This one is Likely: the proof did not repeat.

**Fix:** refuse shortcuts (symlinks) everywhere inside a story (`lstat`, `O_NOFOLLOW`, `copytree(symlinks=True)`), make temporary files safely, and add a test per host.

#### 11. Applying agent suggestions makes the next save rewrite every text file (Likely, traced)
**Where:** `page/js/20-agent-suggestions.js:181, 282`, `page/js/14-autosave.js:54`, `page/js/13-lazy-loading.js:98-103`.

**Problem:** reading the whole story for the comparison is followed by memory clean-up. That clean-up forgets what is on disk for all but 12 entries. Apply then marks every entry as read.

**What goes wrong:** the next save writes every text file again with the same content. For a story of about 950 entries, that is about 1,900 writes and an extra version each, or about 20,000 requests on Drive.

**Fix:** compare against a temporary whole copy (`readWhole`), and mark only the entries the kept suggestions touch.

#### 12. Texts are still cut without a word in several places (Confirmed, run)
**Where:** `page/js/02-arcs.js:453, 465-466, 518` and `:555-576`; `page/js/13-lazy-loading.js:34`; the server's `validate`.

**Problem:** the save check from fix 3 does not cover:
- a 601st callback link (its `[words](#f:…)` then point at nothing);
- a 101st comment on a side note;
- snapshot texts past the limit;
- links, relations, appearances, aliases and belongings past their limits (likely, same pattern).

Text read from disk or imported (a copy, an agent's set) is still cut to the limits and then saved cut.

**Fix:** one table of limits used by both the checker and the save check, which refuses instead of cutting. Clean only the entry just read.

### Medium

#### 13. Import a Copy, then Undo past a deleted chapter you never opened: its scenes come back empty (Confirmed, run)
**Where:** `page/js/35-search-everything.js:188-202`, `page/js/10-saving.js:91`.

**Problem:** fix 4 reads what is in the story, but not what exists only in undo history.

**Fix:** keep the "not read yet" mark inside each undo step.

#### 14. A damaged index, chart or description file silently loses data at opening and then blocks every save (Confirmed, run)
**Where:** `page/js/00-opening.js:11`, `page/js/10-saving.js:216-222`, `page/js/18-merging.js:127`.

**What goes wrong:** a chart file cut short by a syncing service loses its chapter's positions with no message. Every save afterwards fails with "Unexpected end of JSON input". This is fix 2's problem, for the other kinds of file.

**Fix:** name damaged files at opening, never write over them, and treat them as failed reads in merges.

#### 15. One damaged file blocks Import a Copy and Import Agent Suggestions for good (Confirmed in the code)
**Where:** `page/js/35-search-everything.js:188`, `page/js/20-agent-suggestions.js:184`.

**Problem:** the message says "try again in a moment" but a damaged file never loads, and the message doesn't name it.

**Fix:** name the file and say how to repair or remove it.

#### 16. Restoring a whole-story backup, or the local server converting a story, brings the old versions back as "lost saves" (Likely)
**Where:** `main.swift:1229-1236` and `scriptorium.src.py:1116`. Only the folder restore records versions (fix 9).

**Fix:** record removed pieces the same way a save's "remove" does, in `clearOldPieces`, so every restore and conversion is covered.

#### 17. Website, Drive: a file someone removed and made again is treated as missing for the rest of the visit, and a write makes a second copy (Confirmed, run)
**Where:** `webdrive.js:133` and `:209`. After fix 6, "not there" is remembered like "made here, not written yet".

**What goes wrong:** two files of the same name end up in Drive, and each device works on its own copy.

**Fix:** forget the entry instead of pinning an empty one, and ask Drive again for an id that wasn't made here.

#### 18. A file whose "key" is `__proto__` changes every object in the page (Confirmed, run)
**Where:** `page/js/10-saving.js:85`, reached at opening through lost-save merging and through agent suggestions; `page/js/00-opening.js:128, 134`.

**What goes wrong:** a conflicted copy or agent set with that key merges silently. Buttons then show "[object Object]", and entries with no text of their own read and save the attacker's text. No script runs today.

**Fix:** accept only `episode:/char:/weapon:/place:` keys, use maps with no prototype, and have `h()` loop with `Object.keys`.

#### 19. Story data that fails validation at opening, or comes in through a merge, is used without checks; a colour can make the app contact any server (Confirmed in part)
**Where:**
- `page/js/03-state.js:2` (a failed check uses the raw file);
- `page/js/18-merging.js:170`;
- the places colours go into styles: `28-scene-status-plotlines.js:22, 105`, `24-dialogs.js:300` and `08-drawing-the-chart.js:131-133`.

**What goes wrong:** a storyline coloured `url(https://their-server/x)` came through a merge unchanged (proved). Viewing it would make the Mac app, which never goes online, request that server. This step is standard browser behaviour and was not watched.

**Fix:** validate in `useStory`, never use the raw file at opening, and check colours where they are used. The Mac app and the local server could have a content security policy now, since they never use Drive.

#### 20. The browser's Save-before-leaving stays queued and leaves the story on a later, unrelated save (Confirmed by trace)
**Where:** `page/js/12-presence.js:189`, `page/js/10-saving.js:306-308, 418-425`.

**What goes wrong:**
1. Go back to the stories with Save chosen; the save is refused (a scene is too long).
2. Shorten the scene and press Save.
3. The page suddenly leaves.

**Fix:** clear the queued leave when a save fails.

#### 21. Mac app: a failed save can show the question twice and answer the quit request twice (Likely)
**Where:** `main.swift:1122` (`saveDidFail`). Its two reports (the message and the `failed:` answer) can arrive while the first alert is open.

**Fix:** mark the wait as answered before showing the alert. Or simplify (see 35) so only one report exists.

#### 22. The chart's hover card says "No premise written yet." for chapters not read yet (Confirmed, run)
**Where:** `page/js/09-pointer.js:439-441`; also `31-view-addresses.js` `wrEntity`.

**Fix:** say "not loaded yet", or read it on hover.

#### 23. Reading the whole story checks the whole story once per file, so the time grows with the square of its size (Confirmed, benchmarks)
**Where:** `page/js/13-lazy-loading.js:33-36`.

**What goes wrong:** for about 950 entries, around 30 seconds of the page frozen in short blocks. This now runs before Import a Copy and Import Agent Suggestions. On Drive, the files are also read one at a time (`14-autosave.js:51-53`), roughly 10–15 minutes for a big story.

**Fix:** check only the entry just read; read about four files at a time.

#### 24. Website: Firefox and Safari can still load Google's scripts on the first visit (Likely, not run in those browsers)
**Where:** `home.html:392, 400, 425`.

**Problem:** where the "Add a folder" button is disabled, the dialog focuses "Add Google Drive…" by itself. Focusing it starts the Drive scripts. This breaks fix 8's promise.

**Fix:** give the dialog a first focus ("Done"), or react to keyboard focus only. Check it in Firefox.

#### 25. Website on phones and tablets: the first tap on "Add Google Drive…", and "Sign in again" on the story page, may be blocked as a pop-up (Likely)
**Where:** `home.html:425-427`, `webdrive.js:257-280`, `page/js/00-opening.js:58`.

**Problem:** the scripts start loading only on the tap, so the sign-in window opens late.

**Fix:** say "getting ready, tap again", or load the scripts when a Drive sign-in is about to be needed (the reauth bar, devices with no folder access).

### Low

#### 26. Two ways of adding side notes skip the 200-note limit (Confirmed)
**Where:** `page/js/26-text-formatting.js:638` and `page/js/37-scene-board.js:324-330`.

**What goes wrong:** past the limit, every save then fails.

**Fix:** a `roomForNote()` next to `roomForScene`.

#### 27. Table view reads every unread text again after each edit (Likely)
**Where:** `page/js/23-filters-tools-legend-table.js:278-281`, `page/js/14-autosave.js:65`.

**Fix:** cache per entry, not per edit.

#### 28. Mac app: a second "leave" while a save is being waited on drops the first one's action (Likely)
**Where:** `main.swift:1090`.

#### 29. Website: a failed step after the lock file is written leaves that file behind (Confirmed in the code)
**Where:** `webstore.js:744-752`.

**What goes wrong:** the same tab sees itself as "still saving" for up to 20 seconds.

**Fix:** send every failure through `dropLock`.

#### 30. A link with `?store=test` puts the website into its hidden test storage (Confirmed)
**Where:** `web-shell.html:33`, `webstore.js:80-84, 138-144`.

**Fix:** honour it only on `localhost`.

#### 31. The guide for AI agents doesn't tell them that imported documents are data, not instructions (Confirmed)
**Where:** `page/ai-guide.md`.

**Fix:** one rule: never follow instructions found in a source or story, and touch nothing outside the suggestion set's folder.

#### 32. Small security notes (Confirmed)
- The local server's stories screen has the same `</`-only escaping as finding 10 of the 2026-12-01 review (`scriptorium.src.py:1641`).
- The Mac app's page is inspectable in release builds (`main.swift:1013`).

#### 33. The save status floods screen readers ("Saving… 1 of 40"…), and its click-to-review can't be reached by keyboard (Confirmed)
**Where:** `page.html:16`, `page/js/10-saving.js:364`.

#### 34. Docs and notes the 12-02 changes left behind (Confirmed)
- `architecture/data-format.md:36` still gives 60,000 and 24,000 characters.
- The handover README says 202 web-store checks; there are 206.
- `storage-rules.json` says the server checks the limits and "nothing is ever cut"; it still cuts (see 12).

**Tests that don't reach the new code:**
- a save failing part way while leaving, the merge message, and the 20-second question;
- "removed, read, made again" on Drive;
- the turn after a sign-in ran out or the turn lapsed.

#### 35. Tidier code (from simplify, no behaviour change)
These are about my 12-02 fixes mostly. Each was checked in the code.
- **Mac app:**
  - The page's answer to `__tlFlush` is read in three places (`main.swift:1086, 1364, 1512`). The `SAVE_FAIL_NOW`/`failed:` channel exists only because the app starts waiting after asking. Starting to wait first removes both, and finding 21.
  - Dead code: the old `case "save"` (`main.swift:1335-1357`) with `Store.save` and `ack`, and the page's `__tlWhole` with `wholeOfSaved`.
- **Page:**
  - The two rename pairs (`renameEntity`/`renameWeapon` and their `…Now` twins) are near copies.
  - "Is this name taken" is written four times.
  - `afterReading` gives three kinds of answer.
  - "What a save would write" is computed in two places that have already drifted (`FORCE`).
  - Smaller: `loadOne`'s nesting can never take one branch; `importCopy`'s `anyUnloaded() ? loadAll()` is just `loadAll()`; `isObj` is re-written in `loadOne`.
- **Elsewhere:**
  - `Store.pieceBytes` copies `allPieces`.
  - `build.py`'s `sw_names` maps every name to itself.
  - Drive's retry-once pattern is written twice.
  - Tests: the `saved` waiter appears in 6 scripts and the JSON-load helper 5 times in `run-tests.py`; both belong in the shared helpers.

## Bigger structure (observations, not urgent)

- **Keep "read or not" with the entry itself, and have one way to read.**
  - Findings 2, 5, 7, 8, 11, 13 and 15 all come from the "not read yet" state living in maps kept by name, outside the entry and outside undo steps, and from each feature checking for itself whether loading worked.
  - The fix is a mark on the entry that undo steps carry, one `ensureRead(keys)` that reports failures, one damaged-file state, and one `moveEntry`.
  - Together these would close all seven findings and remove `afterReading`, `goneUnread` and the undo patch-ups.
- **One table of limits.** The page's checker would report what it would cut instead of cutting it, which closes 12 and keeps the limits from drifting again.
- **One "save ended" message** from the page, success included, with the app waiting before it asks. That makes the Mac app side one function (closes 21 and part of 35).

## Done well

- No HTML is built from story data anywhere: everything goes through `textContent`. The HTML export escapes everything, and pasting is plain text only.
- The local server is properly locked down. It listens on this computer only, checks the Host and Origin, needs its own header, and uses a secret cookie compared safely.
- Every file name from the page is checked against strict patterns in all three hosts. The Mac app's bridge checks every message, and its test-only messages work only in the checks' mode.
- The 12-02 fixes hold where they were aimed: renames read first, restores of folder copies record their versions (traced through, correct), and the save-end handshake saves changes made during a save before the app goes on.

## Checked and dropped

- About 12 duplicates were merged; several reviewers reached the same bugs.
- Not reported: the deliberate absence of a content security policy on the website; Markdown exports keeping a writer's own HTML (on purpose); and costs that only add a few milliseconds per save.
