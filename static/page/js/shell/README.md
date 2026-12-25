# js/shell

What every page wears, after Pixel Studios. The story page and the stories screen (`static/home.html`) both include these files, so they use only `$`, `h()` and what the page says about itself in `SITE`.

- `icons.js`: the line pictures (`LINE`, `lineIcon`).
- `side-menu.js`: the left menu, its Saved and Settings buttons, and the small menu Settings opens.
- `popup-addresses.js`: `?popup=…`: each page lists its windows in `POPUPS`.
- `help-button.js`: **the "?" button**, the only one on the site (`helpButton(words)`, `withHelp(element, words)`). Instructions never stand on a page: they go behind one.
- `shortcut-settings.js`: Site Settings ▸ Shortcuts (the shortcuts themselves: `core/shortcuts.js`).
- `feature-flags.js`: Site Settings ▸ Feature flags.
- `site-settings.js`: Site Settings. To add a setting, add one entry to `SITE_SETTINGS`.

Styles: `css/shell.css`, `css/site-settings.css`, `css/help-button.css`, and `css/text-boxes.css` (every text box and list).
