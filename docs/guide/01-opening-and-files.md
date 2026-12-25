# Opening it and what is in the folder

## 1. Opening it

**On a Mac** double-click **`start.command`** in this folder (or run `./run.sh --open`). **On Windows** double-click **`start.bat`** (or run `run.bat --open`). The first time it builds the Java (a few seconds), then a window says Scriptorium is running and your browser opens on the stories screen, at **`http://scriptorium.localhost:7466/`** (any address ending in `.localhost` is your own computer). The link it prints carries a **secret**: only a browser that opened that link can use it. Close that window (or press Ctrl+C) to stop it.

- The port is set in `user-data/.settings/configs/server.json` (`{"port": 7466}`; an older `settings.txt` with `port = 7466` still works; if it is busy, any free one is used and printed).
- Needs **Java 21** or later (a JDK). On Windows, if it is missing, the window says how to get it: `winget install EclipseAdoptium.Temurin.21.JDK`, then start again in a new window. Nothing else to install: no libraries, no Maven.

*Everything is in (steps 1–14, [the plan](../creation-context/plan-2026-12-09-java-app.md)): the stories screen, the story page with saving file by file (several windows and writers take turns, a change made elsewhere is merged with yours, every earlier version is kept, lost saves and conflicted copies are offered back), presence, folder backups, the viewable copy, the website's pages (`/homepage`, `/privacy`, `/import`), and the **add-ons**.*

**This guide in the app.** Its parts are on the **Guide** page (`/guide`): open it from **Settings ▸ Guide** in the left menu, or with *Open the guide →* under any **?**. Pick a part on the left or search them all; links go from part to part, and **Back** returns to where you were, a story's unsaved changes still waiting there.

**The Home page** lists your stories, with the same left menu as a story: **Home**, **New story**, **Import** and **Tour**, and **Saved** and **Settings** at the bottom. **Take the tour →** under the title opens the intro page, whose *Start writing* button leads back here.
**The Home page** lists your stories, with the same left menu as a story: **Home**, **New story**, **Import** and **Tour**, and **Saved** and **Settings** at the bottom. **Take the tour →** under the title opens the intro page, whose *Start writing* button leads back here. From two stories on, **Sort** beside *Find a story* shows them by last change, newest, oldest, or name A–Z or Z–A (a story made before Scriptorium kept that date goes last for Newest and Oldest); the cast list and the Table View have a Sort by name too. Sorting only changes how they are shown: a story's own order is never changed.
**The Home page** lists your stories, with the same left menu as a story: **Home**, **New story**, **Import** and **Tour**, and **Saved** and **Settings** at the bottom. **Take the tour →** under the title opens the intro page, whose *Start writing* button leads back here. From two stories on, **Sort** beside *Find a story* shows them by last change, newest, oldest, or name A–Z or Z–A (a story made before Scriptorium kept that date goes last for Newest and Oldest); the cast list and the Table View have a Sort by name too. Sorting only changes how they are shown: a story's own order is never changed. **Contents** beside it ticks the parts a story card shows (cover, chapters, when it was changed, the buttons); the scene board has one too (where a scene happens, its storylines, its status colour). The name always shows, and what you untick is kept in this browser, page by page.
**The Home page** lists your stories, with the same left menu as a story: **Home**, **New story**, **Import** and **Tour**, and **Saved** and **Settings** at the bottom. **Take the tour →** under the title opens the intro page, whose *Start writing* button leads back here. From two stories on, **Sort** beside *Find a story* shows them by last change, newest, oldest, or name A–Z or Z–A (a story made before Scriptorium kept that date goes last for Newest and Oldest); the cast list and the Table View have a Sort by name too. Sorting only changes how they are shown: a story's own order is never changed. **Contents** beside it ticks the parts a story card shows (cover, chapters, when it was changed, the buttons); the scene board has one too (where a scene happens, its storylines, its status colour). The name always shows, and what you untick is kept in this browser, page by page. The filters and the order you pick are also in the page's address (by id, such as `?filter=f1&hide=allies` or `?sort=za`), so a reload, a copied link and Back show the same; changing them adds no Back step, and opening such a link never changes the story.
**The Home page** lists your stories, with the same left menu as a story: **Home**, **New story**, **Import** and **Tour**, and **Saved** and **Settings** at the bottom. **Take the tour →** under the title opens the intro page, whose *Start writing* button leads back here. From two stories on, **Sort** beside *Find a story* shows them by last change, newest, oldest, or name A–Z or Z–A (a story made before Scriptorium kept that date goes last for Newest and Oldest); the cast list and the Table View have a Sort by name too. Sorting only changes how they are shown: a story's own order is never changed. **Contents** beside it ticks the parts a story card shows (cover, chapters, when it was changed, the buttons); the scene board has one too (where a scene happens, its storylines, its status colour). The name always shows, and what you untick is kept in this browser, page by page. The filters and the order you pick are also in the page's address (by id, such as `?filter=f1&hide=allies` or `?sort=za`), so a reload, a copied link and Back show the same; changing them adds no Back step, and opening such a link never changes the story. **Site Settings ▸ Page menus** turns each Filters, Sort and Contents option on or off (with *Restore defaults*): a filter turned off stops filtering at once, and the options of an add-on that is turned off are not listed.

**Add-ons.** Seven features are add-ons, one folder each in `user-additional-features/`: the **timeline chart**, the **writing desk**, the **scene board**, **storylines**, the **connections page**, **AI agents** and **pictures**. Take a folder out (stop Scriptorium first) and restart with `./run.sh`: that feature's buttons and menu entries then say *"… cannot connect. Contact the app administrator to get it."*, and nothing in your stories changes. Put it back and restart to have it again. See `user-additional-features/README.md`.

**On the command line:** `./run.sh --list` lists the stories; `./run.sh --viewable DIR` writes a viewable copy of each story into `DIR` (`--story NAME` for one). On Windows: `run.bat` with the same options.

**On Windows** everything works as on a Mac, and a story folder opens on either. What differs:
- The keys are Ctrl and Alt instead of ⌘ and ⌥; the app shows them that way ([all shortcuts](10-shortcuts.md)).
- A deleted story goes to the **Recycle Bin**. If the bin can't take it (a network drive, a full bin), it goes to `user-data/deleted-stories/` instead, never away for good. To bring one back from there, move its folder up into `user-data/`.
- Your saves carry your Windows full name, or your account's name when Windows has no full one.
- A new story called like a name Windows keeps for itself (Con, Aux, Com1) gets a folder with `-story` added; its title stays as you wrote it.

If you used an older version that kept one story directly in `user-data/`, it is moved, untouched, into a folder of its own when the server starts.

## 2. What is in this folder

| Item | What it is |
|---|---|
| `start.command`, `run.sh` | Start it (double-click), or build if needed and start (`./run.sh [--open] [--port N]`). |
| `start.bat`, `run.bat` | The same two on Windows. |
| **`user-data/`** | **Your stories: one folder per story** (not in git). The same format as the old Mac app's and web version's, so a story folder opens in any of them. |
| `user-data/.settings/configs/` | This computer's settings as JSON (`server.json`: the port and request limits; `addresses.json`: the website's outside addresses), only the values that differ from the built-in ones in `src/main/resources/configs/`. An older `settings.txt` is still read; it is no longer made. Not in git. |
| `src/main/java/scriptorium/` | The server, in Java, a folder per feature ([its map](../../src/main/java/scriptorium/README.md)). |
| `src/test/` | The checks; `src/test/run.sh` runs them all. |
| `static/` | The pages: the story page in parts (`page/`), the stories screen (`home.html`), the website pages, icons, pictures and clips. |
| `src/main/resources/configs/` | The settings template, the story format's rules (`storage-rules.json`), the example story. |
| `user-additional-features/` | The add-ons (optional features, one folder each). |
| `src/test/checks/` | The checks: `python3 src/test/checks/api_test.py --changed` (the server) and `python3 src/test/checks/page_test.py --changed` (the page, in Chrome); see [src/test/checks/README.md](../../tests/README.md). |
| `docs/` | The guide (this) and the creation notes; the plan is in `docs/creation-context/`. |
| `build/` | The compiled Java (made by `run.sh`; not in git). |
