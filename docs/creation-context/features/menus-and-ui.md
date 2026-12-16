# Menus, look and interface conventions

The owner's taste for this app (general version: preferences folder `design/ui-and-ux.md`, `design/look-and-feel.md`).

## Menus
- **Grouped, not long**: submenus that open to the side. The page's File menu (browser) and the Mac menu bar have the same structure:
  - **File**: Save (Mac), Review Unsaved Changes…, **Autosave ▸** (Off / Every 2, 5, 10 Minutes, ticked), Rename Story…, Restore a Previous Version… (Mac only, so it can't be pressed by accident), then **Export ▸** (a Copy, a Viewable Application Copy, Story Bible or Script), **Import ▸** (a Copy, Agent Suggestions), **Compile ▸** (Reading / Chronological Order), then the folder commands (Mac). **No "All Stories"**: the ‹ Stories button does it.
  - **View**: Timeline Chart, Scene Board, Connections, Table View, Writing Desk, **Appearance ▸** (Match System / Light / Dark).
  - **Elements**: add chapters, manage chapters, locations, storylines, characters, belongings, groups.
- Page flyouts: `subMenuItem(label, list)` (hover, click or → opens; ← goes back; touches its line with a 220 ms grace so the pointer can cross; flips left near the edge). One separator style (`.msep`).
- Mac menu commands reach the page as `window.__tlMenu(cmd)` → `MENU_CMDS`; ticks come back through the `state` message.

## Folding
- **Collapsible sections start collapsed** (2026-11-27): details panel scenes and side notes (each time an entry opens), the entire script on the writing desk (the first time), Jump to… chapters, scene-board cards. Anything opened on purpose (a jump, a search result, writing, a new scene) opens.
- Side panels (Filters, Cast, Formatting, Scene settings) and Cast groups keep the user's last choice (suggested to start collapsed too; not answered).

## Look
- CSS variables per theme; dark is chosen, not just inverted; `data-theme` when the user picks light/dark, `prefers-color-scheme` otherwise. Colour tokens: `--critical`, `--good`, `--warn`, `--s1`… (use them, not hex).
- The **stories screen** wears the website front page's look in all three versions (glow, six coloured story threads, the app icon beside a gradient title, glassy cards), in light and dark.
- **The top bar must fit at 1024 px** (a Changes button was removed once because it overflowed); the save status is one line, *Unsaved changes ▸* opens the review.
- Links rather than big buttons for secondary actions (Import a story… sits beside Add/remove folder…).
- Small warnings rather than pop-ups for things that went wrong in the background (`#autoWarn` for a failed autosave).

## Words
- **Chapter** (data key `moments` / `episode`), **belonging** (`weapons`), **location** (`places`), **callbacks** (`links`, once "foreshadowing"), **storylines** (`plotlines`). Plain, friendly sentences; say what happened and what to do.

## Website
- `/` front page: hero ("Plan every thread of your story."), **Start writing** buttons, feature sections with screenshots and short clips, *Write it together, safely*, *Easily import your existing stories*, privacy, feedback (only if configured). Each section has an address `/homepage/<route>`.
- `/choose-story` (the app on the web), `/import`, `/privacy`, `404`. A light/dark switch on these pages was **turned down** ("cool, not required").
