# js/shell

What every page wears, after Pixel Studios. The story page and the stories screen (`static/home.html`) both include these files, so they use only `$`, `h()` and what the page says about itself in `SITE`.

- `icons.js`: the line pictures (`LINE`, `lineIcon`).
- `ask-again.js`: `fetchKept(url, options)`: a request that waits and asks again when the server says too many came in one minute.
- `side-menu.js`: the left menu, its Saved and Settings buttons, and the small menu Settings opens.
- `popup-addresses.js`: `?popup=…`: each page lists its windows in `POPUPS`.
- `help-button.js`: **the "?" button**, the only one on the site (`helpButton(words)`, `withHelp(element, words)`). Instructions never stand on a page: they go behind one.
- `hover-names.js`: **names on hover**: the label that says a button's name and what it does, from its `title`. Off in Site Settings or with its shortcut.
- `site-settings.js`: Site Settings, the page `/settings` (`static/settings.html`; its own files are in `page/settings/`). `openSettings(category)` goes there; in a read-only copy it opens a window. To add a setting, add one entry to `SITE_SETTINGS`.

Styles: `css/shell.css`, `css/site-settings.css`, `css/help-button.css`, `css/hover-names.css`, and `css/text-boxes.css` (every text box and list).
