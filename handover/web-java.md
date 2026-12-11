# Scriptorium in Java (web-java/), 2026-12-09

Asked: "create a new folder /web-java and start creating a java based app for the same … follow the same folder structure/working structure [as] Pixel Studios … the method of having user-additional-features … make a stepwise plan … after every step … test all related stuff and commit the step".

**Read first:** `web-java/docs/PLAN.md` (the plan, the steps, where it stands), `web-java/README.md` (the guide), `web-java/user-additional-features/README.md` (the add-ons), `web-java/tests/README.md`, `web-java/CHANGELOG.md` (each step, dated).

## Restructure under way (2026-12-11)
The code is being reorganised: **[restructure/progress.md](restructure/progress.md) says where it stands**, and lists file names that changed. Done so far: the frontend (page parts in `static/page/js/<folder>/` and `css/`, add-on scripts split) and `src/test/` with a layout guard; `src/test/run.sh` is the one command. Page part names written elsewhere in this folder as `NN-name.js` are the old ones.

## The owner's choices
- Serves the app **and** the website's pages. The local browser tool's role, in Java: stories in `web-java/user-data/`, the secret link, this Mac only (port 8766, `http://scriptorium.localhost:8766/`).
- Add-ons (as Pixel Studios): **timeline chart, writing desk, scene board, storylines, connections page, AI agents, pictures**. Exports stay core (not picked).
- Java 21, no libraries, no Maven: `run.sh` compiles with javac into `build/classes` when sources change, add-ons' `server/*.java` with it.

## How it is made
- `src/main/java/scriptorium/`: Main (start, port, --list/--viewable), Config (settings.txt), Json, Http (host/secret/headers), App (routes), Pages (the page from its parts at start), Site (website pages, config.js, the guide's Markdown), Rules (storage-rules.json), Disk (whole-or-nothing writes, no shortcuts), Versions (version log, lost saves), Library (stories, cards), Store (file-by-file save, lock, checks, presence, History, backups), AddOns (loader).
- The page and the website files were copied from `web/` with their history (two branches merged, `web/` restored). `web-java` names no path into `web/` or `mac-app/` (a check says so).
- **Add-ons:** the page is one script in one function, so the server puts each installed add-on's parts into it at `<!--#addon <id> js|css|html-->` marks and tells the page `var ADDONS = {...}`; core code asks `ADDONS.x` / `needAddon(id)` before using one; a missing one says "… cannot connect. Contact the app administrator to get it." The stories screen gets `window.__ADDONS`. An add-on's Java (`server/`, class named in addon.json) answers its own routes and save-time ops (pictures: /img and /api/image; AI agents: suggestions/suggestion).
- Before moving a feature: `node --expose-internals web-java/tools/addon-uses.js <parts>` lists every core use of its names (Node's own parser). Lesson: a value read at load (an event handler given as a function name, a test hook) breaks the whole page when the add-on is missing; those belong in the add-on or behind a check. The chart's widely used entry points became core fronts (`render` → `renderChart` when installed).

## Tests
- `tests/api_test.py` (238): basics, settings, sources, library, **server** (the local Python server's scenario; its fresh-save check split in two by review fix 1), edges, cli, website, addons, review, runner, review2, addons (a test add-on in `tests/fixtures/addons/`).
- `tests/page_test.py` (484): the Mac app's page tests in headless Chrome against the Java server (54 of 65 run; 11 are the Mac app's own), plus one "taken out" test per add-on (`setup_without(id)`), each proven to fail with the add-on installed. Two page tests adapted to this host (reads at /api/call, pictures from /img/).
- Both have `--changed` with their own maps; the writer is Tester in checks (`SCRIPTORIUM_WRITER`).

## Bugs found on the way
- A folder that couldn't be read was copied as empty into a backup (Disk.copyTree): fixed, tested.
- The test runner recorded named-group runs as passed: fixed.
- The writing desk's button wiring read its functions at load: without the add-on the page wouldn't open; moved into the add-on.

## Commits
`4c50f2d` step 1 · `80ee3b3` step 2 · `5f1a88d` steps 3–4 · `eb28b79` step 5 · `9016172` step 6 · `9e0de34` step 7 · `d9d0699` step 8 (scene board) · `6f3b4c5` step 9 (connections) · `f32aa73` step 10 (writing desk) · `97a4488` step 11 (storylines) · `2727284` step 12 (pictures) · `1d33bca` step 13 (AI agents) · `f444cb2` step 14 (timeline chart) · `5f1748e` step 15 · `beb05c3` review fixes 1–14 · `8761abf` review fixes 15–35; before them the history-keeping copy `528c52c`, `6bcaad9`, `e1bd791`, `0232c9b`.

## Open
- Code review 2026-12-09 ([log/code-review-2026-12-09-web-java.md](log/code-review-2026-12-09-web-java.md)): all 35 handled. 1–14 fixed in `beb05c3`, 15–35 in `8761abf`, each with a check that failed on the old code (`review` and `review2` groups); 23 (backups named in local time) left as it is, like the other two versions. The same fixes for 1, 3, 4, 5, 21 and 23 belong in mac-app/ and web/ when the three should be in step.
- Maps add-on (2026-12-09): all six steps built and committed (`5f199af`; the owner: "do all steps first"). The map desk, Places and pins (one per location on each map), symbol packs (`user-additional-features/maps/user-map-symbols/`, served by `MapsAddOn.java`) and ★ your own pieces, pins that open another map, Journeys, and SVG and PNG export. Kept in the story file `index/maps.json` (`maps`, `mapPieces`) and checked by the core (`validMaps`, `validMapPieces`, `mapSymEls` in `02-arcs.js`). Views an add-on brings plug in with `addOnView` (`38-views-and-menus.js`).
- Mac app and web review (2026-12-09): the 43 fixes' page changes carried over (`989fe33`), with the website's 10 page tests; the server-side ones written in Java (the commit after it): #16, #22, #23, #25–#28, #38–#40, with a `mac_web` test group. The card now has `saved`; the cookie is `tl<port>`.
- The website's pages describe the website (a folder or Google Drive), not this server.
- A standalone start for each add-on (Pixel Studios has `start.sh` per add-on): not built.
