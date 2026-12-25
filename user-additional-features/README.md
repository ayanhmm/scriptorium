# Add-ons (user-additional-features/)

Bigger features that not every owner needs are **add-ons**: one folder each, directly in this folder. The app reads them when it starts: a folder that is here is used; one that isn't leaves the app without that feature, and its buttons and menu entries say **"… cannot connect. Contact the app administrator to get it."** Your stories are never changed by taking one out: what belongs to that feature stays in them, untouched, for when the folder is back.

**To take one out or put it back:** stop Scriptorium, move the add-on's folder out of here (or back into exactly this place), then start it again with `./run.sh` (it builds the add-on's Java with the app). A folder only counts directly in here, not deeper.

| Add-on | Folder | What it adds |
|---|---|---|
| 🗂 **Scene board** | `scene-board/` | Scenes in the left menu (⌥J): every scene as a card, by chapter or in the order things happen; filter, zoom, drag to reorder. Without it the chart, the writing desk and the details panel still show every scene. |
| 🕸 **Connections page** | `connections/` | Connections in the left menu: characters and belongings as cards with labelled links, tidy layout, zoom. Without it the links stay in the story and search still finds them. |
| ✍️ **Writing desk** | `writing-desk/` | Writing in the left menu (⌥W), ✎ Write: one scene, or the entire script, with everything else out of the way. Without it scenes are still written in the details panel. |
| 🧵 **Storylines** | `storylines/` | Elements ▸ Storylines…, putting scenes on storylines, Filters ▸ Storylines. Without it the story keeps its storylines and scenes still show them. |
| 🖼 **Pictures** | `pictures/` | An item's Pictures tab (captions first, Fetch image, add by choosing or dropping files), and the server's picture addresses (`server/PicturesAddOn.java`). Without it the pictures and captions stay in the story. |
| 🤖 **AI agents** | `ai-agents/` | Import Agent Suggestions… (every change to keep or leave), Legend and help ▸ For AI agents, Import a story…, and the server's suggestion requests (`server/AiAgentsAddOn.java`). Without it `agent-suggestions/` is left as it is. |
| 📈 **Timeline chart** | `timeline-chart/` | The chart itself: who was where in every chapter, drawing it, and everything the pointer does on it. Without it the chart's place says so, and the Table view, the details panel and every other view still work. |

## An add-on on its own

**Maps**, **Connections**, the **scene board** and the **writing desk** can each run on their own: `start.sh` in the add-on's folder (`start.bat` on Windows) starts Scriptorium as only that tool, on a port of its own (7471 to 7474, or any free one), with its stories in that folder's `user-data/` (never put in git). The left menu then has only that tool and Settings. Scriptorium itself can run at the same time. The part they share is `addon-start.sh` and `addon-start.bat` here; they set `SCRIPTORIUM_TOOL` (the add-on's id; `./run.sh --tool <id>` does the same) and `SCRIPTORIUM_DATA_DIR`. The check: Java test group `addon_start`.

## What an add-on folder holds

Everything of the add-on, including the code that puts it into the app:

- `addon.json`: `{"id", "name", "what", "view"?, "page": {"js": [...], "css": [...], "html": [...]}, "server": "scriptorium.addon.<name>.<Class>"}`.
  `view`, for an add-on that is all about one view: `{"key": "scenes"}`, its place in the address; its parts then go only into that view's page. For a view the core has no name for, also `name`, `icon` (SVG paths), `tint` (1–7) and `data` (the parts of the story it changes), which the other pages show in the left menu and in what Undo says.
- `page/`: its parts of the story page. The page is one script, so the server puts each part into it where the page marks its place (`<!--#addon <id> js|css|html-->` in `static/page/page.html`). The page knows which add-ons are here (`ADDONS`), and asks before it uses one (`needAddon(id)`).
- `server/*.java` (optional): built with the app, in the package `scriptorium.addon.<its id without dashes>`; a class that builds a file path is named `…Dao`. The class named in `addon.json` implements `AddOnServer` (`src/main/java/scriptorium/addons/plugin/`): its own addresses (`route`), its own requests about a story (`call`, asked at `POST /api/stories/<story>/addons/<request>`), started once (`start`).
- `README.md`: what it does, and what happens without it.

The checks use their own add-ons folder (`src/test/checks/fixtures/addons/`, with a small test add-on) to check an add-on present, absent and in the wrong place.

**Turning one off without taking it away:** Site Settings ▸ Feature flags. It then works as if its folder were not there, except that its places say it was turned off, and it comes back with the same switch. To keep one off for good on a copy: `allowed: false` in `src/main/resources/configs/features/feature-flags.json`.
