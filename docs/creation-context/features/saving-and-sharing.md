# Saving, merging and sharing a story

Why it is built this way: the owner wanted several people to share one story in a synced folder (iCloud, Dropbox, Google Drive) **without anyone's work being lost or overwritten**, git-style ("a diff appears for them to choose from", "a git like line-wise choice"). Built 2026-11-22 to 11-26.

## The layers
| Layer | What it prevents | Where |
|---|---|---|
| **Small files** (layout 4) | People working on different chapters/characters touch different files | `toPieces` / `fromPieces` (page) |
| **Save only when asked** | Nothing written behind the user's back (autosave only if turned on) | Save button, `scheduleSave` only marks *Unsaved changes* |
| **Stamps** (`modified-ms:size`) | Writing over a file someone else changed since you read it | `bases` in `begin`, `base` in `write`/`remove` |
| **Fingerprints** (first 16 hex of SHA-256 of the exact bytes) | The same, even when a sync service keeps the time stamp | `parent` in `write`; `_parent`/`_merged` in each file; `fingerprint()` in JS, CryptoKit in Swift, hashlib in Python |
| **Saves take turns** (`.saving` lock, 20 s lease, kept alive by each write) | Two saves landing at the same moment | `begin` / `end` / `unlock`; browser tabs also use Web Locks; on Drive two locks made at once are settled by the earliest |
| **Every version kept** (`versions/<path>/<time>-<fp>-<parents>.json`, newest 30) | A save lost when another replaced it | `logVersion`; `lost` answer on `write`; `checks` on opening (not on Drive) |
| **Conflicted copies** (`x 2.json`, Dropbox's "conflicted copy", Drive's `x (1).json`) | A sync service's copy being read as part of the story | never read as story files; `checks` lists them, `readCopy`, `dropCopy` after merging |
| **Re-check after saving** (1.5 s and 6 s) | A save replaced a moment after it was written | `verifyWrites` |
| **Backups** (whole-story copies in `backups/`, newest 60; once a visit; before restore/convert/adopt) | Anything else | `snapshotBackup` (hosts), `forceBackup` (page) |
| **Undo only your own changes** | Undo removing someone else's merged change | `rebaseHistory` merges theirs into every undo step |

## A save, step by step (`saveToApp`, `page/js/10-saving.js`)
1. `validateData(D)` → `toPieces(clean, true)` (with cached word counts and previews) → compare each file's text with `SAVED[path]` (what was read/written) → `writes`, `removed`.
2. `begin` with the paths and their `bases` (stamps). The host answers `busy` (someone else's turn: wait and retry, up to ~30 s), `conflicts` (stamps differ: read theirs and merge), or `{lock}`.
3. For each file: `write` (with `base`, `parent`, `_by`, `_at`, `_parent`, `_merged`) or `remove`. A `conflict` answer → merge that file and start again; `lockLost` → start again; `reauth` → Google sign-in again.
4. `end` (gives the turn back, updates `card.json`) → `savedDone` → status *Saved HH:MM:SS*; lost saves found during the save are merged in (`handleFound`); conflicted copies merged are dropped.
5. Any error → `stop()`: the turn is let go, *NOT SAVED: …* shown; the whole chain has a `.catch` so Save can never stay stuck.

## Merging
- **Per piece, three-way** (`mergePiece` → `merge3` / `mergeList`): base = what you read (`SAVED`), theirs = on disk now, ours = yours now. What only one side changed is kept; lists merge item by item by `itemId` (id, or a position's character+chapter+scene).
- **Texts are lists of paragraphs with ids** (`[{id, t}]`, `paraList` keeps ids as words change), so a merge works line by line; only a line both changed is a question.
- **`openConflicts`**: the three-pane window **Yours | Result | Theirs** (IntelliJ-like): » / « take a side's line, + adds it too, *Both* / *Both, theirs first*, edit the result directly; unchanged stretches fold.
- Things settled without asking: the story's hidden id, cached word counts and previews.
- A failed read while merging stops the save (never counts as "they deleted the file").

## Lost saves and copies found on opening
`runChecks` (1.2 s after opening) → `handleFound` reads each lost save / copy and what it was built on (or `@current` when built on the version in use) → `mergeFound` merges them in as an unsaved change (the three-pane window, titled *Bring back a lost save*, only if the same lines differ).

## History, compare, review
- **History…** (details panel): the saved versions of the item's files, who and when; *In use now*; **Bring back** (as an unsaved change); **Compare** (three-pane, against the text now or another version; take lines).
- **Snapshots** of a scene (named copies): Compare in the same three-pane window, Restore (keeps the current one as a snapshot first).
- **Review Unsaved Changes…** (or click *Unsaved changes ▸*): every change, texts line by line, Undo per line.

## Restore a previous version (Java server, `restore/`, page `saving/restore.js`)
`backups` lists the story's backups newest first (date from the name; chapters, characters, words; damaged ones, formats the page can't open and shortcuts left out). `restore` takes one name from that list and, holding the save turn the whole time:
1. refuses if the story or its `backups/` holds a shortcut; takes the turn (busy: nothing changes, the answer says who);
2. copies the backup into `.restoring` (a whole-story file becomes `data.json` without `meta.layout`) and checks it there: no shortcuts, `data.json` readable, every piece parses;
3. keeps the story as it is now in `backups/` as `-before-restore` (a folder copy for layout 4, a whole file for older layouts); if that fails it stops, story unchanged;
4. writes a manifest of what will move into `.restoring-old`, moves each story file there, then moves each staged file in. **Any failure here puts everything back from the manifest**, so the story is byte for byte as it was;
5. renames `.restoring-old` to `.restoring-done`: the point of no return;
6. records each changed file as a new version (its parent the version it replaced, a tombstone for a removed file), so no lost saves are reported; writes `card.json` and the restore mark `.restored`; removes the temporary folders. `images/` is never touched.

**If the app stops part way**, the next start (holding the turn; waiting for the stopped restore's own turn to lapse; skipping a story someone else is saving, or one with shortcuts) puts the story back from `.restoring-old`, finishes from `.restoring-done`, or removes a lone `.restoring`.

**A second window** that opened the story before the restore can't save over it or mix the old story in: the page sends the mark it opened with in `begin` (`restored`), and the server refuses the save when the story's mark differs, with the reason (export the changes, reload).

The page: File ▸ Restore a Previous Version… (only with the local server); loading, empty and error states; the radio list works from the keyboard; it asks first (current version kept, pictures unchanged, who else has it open); **Save and go back** waits for a save that really went through (a failed save or one that needs merging restores nothing); nothing saves while it runs; on success the page reloads, on failure it stays with the reason.

## Who else has the story open (presence)
Each window writes `.presence/<window id>.json` (name, the entry it has open, entries it changed and not saved, when it last saved) every 45 s and right after saving; others are shown for 150 s after their last word. Faces in the top bar, a dot on chapters someone else is changing, a warning in the details panel. The window id survives a reload (sessionStorage). The Mac app removes its file on closing the story and quitting; a browser tab on `pagehide`.

## Autosave
Off at first; **Site Settings ▸ Saving ▸ Autosave: Off, 2, 5, 10 min** (the Mac app keeps the choice in UserDefaults `autosaveMinutes`; a browser in `localStorage['scriptorium:autosave']`). A change is saved that many minutes after the first unsaved change, exactly as if Save were pressed; never while a window is open; on the website not before the first manual Save (which asks for the writer's name). A failed autosave shows a small warning (`#autoWarn`) with the reason and **Save now**, gone after the next good save.
