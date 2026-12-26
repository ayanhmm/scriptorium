# Menus, look and interface conventions

The owner's taste for this app (general version: preferences folder `design/ui-and-ux.md`, `design/look-and-feel.md`).

## The shell (2026-12-24, after Pixel Studios)
- **A left menu and a top bar on every page** (`static/page/js/shell/`, shared by the story page and the stories screen): Home, the views as a picture above a name, Saved and Settings at the bottom. The View menu, the ‹ Stories button and the *Legend and help* strip are gone.
- **Site Settings** is one list, `SITE_SETTINGS`: a new site-wide choice is one entry there, never a line in a menu.
- **Every place has an address**: `/story/<name>/<view>`, then `open=<kind>.<id>`, `tab=`, `scene=<chapter>.<scene>`, `popup=<name>[.<part>]`; on the stories screen `popup=` and `q=`. A new window adds itself to `POPUPS`. Each view is a page, so a change of view is a step in the browser's history; the rest is written over the step it belongs to.

## Conventions since 2026-12-25
- **How to use something is never written on the page**: it goes behind the "?" (`helpButton`), beside the heading or box it is about. What stands there: a few words on the state of things, warnings, errors.
- **A shortcut is never written as fixed text**: `undoKey()`, `keyHint(cmd)`, `keyNote(cmd)`, because it can be changed.
- **No rule but `css/text-boxes.css` paints a text box or a list** (size and place are fine anywhere).
- Colours: `css/theme.css` for a story, `home/home.css` for Home; the same values. `--action` for filled buttons, `--link` for links, `--lift` for a card's shadow.
- **Every button has a `title`** (`Name: what it does`): `js/shell/hover-names.js` shows it as the site's label. A symbol stands alone only when everyone knows it; any other tool has its word. Tools of a kind share a button with a menu.
- An empty page: `.bigempty` (picture, a few words, one main button, a "?").

## Menus
- **Grouped, not long.** There is no File menu since 2026-12-26 (the owner: "we don't need that"). Its things are in **Settings** in the left menu:
  - **Import and export…** (`views/import-export.js`): a small window as Site Settings is, with two lists (Export: a copy, a viewable copy, Story Bible or script, the manuscript in either order; Import: a copy, agent suggestions), a line on what the chosen one does, and a button each. **Restore a previous version…** is a line of its own in the Settings menu. Reviewing is **See changes** above Save. Renaming a story is only on its card on Home. **Shortcuts** are only in Site Settings.
  - **View**: no menu since 2026-12-24; the views are in the left menu, light or dark in Site Settings.
  - **Elements** (a caption in the left menu, above Saved and Settings, since 2026-12-25): add chapters, manage chapters, locations, storylines, characters, belongings, groups.
- One separator style (`.msep`). A window opened from the Settings menu: class `ss-win`, its head from `siteWindow(d, id, title)` in `shell/site-settings.js` (✕, Esc and a click beside it close it).
- Mac menu commands reach the page as `window.__tlMenu(cmd)` → `MENU_CMDS`; ticks come back through the `state` message.

## Folding
- **Collapsible sections start collapsed** (2026-11-27): details panel scenes and side notes (each time an entry opens), the entire script on the writing desk (the first time), Jump to… chapters, scene-board cards. Anything opened on purpose (a jump, a search result, writing, a new scene) opens.
- Side panels (Filters, opened from the top bar, Cast, Formatting, Scene settings) and Cast groups keep the user's last choice (suggested to start collapsed too; not answered).

## Look
- CSS variables per theme; dark is chosen, not just inverted; `data-theme` when the user picks light/dark, `prefers-color-scheme` otherwise. Colour tokens: `--critical`, `--good`, `--warn`, `--s1`… (use them, not hex).
- The **stories screen** wears the website front page's look in all three versions (glow, six coloured story threads, the app icon beside a gradient title, glassy cards), in light and dark.
- **The top bar must fit at 1024 px** (a Changes button was removed once because it overflowed); it says nothing about saving (2026-12-26): the Save button at the bottom of the left menu does.
- Links rather than big buttons for secondary actions (Import a story… sits beside Add/remove folder…).
- Small warnings rather than pop-ups for things that went wrong in the background (`#autoWarn` for a failed autosave).

## Words
- **Chapter** (data key `moments` / `episode`), **belonging** (`weapons`), **location** (`places`), **callbacks** (`links`, once "foreshadowing"), **storylines** (`plotlines`). Plain, friendly sentences; say what happened and what to do.

## Website
- **Pictures and clips** (since 2026-12-26): `src/test/pictures/make_pictures.py` takes the guide's and the front page's again, from the app as it is. The front page is `static/landing.html` with `static/landing.css`.
- `/` front page: hero ("Plan every thread of your story."), **Start writing** buttons, feature sections with screenshots and short clips, *Write it together, safely*, *Easily import your existing stories*, privacy, feedback (only if configured). Each section has an address `/homepage/<route>`.
- `/choose-story` (the app on the web), `/import`, `/privacy`, `404`. A light/dark switch on these pages was **turned down** ("cool, not required").
