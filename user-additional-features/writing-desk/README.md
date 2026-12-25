# Writing desk (add-on)

**Writing in the left menu** (⌥W), or **✎ Write** on a scene: one scene at a time with everything else out of the way, or **Show entire script** for every scene on one page (chapters and scenes fold like dropdowns). The bar at the top names the chapter and scene, jumps to any scene, steps to the next or previous one (in reading order or in the order things happen), and changes the text size; the **Scene settings** panel on the left holds the scene's status, place, storylines and snapshots; names, side notes and callbacks clicked in the text open in a tab on the right. Esc leaves.

- `page/`: the desk: `scene-bar-side.js` (a scene's settings and the side tab), `open-close-zoom.js`, `whole-script.js` (the entire script), `wiring.js` (buttons and keys) (put into the page's script where `<!--#addon writing-desk js-->` marks its place).
- `page/writing-desk.css`: its look. (The page keeps its markup, hidden, and the two rules that hide it.)

**Without it:** Writing in the left menu, ⌥W, **✎ Write** and the `/story/<name>/writing` address say *"The writing desk cannot connect. Contact the app administrator to get it."*; scenes are still written in the details panel (Plot tab), and nothing in your stories changes.

Uses from the core: `WR` (the scene being written, null when the desk is closed: every place that reacts to the desk checks it first), `pinchZoom`, `scenesOfChapter`, `flatScenes`, the details panel's builders.
