# Opening it and what is in the folder

## 1. Opening it

Double-click **`start.command`** in this folder (or run `./run.sh --open`). The first time it builds the Java (a few seconds), then a window says Scriptorium is running and your browser opens on the stories screen, at **`http://scriptorium.localhost:8766/`** (any address ending in `.localhost` is your own computer). The link it prints carries a **secret**: only a browser that opened that link can use it. Close that window (or press Ctrl+C) to stop it.

- The port is set in `settings.txt` (`port = 8766`; if it is busy, any free one is used and printed).
- Needs **Java 21** or later. Nothing else to install: no libraries, no Maven.

*Everything is in (steps 1–14, [the plan](../creation-context/plan-2026-12-09-java-app.md)): the stories screen, the story page with saving file by file (several windows and writers take turns, a change made elsewhere is merged with yours, every earlier version is kept, lost saves and conflicted copies are offered back), presence, folder backups, the viewable copy, the website's pages (`/homepage`, `/privacy`, `/import`), and the **add-ons**.*

**Add-ons.** Seven features are add-ons, one folder each in `user-additional-features/`: the **timeline chart**, the **writing desk**, the **scene board**, **storylines**, the **connections page**, **AI agents** and **pictures**. Take a folder out (stop Scriptorium first) and restart with `./run.sh`: that feature's buttons and menu entries then say *"… cannot connect. Contact the app administrator to get it."*, and nothing in your stories changes. Put it back and restart to have it again. See `user-additional-features/README.md`.

**On the command line:** `./run.sh --list` lists the stories; `./run.sh --viewable DIR` writes a viewable copy of each story into `DIR` (`--story NAME` for one).

If you used an older version that kept one story directly in `user-data/`, it is moved, untouched, into a folder of its own when the server starts.

## 2. What is in this folder

| Item | What it is |
|---|---|
| `start.command`, `run.sh` | Start it (double-click), or build if needed and start (`./run.sh [--open] [--port N]`). |
| **`user-data/`** | **Your stories: one folder per story** (not in git). The same format as the Mac app's and the web version's, so a story folder opens in any of them. |
| `settings.txt` | This computer's settings (the port, and the website's outside addresses). Made from `src/main/resources/configs/settings-template.txt` the first time; not in git. |
| `src/main/java/scriptorium/` | The server, in Java, a folder per feature ([its map](../../src/main/java/scriptorium/README.md)). |
| `src/test/` | The checks; `src/test/run.sh` runs them all. |
| `static/` | The pages: the story page in parts (`page/`), the stories screen (`home.html`), the website pages, icons, pictures and clips. |
| `src/main/resources/configs/` | The settings template, the story format's rules (`storage-rules.json`), the example story. |
| `user-additional-features/` | The add-ons (optional features, one folder each). |
| `src/test/checks/` | The checks: `python3 src/test/checks/api_test.py --changed` (the server) and `python3 src/test/checks/page_test.py --changed` (the page, in Chrome); see [src/test/checks/README.md](../../tests/README.md). |
| `docs/` | The guide (this) and the creation notes; the plan is in `docs/creation-context/`. |
| `build/` | The compiled Java (made by `run.sh`; not in git). |
