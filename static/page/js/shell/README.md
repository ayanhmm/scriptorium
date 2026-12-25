# js/shell

What every page wears, after Pixel Studios. The story page and the stories screen (`static/home.html`) both include these files, so they use only `$`, `h()` and what the page says about itself in `SITE`.

- `icons.js`: the line pictures (`LINE`, `lineIcon`).
- `side-menu.js`: the left menu, its Saved and Settings buttons, and the small menu Settings opens.
- `popup-addresses.js`: `?popup=…`: each page lists its windows in `POPUPS`.
- `help-button.js`: **the "?" button**, the only one on the site (`helpButton(words)`, `withHelp(element, words)`). Instructions never stand on a page: they go behind one.
- `hover-names.js`: **names on hover**: the label that says a button's name and what it does, from its `title`. Off in Site Settings or with its shortcut.
- `error-box.js`: **the error box**, the red box under the top bar for failures (`showError(message, {method, path, status, answer})`), with Copy full error, and "Scriptorium isn't answering" (`serverAnswered(false)`) until the server answers. Ordinary notices stay toasts. Its logic is checked under plain Node in `src/test/checks/page_logic/`.
- `page-access.js`: reading the page without sight or a mouse: the skip link ("Skip to the page", the first stop of Tab, which puts the focus on the page itself: `mainOfPage()`), and every open window named by its heading (`aria-labelledby`). A story's tab title ("Scenes · <story>") is set in `saving/undo.js`.
- `dev-tools.js`: **Site Settings ▸ Developer tools**, where the settings file allows the built-in part `developer-tools`: ⌥⇧-click names what you click (Copy as a prompt), Copy page state (an item in the Settings menu, `devMenuItems()`), Show errors on screen (into the error box). Each off at first; one that is off adds no listener.
- `site-settings.js`: Site Settings, the page `/settings` (`static/settings.html`; its own files are in `page/settings/`). `openSettings(category)` goes there, and `openGuide(part)` to the user's guide (`/guide`, `static/guide.html`, `page/guide/`), whose Back returns to the page it was opened from; in a read-only copy it opens a window. To add a setting, add one entry to `SITE_SETTINGS`.

Styles: `css/shell.css` (the skip link's too), `css/error-box.css`, `css/site-settings.css`, `css/help-button.css`, `css/hover-names.css`, and `css/text-boxes.css` (every text box and list).
Styles: `css/shell.css`, `css/error-box.css`, `css/dev-tools.css`, `css/site-settings.css`, `css/help-button.css`, `css/hover-names.css`, and `css/text-boxes.css` (every text box and list).
