# Architecture at a glance

> **Since 2026-12-16 the Java app is the only version kept up** (see [../start-here.md](../start-here.md) for its layout and [../web-java.md](../web-java.md) for how it is made). What follows describes the frozen Mac app and website in `archive/`; what it says about the page and the story files still holds, with the page's parts now in `static/page/js/<folder>/`.

> **Since 2026-12-09: two separate folders, no shared code.** `mac-app/` (the Mac app: `src/main.swift`, its own `src/page/`, `src/home.html`, `src/storage-rules.json`, `src/build.py`, `tests/`, and the stories in `user-data/`) and `web/` (the website and the local tool: `src/webstore.js`, `src/webdrive.js`, `src/scriptorium.src.py`, `src/web-*.html`, its own `src/page/`, `src/home.html`, `src/storage-rules.json`, `src/build.py`, `tests/`; built into `site/` and `scriptorium.py`). Each copy of a shared file kept its git history (moved on two branches and merged). The picture below is how it was before: the two copies of the page started identical, and the story format is still the same in both, so a story folder opens in either. A change meant for both is made in both folders.


## One page, three hosts
```
                    app-src/page/          (the story page in parts: the build joins them into one page)
                    app-src/home.html      (the stories screen)
                              │  the same files in every version
          ┌───────────────────┼─────────────────────────┐
   Mac app (Swift)     Local server (Python)       Website (static files)
   app-src/main.swift  app-src/scriptorium.src.py  app-src/webstore.js (+ webdrive.js)
   WKWebView window    → scriptorium.py --serve    web/ on Cloudflare Pages
   files on the Mac    files on the Mac            a folder on the user's computer
                       (browser, 127.0.0.1 only)   (File System Access API) or
                                                   the user's Google Drive
```
- **The page owns the format.** Validation, splitting a story into small files and putting it back together, merging, undo, AI suggestions: all once, in the story page (`app-src/page/`).
- **Hosts are file stores.** They list stories, read and write files with checks (stamps, fingerprints), take turns saving (a lock file), keep every version, find lost saves and conflicted copies, keep presence files, list AI suggestions. The same requests (`op`s) in all three, with the same answers: see [backend.md](backend.md).
- **No central server, no accounts, no network** (except the website loading itself, and Google Drive if the user chooses it).

## The flow of a change
Edit in the page → `touch()` → redraw → *Unsaved changes* → **Save** (or autosave) → the page works out which small files changed → asks the host to `begin` (take the turn, check stamps) → `write` / `remove` each file (checked again) → `end`. If someone else changed a file, the page reads theirs, merges (asking only about lines both changed), and saves again. Details: [../features/saving-and-sharing.md](../features/saving-and-sharing.md).

## Where things live
| Path (in `Scriptorium/`) | What |
|---|---|
| `app-src/` | **All source.** Edit only here. |
| `app-src/page/` | The story page in parts: `page.html` (frame and markup), `style.css`, `ai-guide.md`, `js/NN-name.js` (40 script parts, one per area). The build joins them into one page. Map: [frontend.md](frontend.md). |
| `app-src/storage-rules.json` | The storage rules all three engines follow (file-name patterns, lock, versions kept, backups kept, size limits); the build writes them into each. |
| `app-src/home.html` | The stories screen (cards, New story, folders, Import a story…). |
| `app-src/main.swift` | The Mac app. |
| `app-src/scriptorium.src.py` | The local server and data tool (built into `scriptorium.py`). |
| `app-src/webstore.js`, `webdrive.js` | The website's storage (folder, Google Drive). |
| `app-src/web-*.html`, `web-shell.html` | Website pages: front page, import, privacy, 404, the app shell (`/choose-story`). |
| `app-src/build.py`, `icons.py`, `serve-web.py` | Build; the icon designs; a local preview server for `web/`. |
| `app-src/web-settings.txt` | Template for `settings.txt` (outside addresses). |
| `app-src/demo-story.json` | The example names offered by New story. |
| `tests/` | `run-tests.py` (page tests in the Mac app's engine, server checks, website checks), `scripts/*.js`, `webstore-test.js`, `fake-drive.js`, `fixtures/salt-road.json`, screenshot/clip makers. |
| `docs/` | Screenshots and clips used by the README and the website. |
| `README.md`, `CHANGELOG.md`, `COMMIT-PLAN.md` | User guide; every feature with date; old commit plan. |
| `user-data/` | **The stories** (gitignored). The owner's real story is `user-data/my-story/`. |
| `docs/creation-context/` (was `handover/`) | **This handover folder**, in git, shared by the three versions (it was `mac-app/user-data/creation-context/` until 2026-12-09). |
| Made by the build | `scriptorium.py`, `Scriptorium.app`, `web/`, `AI-IMPORT-SKILL.md` |

## Technology choices (and why)
- **Plain HTML/CSS/JS, no framework, no bundler**: one file the three hosts can load as is; nothing to install.
- **Swift + WKWebView** for the Mac app: system frameworks only, no dependencies, a real Mac menu bar and file access.
- **Python standard library** for the local server and data tool: runs on any Mac without installing anything.
- **A static website** on a free host, storing nothing itself: free and private (the user's files stay with the user).
- The owner wants a **Java** backend for every app: since 2026-12-09 Scriptorium has one.
