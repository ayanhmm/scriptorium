# Connections page (add-on)

**Connections in the left menu** (the Relationships button): your characters and belongings as cards you can drag, with labelled links between them (*Parent of*, *Rival*, *Owns*, or your own words). Drag from a card's dot to another card to link them, click a link to change or remove it, **Tidy** lays the cards out (linked ones pull together), and zoom with − + / Fit, ⌥−/⌥+ or a pinch.

- `page/bar.js`: the bar along the top, with ＋ Add.
- `page/connections.js`: the page (put into the page's script where `<!--#addon connections js-->` marks its place).
- `page/connections.css`: its look.

**Without it:** Connections in the left menu and the Relationships button say *"The connections page cannot connect. Contact the app administrator to get it."*, and the chart stays. Nothing in your stories changes: the links and the cards' places are kept in the story (`index/links.json`) for when the add-on is back, and search still finds the links.

Uses from the core: `relEnt` / `relHas` (is it a character or a belonging?) and the view switch `setRel`, which asks `needAddon('connections')` first (`static/page/js/views/switching.js`).

## On its own

To use the Connections page without the rest of Scriptorium (Scriptorium itself can run at the same time):

- **Mac or Linux:** `./start.sh` in this folder (in a terminal: `cd` here, then `./start.sh`; `./start.sh 8000` for another port).
- **Windows:** double-click `start.bat`.

It builds Scriptorium if needed and opens it in your browser on port 7472 (or a free one if that is busy; the link it prints says which), on the Connections page with an example story. The left menu has only Connections and Settings; Save, Undo and the story's files are the same as in Scriptorium. Its stories and settings are kept here, in `user-data/` (never put in git). To stop it, press Ctrl+C in its window or close it. `NO_OPEN=1 ./start.sh` starts it without opening the browser. Both scripts use the part every add-on shares: `../addon-start.sh` and `../addon-start.bat`.
