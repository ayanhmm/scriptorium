# Which test covers which fix (2026-12-08)

Asked for: "for all the last 50 or so fixes, whatever is not tested test that". These are the 9 fixes of 2026-12-02 (from the 2026-12-01 review) and the 35 of 2026-12-08 (`code-review-2026-12-08.md`).

**How the new tests were proved:**
- Every new test was run with its fix undone (`app-src` backed up, the old behaviour put back by hand, the tests run, then the folder restored and compared with `diff -r`), and it failed.
- The exceptions are marked below.

**Where tests live:** page tests are `tests/scripts/*.js` run in the Mac app; the website store is `tests/webstore-test.js`; the local server and source checks are in `tests/run-tests.py` (`link_checks`, `web_checks`).

## Fixes of 2026-12-02 (2026-12-01 review, 1–9)

| # | Fix | Test |
|---|---|---|
| 1 | Rename reads an unread entry first | `review2.js` |
| 2 | A damaged text stays unread | `review2.js` |
| 3 | Long texts never cut | `review2.js`, `review5.js` |
| 4 | Import a Copy reads all first | `review3.js` |
| 5 | Mac: no going on after 20 s; asks on failure | `review4.js` (failed before it started), `review7.js` (failed part way), `fix_page1.js` (reported once) |
| 6 | Drive: stale ids looked for again | `webstore-test.js` |
| 7 | Tab turn released when taking it fails | `webstore-test.js` |
| 8 | Google's script only when Drive is reached for | `web_checks` (the folders window: Done first; preload only with a Drive folder or on reaching for the button); checked by hand once |
| 9 | Folder restore records versions | `restore_folder1/2.js` |

## Fixes of 2026-12-08: high (1–12)

| # | Fix | Test |
|---|---|---|
| 1 | Rename by capitals only | `review5.js` |
| 2 | No endless retrying on a damaged text | `fix_damaged1.js` (writing desk with the entire script) |
| 3 | Automatic merge does not stop leaving | `fix_merge1/2.js` |
| 4 | Comments survive a merge | `fix_merge1.js` |
| 5 | Text changed since opening is merged | `fix_merge1.js` |
| 6 | No save while the merge window is open | `fix_merge1.js` |
| 7 | Delete unread, save, undo | `review5.js` |
| 8 | Rename onto a deleted name | `review5.js` |
| 9 | Web: turn let go after lapse or sign-in | `webstore-test.js` |
| 10 | Shortcuts (symlinks) | `link_checks` (local server: save, copy, temporary file, presence); `fix_links1.js` (Mac app: save refused, nothing copied; presence through a shortcut: the disk check) |
| 11 | Suggestions do not rewrite every text | `fix_sugg1.js` |
| 12 | Nothing cut without a word | `review5.js` (links), `fix_page1.js` (comments, snapshots), `fix_open1.js` (a story past a limit opens with saving off) |

## Fixes of 2026-12-08: medium (13–25)

| # | Fix | Test |
|---|---|---|
| 13 | Undo across Import a Copy | `review6.js` |
| 14 | Damaged index or chart file | `review6.js` |
| 15 | Refusals say what and why | `fix_damaged1.js` |
| 16 | Whole-file restore (Mac), adopt (server) | `fix_restore_whole1/2.js`; `link_checks` (adopt) |
| 17 | Drive: removed and made again | `webstore-test.js` |
| 18 | `__proto__` key ignored | `review6.js` |
| 19 | Colours checked where used | `fix_page1.js` |
| 20 | Queued leave dropped on a failed save | `fix_page1.js` |
| 21 | Mac asks once | `fix_page1.js` (the app is told once). The single question itself is an alert, not shown in the checks' mode. |
| 22 | "Premise not read yet" | `fix_damaged1.js` (writing desk card). The chart's hover card uses the same rule and has no test. |
| 23 | Four reads at a time | `fix_page1.js` |
| 24 | Folders window starts on Done | `web_checks` (source) |
| 25 | Early Drive press; reauth preload | `webstore-test.js` (`driveReady`); `web_checks` (the press checks `driveReady`). A real phone was not tried. |

## Fixes of 2026-12-08: low (26–35)

| # | Fix | Test |
|---|---|---|
| 26 | Side-note limit everywhere | `fix_page1.js` (`roomForNote`) |
| 27 | No reading again after an edit | `fix_page1.js` |
| 28 | Second leave keeps the first | `fix_leave1/2.js` |
| 29 | Lock file taken away on a failed step | `webstore-test.js` |
| 30 | Test storage only on this computer | `webstore-test.js` |
| 31 | AI guide rule 4 | `web_checks` |
| 32 | Stories-screen escaping; inspector | `link_checks` (`stories_boot`); `web_checks` (source) |
| 33 | Screen readers, keyboard | `fix_page1.js` |
| 34 | Part-way save failure | `review7.js` |
| 35 | Tidier code, same behaviour | The whole suite (unchanged results) |

## Not proved with the fix undone

- 21 (one report): the old double report came from a channel that no longer exists, so it could not be put back as it was.
- 25 (`driveReady`) and the "prepare only with a Drive folder" source check: these weren't reverted in the run.
- 10's presence-through-a-shortcut check (Mac): proved for the local server; the Mac app's guard was not reverted in the run.

## The 2026-12-01 review's findings 10–37 (fixed 2026-12-08)

| # | Test |
|---|---|
| 10 | `old_fix1.js` (Mac app: a story with `<!--<script>` opens); `link_checks` (the local server's data block) |
| 11 | `old_fix4.js` (Mac app: a restore while someone saves is refused, nothing half restored); the restore tests (all or nothing in normal use) |
| 12 | `old_fix_lib1/2.js` (Mac app); `webstore-test.js`; `link_checks` |
| 13 | `old_fix_lib1.js` (Mac app); `webstore-test.js`; `server_checks` |
| 14 | `webstore-test.js` |
| 15 | `old_fix1.js` |
| 16 | `old_fix3.js` |
| 17 | `old_fix2.js` |
| 18 | `old_fix1.js` (and on disk) |
| 19 | `fix_damaged1.js` (fixed earlier) |
| 20 | The chart tests (same drawing); its speed is not timed |
| 21, 22 | `old_fix1.js` (a menu, board cards, a cast swatch) |
| 23, 24, 25, 34, 37 | `web_checks` (source, the stories screen, contrast computed from the CSS) |
| 26 | `old_fix1.js` (Mac, on disk); `webstore-test.js`; `link_checks` |
| 27, 29, 30 | `link_checks`; 30 also `webstore-test.js` |
| 28 | `old_fix_lib2.js` (on disk) |
| 31 | No test: it needs a save to stop part way while another save's lost version is reported; checked in the code |
| 32, 33, 36 | `webstore-test.js` |
| 35 | (test names) |

