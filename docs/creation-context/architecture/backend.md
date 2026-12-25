# Scriptorium backend

**The Java server** (since 2026-12-09 the only one maintained) keeps the stories, checks them, and saves them. The pages ask it by address, everything about a story under `/api/stories/<story>/…`: the whole list is in [../plan-2026-12-25-pages-and-apis.md](../plan-2026-12-25-pages-and-apis.md). The packages, and what may use what, are in `src/main/java/scriptorium/README.md`.

- **Every request** needs the secret (a cookie from the printed link), this computer's name as the `Host`, and, when it changes something, the `X-TL: 1` header.
- **Unsaved edits** are a draft on the server (`draft/`), one line for every Undo step. **A save** (`draft/service/DraftSave`) reads the story again, compares, and writes the files that changed through `saving/`:

| Step (`Saving.call`, inside the server) | What it does |
|---|---|
| `begin` | takes the save turn (lock file `.saving`, 20 s lease), checks every file's stamp against `bases`; answers `{lock}`, `{busy:{by,until}}` or `{conflicts}` |
| `read`, `stamps` | a file's text, stamp (`ms:size`) and fingerprint; stamps alone |
| `write` | writes one file if its stamp (`base`) and fingerprint (`parent`) still match; keeps the version it replaced; logs the new one; answers the new stamp, fingerprint and `lost` saves |
| `remove` | same checks, then deletes (logged as a tombstone version) |
| `end`, `unlock` | gives the turn back (and updates `card.json`) |
| `checks`, `readCopy`, `dropCopy` | lost saves and syncing services' conflicted copies; reads one, takes one away (kept with the versions first) |
| `presence`, `leave` | writes this window's `.presence/<id>.json`, returns everyone's; removes it |
| `restore` | goes back to a backup as a whole (see [saving-and-sharing.md](../features/saving-and-sharing.md#restore-a-previous-version-java-server-restore-page-savingrestorejs)) |

What follows is about the frozen Mac app, Python server and website in `archive/`. There the page did the saving itself, asking for these steps one by one (`hostCall({op, …})`), and told its host the rest with `toApp({type, …})`.

## Mac app: `app-src/main.swift` (Swift + WKWebView, system frameworks only)
- `Options`: command-line flags, including the test harness (`--test-script FILE`, `--data-dir DIR`, `--library DIR`, `--extra-library DIR`, `--snapshot PREFIX`, `--size WxH`, `--smoke`; test mode is ephemeral: it doesn't touch preferences).
- `Store` (one story folder): `call(op, body)` implements every op above; lock (`O_CREAT|O_EXCL`, lapsed locks moved aside), fingerprints (CryptoKit SHA-256), `logVersion` / `keepUnlogged` (`versions/<path>/<time>-<fp>-<parents>.json`, newest 30), `lostSaves`, `syncCopies`, backups, `presence` / `leavePresence` (also on closing the story and quitting), `suggestionSets` / `suggestionFiles`.
- `Library` / `Libraries`: one or several stories folders (default `user-data/` next to the app), story listing via small `card.json` files, new / rename / duplicate / delete, legacy migration.
- `AppController`: the window, the native **menu bar** (File with Autosave ▸, Export ▸, Import ▸, Compile ▸; Edit; View with Appearance ▸; Window), close and quit questions (Save / Don't Save / Cancel via `window.__tlDirty`), message handling (`userContentController`), injects `__TL_PREFS`, `__TL_WRITER` (the Mac user's name), `__TL_AUTOSAVE` (minutes) at page start. Pictures are served through a custom URL scheme (`ImageSchemeHandler`).
- Preferences in `UserDefaults` (`prefs:<story>`, `lastStory`, `autosaveMinutes`).
- Helpers (2026-11-30): `timeName()` (yyyyMMdd-HHmmss), `uniqueURL { n in … }` (a free name), `keepNewest(dir, n, pick)`, `Store.clearOldPieces()`, `Store.dropOldCopies(dir)`, `saveWithPanel(...)` (the three export Save panels; test mode writes test-export-<name>).

## Local server: `app-src/scriptorium.src.py` → `scriptorium.py`
- `python3 scriptorium.py --serve [--port N] [--no-open]`: `ThreadingHTTPServer` on `127.0.0.1`, address `http://scriptorium.localhost:<port>/` (default 8765). The printed link carries a secret (`?t=`), stored in an HttpOnly cookie; every request checks the cookie, the `Host` (127.0.0.1, localhost, scriptorium.localhost) and the `Origin`; POSTs need the `X-TL: 1` header.
- Routes: `GET /` (stories screen), `/story/<folder>` (story page), `/img/...`, icons; `POST /api/save/`, `/api/call/<story>` (the ops), `/api/versions/`, `/api/version/`, `/api/image/`, `/api/viewable/`, `/api/library` (stories screen actions).
- `Library.call(folder, m)` implements the ops (same rules as Swift: `take_lock`, `hold_lock`, `log_version`, `lost_saves`, `sync_copies`, `presence`, `suggestion_sets`, `suggestion_files`).
- The build embeds the page (`PAGE`), the stories screen (`HOME`, with the icon inlined and the AI guide), the demo story (`DEMO`) and the icon (`ICON`) into `scriptorium.py`.
- Data folder: `user-data/` (override with `TIMELINE_DATA_DIR`).
- Also a data tool: `--list`, `--story NAME`, `--viewable [DIR]`, `--adopt [FILE]`.
- Helpers (2026-11-30): `time_name()`, `free_path(first, nth)`, `keep_newest(folder, n, pick)`, `clear_old_pieces(path)`, `version_dir(path, rel)`. Story folders may have accented names (`FOLDER_OK` is Unicode, checked on the NFC form), as in the Mac app.

## Website: `app-src/webstore.js` (+ `webdrive.js`)
- Runs in the browser; `window.WS` exposes `ready`, `folders`, `addFolder`, `addDrive`, `grantFolder`, `removeFolder`, `list`, `create`, `duplicate`, `rename`, `trash`, `openStory`, `save`, `call` (the ops), `versions`, `readVersion`, `addImage`, `viewableCopy`, `act` (stories screen actions), `fingerprint`, `releasePictures`.
- Folders through the browser's **File System Access API** (handles kept in IndexedDB; the browser asks for permission again each visit: the Reconnect button). Works in Chrome, Edge, Brave, Opera on a computer.
- **Google Drive** through `webdrive.js`: a `Dir` object with the same methods as a folder handle, on top of Drive's REST API with the narrow `drive.file` permission, a "Scriptorium" folder per account; retries on rate limits; two lock files made at once are settled by the earliest (`_electOne`). Google's addresses and the client ID come from `config.js` (built from `settings.txt`).
- Locks between tabs with the browser's Web Locks, then the `.saving` file like the other hosts. Same versions, presence and suggestions logic as the other hosts.
- `tests/fake-drive.js` imitates Drive for the tests.
- Helpers (2026-11-30): `freeName(dir, first, nth)`, `keepNewest(dir, kind, n, pick)` / `dropOldest`, `fileOf(dir, name)`, `stampMoved(dir, m, check)`; Drive's `Dir._open` / `_forget`. `FOLDER_OK` accepts letters of any language.

## Backups, the same in all three (2026-11-30)
`backups/` holds two kinds, each trimmed on its own to the newest 60: **folder copies** (`data-<time>/`, made when a save begins with `backup`, and before a restore) and **whole-story files** (`data-<time>….json`, sent with a save, before-split, before-rename). Before, the folder-copy step trimmed both kinds together and could push out whole-story files.
