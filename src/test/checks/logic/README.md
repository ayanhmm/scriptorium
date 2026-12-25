# checks/logic

The page's pure logic, checked under plain Node with no browser: `node src/test/checks/logic/run.js` (`src/test/check-pages.sh` runs it, so GitHub does too).

- `run.js`: runs every `*_logic.js` here. `load(file, names)` lifts the named top-level functions (or `var` lines) out of a page script by their text, since the page's script is one function split over files.
- `select_logic.js`: searchable drop-downs (item 5): accent-insensitive matching, the keys of the open list, where it opens (upward near the bottom, never wider than a phone's window).
- `lists_logic.js`: long lists (item 4): where a list is cut after its 10th line, a grid counted by lines; how dragging near an edge scrolls.
