# Scriptorium in Java (web-java/): the plan

*Asked 2026-12-09: "create a new folder /web-java and start creating a java based app for the same … follow the same folder structure/working structure [as] Pixel Studios … the method of having user-additional-features … make a stepwise plan … after every step … test all related stuff and commit the step".*

## What it is
The same app as `web/`'s local browser tool, with a **Java server** instead of Python: it runs on this Mac only (`127.0.0.1`, a secret in the link, `http://scriptorium.localhost:8766/`), keeps stories as small JSON files in `web-java/user-data/` (layout 4, the same format as the Mac app and the website, so a story folder opens in any of them), and also serves the **website pages** (front page, privacy, import guide, 404) at their clean addresses. Free, private, no accounts, no network beyond this Mac.

It stands alone: nothing in `web-java/` uses `web/` or `mac-app/` (its own copy of the page and rules; the tests check that no path points out of it). Files copied from `web/` keep their git history.

## Choices (the owner, 2026-12-09)
- **Serves the app and the website pages.**
- **Add-ons** in `user-additional-features/` (each a folder; take one out and restart, and its places say "Contact the app administrator to get it."): **timeline chart, writing desk, scene board, storylines, connections page, AI agents, pictures.** Everything else (stories screen, cast list, details panel, saving and sharing, history, exports, search, settings) is the core.
- Java 21, **no libraries and no Maven** (like Pixel Studios): plain `javac` into `build/classes` by `run.sh`, the JDK's own HTTP server, a small JSON reader/writer of our own.

## Layout (as Pixel Studios)
```
web-java/
  README.md                 the user guide (also the in-app help)        CHANGELOG.md   every step, dated
  run.sh  start.command     build (only when sources changed) and start; double-click to start
  settings.txt              this computer's settings (port, outside addresses) — not in git; template in defaults/
  defaults/                 settings template, demo story
  src/main/java/scriptorium/  the server (one class per job: Main, Config, Json, Library, Store, Pieces, Versions, Locks, Presence, Pages, Api, AddOns …)
  static/                   the page: page/ (its parts), home.html, the website pages, site.js
  user-additional-features/ the add-ons: <folder>/addon.json, page/ (its scripts and styles), server/ (its Java, built with the app), README.md
  user-data/                your stories (not in git)
  tests/                    api_test.py (the server, black box), page tests in headless Chrome, test-map.json + --changed
  docs/                     this plan, notes
```

## Steps
Every step ends the same way: **build, run the tests of everything it touches (and the full suite once in a while), check by hand in the browser, update README/CHANGELOG, commit locally** (never push). A step is done only when its tests pass.

1. **Skeleton.** Folders, `.gitignore` entries, `run.sh`/`start.command`, `settings.txt` template, `Main` (HTTP server on 127.0.0.1, the secret link → cookie, refuses other host names), `Config`, `Json`; the page, stories screen and website files copied from `web/src/` **with their history**; the page joined from its parts at start. Tests: the test runner (`tests/api_test.py` with `--changed` and a map), server starts, the secret, host names, static files.
2. **Stories library.** List (cards from `card.json`), new (with or without the demo), rename, duplicate, delete to the Trash, the older one-story layout adopted, folder names checked, shortcuts refused. `/` (the stories screen with its data) and `/api/library`. Tests: the same answers as the Python tool gives (run side by side).
3. **Story page and saving.** `/story/<name>` (the page with the story in it, each layout), `/img/…`, and the file-by-file save (`/api/call`: begin, read, write, remove, end, unlock, stamps) with the lock, stamps, fingerprints, every version kept with its parents, backups, limits, refusals. Tests: the local server's save checks, ported.
4. **Everything else the page asks.** Lost saves and conflicted copies (`checks`, `readCopy`, `dropCopy`), presence and leave, History (`/api/versions`, `/api/version`), the older one-request save (`/api/save`), viewable copy, picture upload, agent suggestions (the core part, until step 12 moves it), folder backups. Tests: all 86 local-server checks, run against the Java server.
5. **Page checks in Chrome against the Java server.** The page tests (as `web/tests/browser-run.js`, but on real folders behind the Java server) for everything that isn't the Mac app's own. Then the command-line side where it makes sense (`--list`, `--viewable`).
6. **Website pages and add-on loader.** Front page, privacy, import guide, 404 and the section addresses, `config.js` from `settings.txt` at start. The add-on loader (`AddOns`): reads `user-additional-features/*/addon.json`, builds each add-on's `server/` with the app, serves its page files at `/addons/<id>/…`; the page gets a small hook so an add-on adds its menu entries, views and panels, and a missing one shows "Contact the app administrator to get it." Tests: an add-on present, absent, and in the wrong place.
7. **Pictures add-on** (upload, captions, Fetch image, the Pictures tab, `/img/` and `image`).
8. **Storylines add-on** (the Storylines list, scene storylines, colours).
9. **Connections page add-on** (the Relationships page).
10. **Scene board add-on.**
11. **Writing desk add-on** (writing mode, the entire script).
12. **AI agents add-on** (agent suggestions inbox and the AI import guide / Import a story window).
13. **Timeline chart add-on** (the chart itself: drawing, pointer, marks, legend, chart filters and tools). The biggest move: the core opens on the details panel and cast when it is missing.
14. **Wrap-up.** Full suite, a code review with `code-review-for-projects`, README and How to use, the handover folder (`user-data/creation-context/`), the owner's preferences folder.

Steps 7–13 each: move the feature's page parts (and server parts) into the add-on folder, leave a hook in the core, test the app **with and without** the add-on, commit.

## Where it stands (2026-12-09)
Steps 1–14 are done and committed, each with its tests: **196 server checks** (`tests/api_test.py`, including the local Python server's own 86-check scenario) and **434 page checks** in Chrome (`tests/page_test.py`: 41 of the Mac app's page tests plus 8 "taken out" tests, one per add-on, each shown to fail with its add-on installed). Steps 3 and 4 were done together. Step 15 (wrap-up) is the guides and notes; a full code review with `code-review-for-projects` is offered as a next step.

Known limits, on purpose: the website's pages describe the website (a folder or Google Drive), not this server; the writing desk keeps its markup in the core page (hidden), and the chart its layout styles, because they sit inside the page's layout.
