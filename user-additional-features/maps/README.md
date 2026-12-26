# Maps (add-on)

**Map in the left menu**: draw your story's maps, laid out like Pixel Studios' drawing desk. The tools run along the top:
- **Select**, **Label** and **Fill**;
- **Shape ▾**: Rectangle, Rounded box, Ellipse, and Coast or region (click point after point, then close it); under them the landmarks: River, Road, Path, Border and Wall to draw point after point (each goes on its own layer), then every symbol of the packs with its picture and ★ your pieces: pick one, click the map where it goes, Esc stops;
- **Line ▾**: Straight line, Freehand, and River or road.

**Colours ▾** holds the fill (with quick terrain colours) and the line's colour, width and kind (plain, river, road, path, border or wall). The picked shapes' buttons come up under the board while something is picked. **This map ▾** renames, saves as a picture or removes the map. The layer you draw on is chosen at the side: Water, Land, Terrain, Rivers and roads, Borders, Symbols, Labels or Pins. Each layer can be shown, dimmed or hidden while you work, and moved forward or back, under **Layers**, which starts closed. **Trace a picture** lays a map you drew elsewhere faintly under the board, to draw over. A very large picture is made smaller when it is added (4000 pixels at most), and kept in the story's `images/` folder. The **?** in the bar says the same in short.

**Symbols** (in the Map tab, closed at first; the same ones as under Shape ▾) stamps mountains, forests, towns, temples, forts, castles, bridges, ships, a compass, a scale bar and more. They come from the packs in this folder's **`user-map-symbols/`** (one `.json` file per pack, read each time the desk opens, as Pixel Studios' drawing desk reads its ready-made shapes):

```json
{ "name": "Himalayan pack", "order": 2, "categories": [ { "name": "Peaks", "viewBox": "0 0 100 100",
  "symbols": [ { "name": "Glacier", "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 100 100\">…</svg>" } ] } ] }
```

Only plain shapes are taken from a pack: paths, circles, ellipses, rectangles, lines and polygons, with plain colours. Scripts, pictures, links, text, event handlers and `url(…)` are left out, and a pack that can't be read is named under Symbols. **★ Your pieces** sit with them: pick shapes on the map (⇧-click for several), press Keep as piece, and they can be stamped on any map.

The **Places** tab lists the story's locations in folding groups. Drag one onto the map, or press Pin and click the map. A location has **one pin on each map**, so a palace can be on the world map and the city map. Pins are kept as fractions of the map's size, so a sharper scan keeps them in place. A pin carries its location's name, so renaming the location renames the pin. Drag a pin to move it. Click it to open the location's details, or the map it opens: a pin can **open another map**, such as a city on the world map opening the city's own, with a **‹** back to where you came from.

The **Journeys** tab puts a chapter slider under the map. Every character the chart shows (its Filters, and who is shown or hidden in Cast) is a dot at their location's pin. ◀ ▶▏ step through the chapters and ▶ plays them. The characters travel along a road or river drawn from one pin to the other, or go straight when there is none.

**This map ▾** saves the map as a picture, SVG or PNG: the layers shown now and the pins with their names, without the traced picture. The PNG is twice the map's size.

A map is shapes, not paint. Each shape is kept as its kind, points and colours in the story's own file `index/maps.json`, so it stays sharp at any zoom. It's saved, merged with a co-writer's drawing shape by shape, kept in History, and undone one change at a time like the rest of the story.

- `page/`: the desk, one file per job: `shapes.js` (drawing shapes), `view.js`, `toolbar.js` (the bar and what it opens), `side-panel.js`, `symbols.js`, `places-pins.js`, `journeys.js`, `export.js`, `editing.js`, `wiring.js` (put into the page's script where `<!--#addon maps js-->` marks its place). It tells the core about its view with `addOnView(…)`, so the core's View menu, the address (`?view=map`), undo and redrawing list it without naming it.
- `page/maps.css`: its look.
- `server/` (`MapsAddOn`, `SymbolPackDao`): `GET /api/maps/symbols`, the packs as they are (never through a shortcut, 4 MB each at most), built with the app by run.sh.
- `user-map-symbols/map-symbols.json`: the desk's own pack (27 symbols); add more beside it.

**Without it:** View has no Map, and `/story/<name>/map` shows the chart. A story's maps stay in it untouched: the core checks and keeps `maps` (`validMaps` in `static/page/js/checks/map-checks.js`), and saves them in `index/maps.json` as before. The pins, symbols and your pieces stay too.

**Needs:** the **Pictures** add-on only for Trace a picture (it stores the picture); without it, that button says Pictures cannot connect.

## On its own

To use Maps without the rest of Scriptorium (Scriptorium itself can run at the same time):

- **Mac or Linux:** `./start.sh` in this folder (in a terminal: `cd` here, then `./start.sh`; `./start.sh 8000` for another port).
- **Windows:** double-click `start.bat`.

It builds Scriptorium if needed and opens it in your browser on port 7471 (or a free one if that is busy; the link it prints says which), on Maps with an example story. The left menu has only the Map and Settings; Save, Undo and the story's files are the same as in Scriptorium. Its stories and settings are kept here, in `user-data/` (never put in git). To stop it, press Ctrl+C in its window or close it. `NO_OPEN=1 ./start.sh` starts it without opening the browser. Both scripts use the part every add-on shares: `../addon-start.sh` and `../addon-start.bat`.
