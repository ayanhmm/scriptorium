# Lazy loading and memory

Why: the owner "thinks like an engineer": a long story should not sit in memory whole, and only what changed should be written. Planned as five steps on 2026-11-22, all done by 2026-11-26.

| Step | What | Key code |
|---|---|---|
| 1 | **Pieces**: a story as small files; the index separate from the text (`bodies/`) and snapshots (`snaps/`) | `toPieces`, `fromPieces` |
| 2 | **Read when needed**: a story opens with its index, charts and descriptions only; each entry's text and snapshots are read when something needs them (its panel, the writing desk, moving its scenes). Unread entries keep their cached word counts and previews and are never written. | `BODY_LOADED`, `SNAPS_LOADED` (`false` = on disk, not read), `SCACHE`, `loadPieces`, `loadOne`, `unread()`, the `__unloaded` marker |
| 3 | **Whole-story features read a copy**: search, story bible, compile, exports and the table read unread texts into a temporary copy (`withWhole`, kept 30 s or until the next change), so the story keeps only what was opened. Features that change every text (the entire script, removing a link) still read into the story (`loadAll`). | `withWhole`, `readWhole`, `WHOLE_ON` |
| 4 | **Letting go**: at most **12** entries keep their text in memory (`KEEP_TEXTS`); past that the least recently used are let go. Undo history has a size cap (`HIST_BUDGET`, 24M characters) as well as 100 steps. The website lets go of pictures when another item is opened. | `trimTexts`, `letGoOf`, `LAST_USE`, `touchUse`, `WS.releasePictures` |
| 5 | **Time-based**: every minute, texts **unused for 10 minutes** are let go too (asked 2026-11-26). Being on screen counts as use; an entry read in some other way (undo, a merge) starts its 10 minutes when first seen. | `trimIdle`, `IDLE_MS` |

## Never let go
An entry with unsaved changes (to text or snapshots), with something waiting to be merged (`MERGED`, `FORCE`), or on screen (`inUse`: the details panel's entry, the writing desk's chapter, every chapter while the entire script is open). `entryClean(k)` checks the first two.

## If reading fails
A failed read leaves the entry unread (never "read, empty", which a save would write over) and records it in `READ_FAIL` for 15 s: the details panel says it could not be read, with **Try again**; the writing desk does not loop. Hosts answer a file that is not UTF-8 text with an error, never "no such file". (Both from the 2026-11-29 review.)

## What letting go means
The text and snapshots leave memory and the entry is marked unread again; undo steps that held only the saved text forget it (an older text in undo brings it back as read). It is not a change: nothing to save.
