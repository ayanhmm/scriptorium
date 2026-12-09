# Code review of the whole codebase (2026-11-29)

Asked: "go through the entire codebase - frontend and backend both once and make sure its good and following basic design principles like reusability, etc; make sure there are no regressions; make a list of all the changes". Commit `a6bc51d`.

## How it was done
Baseline first (688 checks). Six read-only reviewers (template.html in four parts; main.swift + scriptorium.src.py; webstore/webdrive/home/build/web pages), ~130 findings; each checked in the code before changing anything. Changes in batches, the full suite after each. End: 693 checks (5 new), 196 web-store checks, checked by hand in the browser and with `--adopt` on a scratch copy.

## Bugs fixed (some could lose work)
- Page: a failed lazy read marked the text as read-but-empty (the next save could overwrite the real text) → stays unread, `READ_FAIL` + Try again.
- Page: a failed read while merging counted as "they deleted the file" → the save stops.
- Page: an error mid-save could leave Save stuck → `.catch` → `stop()`.
- Website: a failed write was hidden when the same save also removed files; remove ignored failures to keep its version → `goneOk` (only "not found" is ignored).
- Website: U+2028 in a story turned into U+2029 on opening (`web-shell.html` `safe()`).
- Mac app: Restore went ahead without a backup → refuses (`StoreError.noBackup`).
- `--adopt`: crashed on layout 4 and backed up only data.json → whole-folder snapshot first, keeps the story id.
- Mac + server: non-UTF-8 files answered "no such file" / garbled → an error (`utf8_or_none`); failed removes now reported.
- Server: file errors dropped the connection and held the save turn → `call()` wraps `_call()`, `_begin()` lets go of the turn; one damaged piece no longer stops a story opening.
- Copying a story kept in pieces gave its card 0 chapters (website and server).

## Smaller fixes
⌘J/⌘T from the writing desk; import's forced backup (it was inside a comment); own `<words>` kept in Markdown exports; "Open a undefined"; a callback linking a scene to itself; renames/removals update every list (`remapRefs`/`dropRefs`, `removeWeapon`); Cast rename box 60 characters for characters; read-only board double toggles; the review hint lost its style; History refresh; the Mac "too large" message (2 → 60 MB); dark-mode warning colour; website Add a folder with a failed Drive entry; one moved folder hid all stories.

## Tidier code (same behaviour)
Helpers: `useStory`, `overlayPieces`, `remapRefs`, `dropRefs`, `removeWeapon`, `toggleBoardCard`, `readOnlyCardClick`, `wordCount`, `showDlg`, `placeTip`, `swallowClick`, `knownWriter`, `applySnaps`, `freeTabId`, `HEXRE` (moved up), `reviewHint`, `MENU_CMDS` + `viewZoom` + `undoOrRedo`; Python `apply_card`, `utf8_or_none`; web store `afterSave`, `clockNow`, `goneOk`; build `master_icon`. Removed ~20 dead functions/variables, ~15 dead CSS rules, 8 repeated `[hidden]` rules; `--warn` colour token; one menu separator.

## Left out on purpose (also in [../later-and-suggestions.md](../later-and-suggestions.md))
Shared stylesheet for the website's doc pages; shared named-address script; one folder-name rule in Swift and Python (accented names); removing the old one-request save path (tests use it); the stories screen's unused base colours; Drive's rare duplicate file when two first writes overlap.

## New tests
`tests/scripts/review1.js` (a damaged text file is never written over; own `<words>` in the manuscript; ⌘J leaves the writing desk); a server check that a non-UTF-8 file answers an error.
