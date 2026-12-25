# Scriptorium data format

## Where stories live
- A **stories folder** holds one folder per story (default `Scriptorium/user-data/`; the Mac app and website can use several folders, and the website can use the user's Google Drive). A folder is a story if it has a `data.json` and its name follows `storyFolder` in `storage-rules.json` (anything but `/ \ :` and control characters, not starting with a dot, at most 120; the same in all three versions since 2026-12-08).
- Beside the stories: `Deleted stories/` (website) or the Trash (Mac; on Windows the Recycle Bin, or `deleted-stories/` when it can't take a story), and `agent-suggestions/<story folder>/<set>/` (AI suggestions, never part of a story).

## The whole-story shape (version 4)
What the page works on (`D`) and what backups, exports and imports use:
`version: 4`, `meta {title, id, ...}`, `moments` (chapters, in reading order), `arcs`, `subarcs` (`{id, name, from, to}`), `groups` (`{id, label, kind: char|weapon|place, slot, color, icon}`), `entities` (characters: `{id = name, group, role, aliases, arms}`), `places` (`{id, name, group, aliases}`), `weapons` (belongings), `keys` (`{e, m, p, s?}`: from chapter m on, character e is at place p; `p: ""` = gone), `wkeys` (`{w, m, p | h}`), `filters`, `tabs` (columns per kind), `plotlines` (storylines), `links` (callbacks `{a:{m,s?}, b:{m,s?}, note}`), `relations` (`{a, b, label, dir?}`), `relpos`, `details` (per `kind:id`: `text` columns, `scenes.<tab>` = `[{id, title, text, status, place, plotlines, t, snaps}]`, `notes`, `images`, `appears`).
Rules live in `validateData` (now `static/page/js/checks/story-checks.js`) and, since 2026-12-25, the same in Java (`story/check`, `story/pieces`; change both); the storage rules all three hosts share are in `app-src/storage-rules.json`; the AI guide (section 7) documents them for agents.

## Layout 4: a story as small files (since 2026-11-22)
| File | Holds |
|---|---|
| `data.json` | title and settings, `meta.layout: 4` |
| `index/chapters.json`, `cast.json`, `places.json`, `belongings.json`, `storylines.json`, `links.json` | the lists (`moments, arcs, subarcs`; `groups, entities`; …; `links, relations, relpos`) |
| `chart/<chapter id>.json` | `keys`, `wkeys` from that chapter |
| `entries/<kind>--<id>.json` | one item's description: scene titles, status, place, storylines, time, cached word count and preview; note titles; pictures; appears |
| `bodies/<kind>--<id>.json` | its texts as **paragraph lists** `[{id, t}]` (`text.<col>`, `notes.<id>.text`, `scenes.<tab>.<sid>`) |
| `snaps/<kind>--<id>.json` | its scenes' snapshots |
| `versions/<path>/<time>-<fp16>-<parents>.json` | every saved version (newest 30 per file); a removal is `{"_removed": true}` |
| `backups/` | folder copies (newest 60) and whole-story files (newest 60), each kind trimmed apart |
| `card.json` | the stories screen's card (version, folder, title, chapters, and since 2026-12-09 `saved`: when the story was last saved, in ms, rewritten at most once a minute; older readers ignore it, and a card without it falls back to data.json's time) |
| `images/` | pictures |
| `.saving` | the save lock, present only while saving |
| `.presence/<window id>.json` | who has the story open (`name, open, editing, saved, t`); refreshed every 45 s; ignored after 150 s; cleared after an hour |

Every file carries `_by`, `_at` (who and when) and `_parent` / `_merged` (the fingerprints it was built on). A **fingerprint** is the first 16 hex digits of the SHA-256 of the file's exact bytes, the same in JS, Swift and Python. **Stamps** are `modified-ms:size`.

Older layouts (one `data.json`; layout 2 with `details/`; layout 3) still open and are converted on the first Save, keeping a `…-before-split.json` backup.

## Agent suggestions
`agent-suggestions/<story folder>/<set name>/data.json` (a whole story, or a copy of the story's small files) and optional `about.json` (`{summary, questions[]}`). Each story sees only its own sets.

## Limits
60 scenes per chapter, 400,000 characters per scene or text, 200 side notes and 100,000 characters per side note, 100 comments per note, 600 callback links (all in `storage-rules.json` or validateData; a save past one is refused, never cut, since 2026-12-08); ids `[A-Za-z0-9_-]{1,20}`.
