# The page's script, by job

One script in one function: `../page.html` includes the parts in the order they run, which is not the order of the folders.

| Folder | What |
|---|---|
| `core/` | opening and add-on checks, validation, shared state, derived data, story order, arcs and their window |
| `checks/` | is this a story? (what is loaded or imported is checked here), the map checks, size limits |
| `chart/` | what the rest of the page asks of the chart: geometry, marks, drawing, pointer, editing the chart |
| `saving/` | the story in its files, undo, saving, lost saves, who else is here, loading text when needed, autosave, fingerprints |
| `merging/` | who changed what, paragraphs, merging, the merge window, reviewing changes, agent suggestions |
| `cast/` | the cast list, its tools and colour pop-ups |
| `filters/` | Filters, the caption, the table view |
| `dialogs/` | the windows for chapters, places, characters, belongings and groups |
| `details/` | the details panel: its head and tabs, appearances, names and belongings, notes, your own tabs |
| `text/` | written text: markup, the editor and its toolbar, a tab's text |
| `scenes/` | foreshadowing, scene status and storylines, snapshots, small scene helpers |
| `shell/` | what every page wears, the stories screen too: the left menu, Site Settings, pop-ups in the address, line pictures ([shell/README.md](shell/README.md)) |
| `views/` | the story's left menu, view addresses and menus, filters and order in the address (`menu-addresses.js`), the plot tab, switching views, zoom, the top bar's buttons, the words behind each view's "?" (`view-help.js`), what is wired up at start |
| `export/` | copies, the story bible, script export and help, search |
| `start.js` | the last part: starts the page and closes the function |
