# The page's styles

One file per screen or part. `../page.html` includes them in order, and the order matters: a later rule wins.

| File | What |
|---|---|
| `theme.css` | colours (light and dark), the basics |
| `text-boxes.css` | how every text box and drop-down list looks, in the four styles of Site Settings (the stories screen too); no other rule paints a box |
| `help-button.css` | the "?" button and its pop-up (the stories screen too) |
| `shell.css` | the left menu (the stories screen includes it too) |
| `site-settings.css` | Site Settings (the stories screen too) |
| `topbar-saving.css` | the top bar, the save state, reviewing changes, agent suggestions |
| `history-merging.css` | History, the merge window, differences, who else is here |
| `panels-filters.css` | chips, panels, Filters |
| `cast.css` | the cast list and its pop-ups |
| `menus-popups.css` | menus and the colour picker |
| `details.css` | the details panel, names over time, appearances |
| `views-search.css` | the other views, Search |
| `rich-text.css` | written text and its editor |
| `scenes-notes.css` | foreshadowing, scenes, note cards |
| `chart-panels.css` | the chart's area, its tools, help, the writing desk's frame |
| `chart-table.css` | the chart's drawing, its tooltip, the table view |
| `page-menus.css` | the Sort and Contents buttons and their lists (Home includes it too) |
| `dialogs.css` | pop-up windows |
| `error-box.css` | the red error box under the top bar (js/shell/error-box.js), on every page |
| `dev-tools.css` | the name pop-up of Developer tools (js/shell/dev-tools.js), on every page |
| `left-behind.css` | the offer of unsaved edits a closed window left |
| `narrow.css` | a phone, or a window as narrow: the details panel and Cast lie over the view |
| `quick-open.css` | the ⌘K box (`js/shell/quick-open.js`) |
| `select-search.css` | the searchable list of long drop-downs (`js/shell/select-search.js`) |
| `long-lists.css` | long lists cut to 10 rows with a thin scroll bar (`js/shell/long-lists.js`) |
