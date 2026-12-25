# Connections page (add-on)

**Connections in the left menu** (the Relationships button): your characters and belongings as cards you can drag, with labelled links between them (*Parent of*, *Rival*, *Owns*, or your own words). Drag from a card's dot to another card to link them, click a link to change or remove it, **Tidy** lays the cards out (linked ones pull together), and zoom with − + / Fit, ⌥−/⌥+ or a pinch.

- `page/bar.js`: the bar along the top, with ＋ Add.
- `page/connections.js`: the page (put into the page's script where `<!--#addon connections js-->` marks its place).
- `page/connections.css`: its look.

**Without it:** Connections in the left menu and the Relationships button say *"The connections page cannot connect. Contact the app administrator to get it."*, and the chart stays. Nothing in your stories changes: the links and the cards' places are kept in the story (`index/links.json`) for when the add-on is back, and search still finds the links.

Uses from the core: `relEnt` / `relHas` (is it a character or a belonging?) and the view switch `setRel`, which asks `needAddon('connections')` first (`static/page/js/views/switching.js`).
