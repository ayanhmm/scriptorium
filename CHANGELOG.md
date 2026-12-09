# Changelog: Scriptorium

Every feature of the app in the order it was built, with the date it was finished, what it does for you, and a ready commit message. The same list drives [COMMIT-PLAN.md](COMMIT-PLAN.md), which says what to put in each commit.

Dates are 2026-11-17 and 2026-11-18 (the app was built in two days of sessions). Times come from the saved source snapshots in `history/`. Entries are small on purpose: one feature, one commit.

## F0 · Foundation (before the first snapshot)

- A native macOS app (Swift + WKWebView, system frameworks only, no network) around one page, `app-src/template.html`.
- The chart: rows are places, columns are chapters, one coloured line per character or belonging; positions mean "from this chapter on, they are here". Cast list, Edit mode, drag to place, marks, shared (braided) lines, filters on groups.
- Data in `user-data/data.json` with rolling backups; `timeline.py` data tool (built from `app-src/timeline.src.py`); a hidden test harness (`--test-script`, `--smoke`).
- Suggested commit: `feat: initial timeline app (chart, cast, edit mode, native shell)` = `history/states/00_v4` (the earliest saved state).

## F1 · Groups, filters, aliases and theme (data v4)
*finished 2026-11-17 17:06*

- Characters, belongings and places belong to **groups** you can add, rename, recolour and give an icon from a 28-icon catalogue (Groups… dialog).
- **Custom filters** (named sets of characters) switched on from the Filters panel.
- **Aliases**: a character can have another chart name from a chapter on.
- Light / dark / system appearance; rename in place; popover and menu helpers.
- Data file becomes version 4 (`groups`, `filters`, `aliases`); old files are upgraded on load (JS and Python validators).
- Suggested commit: `feat: groups, filters, aliases and theme (data v4)`

## F2 · Details panel: tabs, side notes, pictures (data v5)
*finished 2026-11-17 17:25*

- A right-hand **details panel** for every chapter, character, belonging and place, with user-editable **columns (tabs)**.
- Text, Plot, Side notes and Pictures columns; pictures are resized, stored in `user-data/images/` and shown through a custom URL scheme.
- `[words](#n:id)` links tie words to side notes; hover/jump helpers.
- Data gains `tabs` and `details`; `tabsRev` migrations begin.
- Suggested commit: `feat: details panel with tabs, side notes and pictures`

## F3 · Mini icons, scenes with folding headings, link chips
*finished 2026-11-17 17:46*

- Every item gets a small coloured **mini icon** inside its mark (`drawMini`).
- Plot column holds **scenes** (title + text, fold/unfold); an old plot text becomes Scene 1.
- Linked words show as chips under the text; jump from a note to its words.
- Suggested commit: `feat: mini icons and plot scenes`

## F4 · Shared columns across kinds, one-column table
*finished 2026-11-17 19:29*

- A column has the **same id and name everywhere** it is used; **Add a column…** offers the existing ones.
- Table view can list **one column across everything** (`col:<id>`).
- Suggested commit: `feat: shared columns and one-column table`

## F5 · Rich text editor
*finished 2026-11-17 19:39*

- Font, size, bold, italic, underline, strike, text colour, highlight, clear formatting in every text box, scene and note.
- Stored as plain text with markers (`⟦b⟧`, `⟦c:#hex⟧`, `⟦f:key⟧`, `⟦z:…⟧`…); renderer `markupInto`, serializer `serializeRich`.
- Suggested commit: `feat: rich text editing`

## F6 · Trackpad pinch zoom on the chart
*finished 2026-11-17 20:12*

- Pinch (or ctrl+scroll) zooms the chart around the fingers.
- Suggested commit: `feat: pinch zoom on the chart`

## F7 · Arcs and sub-arcs
*finished 2026-11-17 20:27*

- Group consecutive chapters into **arcs**, and sub-arcs inside them, in two header rows (drag to make, click to rename/colour/remove).
- `cleanSpans` keeps them well-formed (no overlaps, sub-arcs inside arcs) in JS and Python.
- Suggested commit: `feat: arcs and sub-arcs`

## F8 · Appearances tab and 'mark from the text'
*finished 2026-11-17 20:35*

- Chapters list the characters, belongings and places that **appear** in them; names written in the plot can be marked automatically (aliases included).
- Characters/belongings/places show 'Appears in…' footers.
- Suggested commit: `feat: appearances per chapter`

## F9 · Premise column and chapter tooltips
*finished 2026-11-17 20:50*

- Chapters' first column becomes **Premise**; hovering a chapter name shows its premise and arc.
- Suggested commit: `feat: premise column and chapter tooltips`

## F10 · Drag arc edges
*finished 2026-11-17 21:11*

- Resize an arc or sub-arc by dragging its ends (blue preview = allowed, red = refused).
- Suggested commit: `feat: drag arc edges`

## F11 · Chart names by chapter span; formatting toolbar
*finished 2026-11-17 21:27*

- A chart name applies **from one chapter to another** (`aliases` with `to`).
- One shared **formatting toolbar** for all editors; dropdown menus (font, size, add-column).
- Suggested commit: `feat: alias spans and shared formatting toolbar`

## F12 · Real-time pinch, rename in place, Formatting panel
*finished 2026-11-17 21:40*

- Pinch redraws the chart every frame with the spot under the fingers held still.
- Double-click a name or a tab to rename it; the toolbar becomes a collapsible **Formatting** panel; Appearances show 'as “alias”'.
- Suggested commit: `feat: smoother pinch, rename in place, formatting panel`

## F13 · Belongings carried, resizable panels
*finished 2026-11-17 21:54*

- A character's **Weapons & abilities** column lists belongings carried, by chapter span (`arms`).
- Resizable Cast column, resizable place-name width and chapter-name height, dropdown footers.
- Suggested commit: `feat: belongings carried and resizable panels`

## F14 · Owners column and one-press 'Mark from the text'
*finished 2026-11-17 22:01*

- A belonging's **Owners** column edits the same list as each character's.
- Marking appearances adds names only (never removes); Filters live in the Cast column.
- Suggested commit: `feat: owners column and one-press marking`

## F15 · Offer the old name as an alias; note hover tips
*finished 2026-11-17 22:09*

- Renaming a character offers to keep the old name as an alias.
- Hovering linked words shows the side note.
- Suggested commit: `feat: keep old names as aliases, note tooltips`

## F16 · Note comments; resizable details panel
*finished 2026-11-17 22:19*

- Side notes get **titles and comments**; the details panel can be dragged wider; default 'Not born' and 'Dead' places; restyled toasts.
- Suggested commit: `feat: note comments and resizable details panel`

## F17 · Chapter focus
*finished 2026-11-17 22:29*

- Show only what **appears in one chapter**, with the places that go with it on top (Filters ▸ Chart).
- Suggested commit: `feat: chapter focus`

## F18 · Dialogue lines in scenes
*finished 2026-11-17 22:40*

- A 💬 button writes `Name :: speech` lines with a hanging indent; stored as `⟦dn⟧name⟦/dn⟧speech`.
- Suggested commit: `feat: dialogue lines in scenes`

## F19 · Dialogue polish and double-click editing
*finished 2026-11-17 22:48*

- Dialogue names and speech are normal editable text; double-click a scene, heading, text or comment to edit it; long words wrap.
- Suggested commit: `feat: dialogue polish and double-click to edit`

## F20 · Click outside to finish editing
*finished 2026-11-17 22:56*

- Clicking outside the box being edited closes edit mode (no 'Done' needed).
- Suggested commit: `feat: click outside closes editing`

## F21 · Speaker picker and plain dialogue font
*finished 2026-11-17 23:03*

- Selecting text and pressing 💬 moves it into the dialogue; double-click a speaker to change it; dialogue uses a plain common font.
- Suggested commit: `feat: speaker picker`

## F22 · Side notes fold like scenes
*finished 2026-11-17 23:17*

- Each side note folds (▾/▸); Open all / Close all.
- Suggested commit: `feat: foldable side notes`
- Suggested tag: **v0.5 — the details panel era**

## F23 · Search everything, story bible and script export, scene drag
*finished 2026-11-17 23:27*

- **⌘F** searches names, aliases, premises, scenes, dialogue, notes and comments.
- **Export Story Bible or Script…** (⌥⌘E) writes Markdown or HTML.
- Drag a scene's handle to reorder scenes.
- Suggested commit: `feat: search, story bible export and scene reordering`

## F24 · Scenes board
*finished 2026-11-17 23:33*

- A board of every scene, one column per chapter; drag cards between chapters (their linked notes are copied along). View ▸ Scenes Board (⌘J).
- Suggested commit: `feat: scenes board`

## F25 · Board zoom and additive filters
*finished 2026-11-17 23:39*

- Zoom the board (buttons, ⌘+/−/0, pinch).
- Filters are **additive**: add more people next to a filter with one click.
- Suggested commit: `feat: board zoom and additive filters`

## F26 · Docs, screenshots; Cast boxes follow filters
*finished 2026-11-17 23:49*

- README rewritten into 22 sections with screenshots made from a demo copy of the data; the Cast boxes show what you actually see.
- Suggested commit: `docs: rewrite the guide with screenshots; fix: cast boxes follow filters`

## F27 · Reorder chapters from the chart and the board
*finished 2026-11-18 00:01*

- Drag a chapter heading on the chart or the board; both stay in sync (`moveChapter`); arcs keep their real members.
- Suggested commit: `feat: reorder chapters from chart and board`

## F28 · Scene status, storylines, foreshadowing
*finished 2026-11-18 01:43*

- Every scene has a **status** and can sit on **storylines** (a list of its own, like places).
- A **Foreshadowing** tab links a setup in one chapter to its payoff in another, two-way, down to scenes (`links`).
- Scenes board gets a progress bar and filters.
- Suggested commit: `feat: scene status, storylines and foreshadowing links`

## F29 · Chronological order (scene times)
*finished 2026-11-18 02:15*

- Each scene has a float **chronological order**; new scenes get the mean of their neighbours.
- A top-bar toggle turns the chart's columns into **scenes in the order things happen**; drag a scene along the top to re-time it.
- Status shows as the colour of a scene's left edge; storylines as its subheading.
- Suggested commit: `feat: chronological order for scenes`

## F30 · Locations on scenes, anchored foreshadowing, scene positions, ages, relationships, manuscript
*finished 2026-11-18 09:59*

- **Foreshadowing tied to words** (`[words](#f:id)`, ⇋ button); a scene can have a **place**; scene-level **positions** that apply to one scene only (chronological view is editable); **storyline filter** on the chart; **ages** (baby … elder) per chapter and per scene.
- **Relationships page** (drag cards, drag from one to another to link).
- **Compile to Manuscript** (File menu only, reading or chronological order).
- UI words: story time → chronological order, plotlines → storylines; speaker change only while editing.
- Suggested commit: `feat: anchored foreshadowing, scene positions, ages, relationships, manuscript compile`

## F31 · Belongings on the relationships page; belongings rename; zoom
*finished 2026-11-18 10:16*

- UI word **weapons → belongings**; belongings can be put on the relationships page and linked to characters.
- Pinch zoom on the relationships page; chronological order shows **only scenes**.
- Suggested commit: `feat: belongings on relationships page; rename weapons to belongings`

## F32 · Undo and redo that never act out of sight
*finished 2026-11-18 10:38*

- Undo/redo explain what they did (box at bottom left); a change that is not on screen is **shown first, then applied on the second press**.
- Relationships page gets Undo/Redo; belongings can be shown, greyed out or hidden there.
- Suggested commit: `feat: safe undo/redo with explanations`

## F33 · Bible/search additions, snapshots, writing mode
*finished 2026-11-18 10:59*

- Story bible includes relationships, ages and scene places; search finds them.
- **Scene snapshots** (named copies; compare line by line; restore).
- **Writing mode**: one scene, everything else out of the way.
- Suggested commit: `feat: scene snapshots, writing mode, richer bible and search`

## F34 · View menu, Scene settings, write-order arrows
*finished 2026-11-18 11:11*

- One **View** dropdown replaces separate Scenes/Relationships/Table buttons.
- Writing mode gets a Scene settings panel and ◀ ▶ that follow reading or chronological order.
- Suggested commit: `feat: view menu and writing-mode scene settings`

## F35 · Writing layout: top bar, left settings, right notes tab
*finished 2026-11-18 11:21*

- Chapter and scene names split in the top bar; Scene settings as a vertical menu on the left; **linked words open a tab on the right** (notes, foreshadowing, appearances).
- Suggested commit: `feat: writing mode layout with side tab`

## F36 · Storyline descriptions; unspecified foreshadow chapter; side-tab-only navigation
*finished 2026-11-18 11:36*

- Storylines get descriptions (hover).
- A foreshadowing link's other chapter can be **not specified**.
- In writing mode nothing opens over the writing area; Back button on the side tab.
- Suggested commit: `feat: storyline descriptions and writing-mode side tab navigation`

## F37 · Typewriter default font, numeric sizes, Back on the details panel
*finished 2026-11-18 11:51*

- Default text is Typewriter at 12; **font sizes are numbers**.
- Details panel gets a **Back** button; View menu names chosen (Timeline Chart, Scene Board, Connections, Table View, Writing Desk).
- Suggested commit: `feat: typewriter default, numeric font sizes, back button, view names`

## F38 · Jump menu, Edit tools menu, forward buttons, 3-state Cast boxes
*finished 2026-11-18 12:10*

- Write bar **Jump to…**; top-bar **Edit tools** menu; ◀ ▶ symbol buttons on the right tabs; Cast boxes cycle shown → blacked out → hidden also next to a filter.
- Suggested commit: `feat: jump menu, edit tools menu, forward buttons`

## F39 · Arc descriptions, groups as dropdowns, one Columns dialog
*finished 2026-11-18 12:19*

- Arcs/sub-arcs get descriptions (hover; shown in Scene settings); Groups dialog sections are dropdowns; the editing-tools row is replaced by the top-bar menu; **Edit tools ▸ Columns…** for every kind.
- Suggested commit: `feat: arc descriptions, grouped dialogs, columns dialog`

## F40 · Locations (wording), hint heading, columns button removed
*finished 2026-11-18 12:27*

- UI word **places → locations**; the edit hint strip gets the heading '✎ Editing'; Columns… removed from the details panel head.
- Suggested commit: `chore: rename places to locations in the UI; tidy the details panel`
- Suggested tag: **v1.0 — current state**

## F41 · A generic story app: nothing story-specific in the code
*finished 2026-11-18*

- The app is no longer tied to one story. **The name of the story is data** (`meta.title` in `user-data/data.json`, shown as the heading, in the window title and in every export; double-click the heading to set it).
- **Product name** is `APP_NAME` in `template.html` ("Story Timeline"); the app bundle, executable and data tool take their names from it (`Story Timeline.app`, `timeline.py`, `user-data/timeline.html`, internal bridge names `tl…`).
- New stories start **empty** with generic groups (Main characters, Supporting characters, Antagonists, Others); the old seeding from one story's notes, its character/belonging/location lists and the v2 migration are gone.
- Examples, placeholders and relationship presets in the UI are generic; export file names use the story's name.
- Suggested commit: `refactor: make the app story-agnostic (story name and content live in user data)`

## F42 · Relative paths: the app finds its data next to itself
*finished 2026-11-18*

- The data folder is no longer baked into the app at build time. The app looks in the folder it sits in (`user-data/`), so the whole folder can be moved or copied anywhere and each copy is its own story.
- A folder chosen with "Choose data folder…" is remembered only for that copy of the app; a copy with no `user-data/` starts a new empty story there.
- Suggested commit: `fix: resolve the data folder relative to the app instead of a baked absolute path`

## F43 · Screenshots from a made-up story
*finished 2026-11-18*

- All 18 pictures in `docs/screenshots/` are retaken from a small invented story ("The Salt Road": a few characters, two belongings, six locations, eight chapters), so nothing from the author's own story is in the repository.
- Suggested commit: `docs: retake the screenshots from a fictional demo story`

## F44 · The app is called Scriptorium
*finished 2026-11-18*

- The product name (`APP_NAME` in `template.html`) is now **Scriptorium**; the app bundle, executable, window title, permission messages and docs follow from it (`Scriptorium.app`). The bundle id is `local.scriptorium`; saved settings were copied over from the old id.
- Suggested commit: `chore: rename the app to Scriptorium`

## F45 · Writing desk: Show entire script
*finished 2026-11-18*

- A **Show entire script** checkbox in the writing bar puts every scene of the story on one scrolling page, each in its own writing box under a chapter heading (reading or chronological order, as chosen), instead of one scene at a time.
- Writing anywhere on the page saves as usual; the scene you are in drives the top bar, Scene settings and the right-hand tab. **Jump to…** and **◀ ▶** scroll to a scene without rebuilding the page, and the word count adds the script total. The choice is remembered.
- Suggested commit: `feat: writing desk shows the entire script on one page`

## F46 · Elements menu, writing-desk zoom, entire script reads first
*finished 2026-11-18*

- The top-bar **Edit tools** menu is now **Elements** (button, menu title, messages, guide).
- The writing desk zooms its text: **pinch** (or ctrl + scroll) on the trackpad, **⌘+ / ⌘−**, or the **− 100% +** control in the writing bar; the size is remembered and applies to one-scene and whole-script views alike.
- **Show entire script** now opens in reading mode. Double-click a scene's text or press its **✎ Edit** button to write in it; clicking outside it, or **Done**, goes back to reading. Only one scene is edited at a time.
- Suggested commit: `feat: elements menu, writing desk zoom, reading mode for the entire script`

## F47 · Smaller scene headings; fold chapters and scenes in the entire script
*finished 2026-11-18*

- Scene headings on the writing desk are smaller (15 px at 100%, still scaled by the zoom).
- In **Show entire script**, every chapter and every scene folds like a dropdown (click the heading or its ▾); **Close all** / **Open all** at the top; jumping to or editing a scene opens it.
- Suggested commit: `feat: foldable chapters and scenes in the entire script; smaller scene headings`

## F48 · Entire script: location and storylines, compact folds; word count and toolbar icons
*finished 2026-11-18*

- **Show entire script**: each scene shows its location and storylines under its heading (they follow changes in Scene settings); the folded chapter and scene rows are much tighter.
- The word count (`n words here · m in the script`) moved from the writing bar to the top of **Scene settings**.
- Three Formatting-bar buttons get proper line icons: tie to another scene (two linked boxes), remove a link (broken chain) and mark appearances (person with a check).
- Suggested commit: `feat: scene location and storylines in the entire script; word count in scene settings; clearer toolbar icons`

## F49 · Foreshadowing is now called Callbacks; one set of toolbar icons
*finished 2026-11-18*

- The chapter column, toolbar hint, scene field, search results, story-bible section and guide say **Callbacks** instead of Foreshadowing (a setup in one place, its callback or payoff in another). Files saved with the old column name are updated when opened (`tabsRev` 12); internal ids are unchanged.
- The Formatting bar's dialogue and link buttons join the tie-to-another-scene, remove-link and mark-appearances buttons as one set of line icons, all the same size and aligned with the text buttons.
- All guide screenshots retaken (`16-callbacks.png` replaces `16-foreshadowing.png`).
- Suggested commit: `refactor: rename foreshadowing to callbacks; unify toolbar icons`

## F50 · Several stories: a first screen to pick or start one
*finished 2026-11-18*

- The app opens on a **stories screen** (`app-src/home.html`): one card per story with its name, chapter / character / scene / word counts and when it was last edited, a **New story** card, and **Rename**, **Duplicate** and **Delete…** (to the Trash, after asking) on each card. A **Find a story** box appears with more than six stories.
- Every story is a folder of its own inside `user-data/` (`data.json`, `backups/`, `images/`, `timeline.html`). A single story kept directly in `user-data/` by earlier versions is moved, untouched, into its own folder on first launch, with its settings.
- **‹ Stories** in the top bar and **File ▸ All Stories…** (⇧⌘O) save the open story and return to the list. View settings (hidden groups, zoom, theme, filters…) are now remembered per story.
- **File ▸ Choose Stories Folder…** replaces Choose Data Folder; `timeline.py` gains `--list` and `--story NAME`.
- Suggested commit: `feat: stories screen; one folder per story`

## F51 · New story can start with example elements
*finished 2026-11-18*

- The **New story** dialog has a **Start with example elements** checkbox (ticked by default only when there are no stories yet). Ticked, the new story starts with a few made-up names only (`app-src/demo-story.json`, bundled in the app): groups, characters, belongings, locations, chapters and storylines. Nothing is plotted on the chart and no descriptions, scenes, arcs, relationships or notes are included. Unticked, it starts empty as before. Either way it carries the name you typed.
- Suggested commit: `feat: optional example elements when creating a story`

## F52 · Back button carries the story name; Filters as dropdowns; no top-bar Edit; Legend and help button
*finished 2026-11-18*

- The **‹ Stories** button and the story's name are one button, **‹ <story name>**, that goes back to the stories. Renaming moved to **File ▸ Rename Story…** (⌥⌘R) and the card's **Rename** (double-clicking the heading no longer renames, since pressing it now goes back).
- The **Filters** panel's sections (*Show or hide*, *Custom filters*, *Storylines*, *Chart*) are dropdowns, closed until opened; which ones are open is remembered.
- The top-bar **Edit** button is gone: Edit only applies to the timeline chart, which has its own **✎ Edit** button (and ⌘E, which now says so in the other views).
- **Legend and help** is a button at the bottom of the window that opens a window of its own instead of a folding panel.
- Suggested commit: `refactor: story name in the back button; filters as dropdowns; legend as a button; drop the top-bar edit button`

## F53 · Filters dropdowns on one line
*finished 2026-11-18*

- The four Filters dropdowns (*Show or hide*, *Custom filters*, *Storylines*, *Chart*) now sit side by side on a single line instead of stacked; the one you open (only one at a time) shows its list underneath, so the closed panel is one thin row.
- Suggested commit: `refactor: filters dropdowns on one line`

## F54 · Cast list groups as dropdowns
*finished 2026-11-18*

- Each group in the Cast list is a dropdown: click its heading (▾) to fold its names away or open them again. Which groups are folded is remembered per story; searching opens whatever matches; dropping a name on a folded heading still moves it into that group.
- Suggested commit: `feat: cast groups fold like dropdowns`

## F55 · Close all / Open all for the Cast groups
*finished 2026-11-18*

- A **Close all / Open all** button under the Cast search box folds every group shut or opens them all (it reads *Open all* once everything is folded; hidden when there is only one group).
- Suggested commit: `feat: close all / open all for cast groups`

## F56 · Restore a previous version; checks kept in the project; file names; filters start closed
*finished 2026-11-18*

- **File ▸ Restore a Previous Version…** (Mac menu bar only, no button on the screen): pick a dated backup of the open story (with its chapter, character and word counts); the current version is kept first as `…-before-restore.json`. Menu items that only make sense inside a story are greyed out on the stories screen.
- The Filters dropdowns now start closed every time (their open state is no longer remembered).
- **Names:** the command-line helper is `scriptorium.py` (source `app-src/scriptorium.src.py`), each story's read-only copy is `story.html` (an old `timeline.html` is removed on the next save), exported copies are named `<story>-copy-<date>.json`, wording says "story" instead of "timeline"; the working snapshots in `history/` and `COMMIT-PLAN.md` use the new names too.
- **`tests/`:** `run-tests.py` checks the app on a copy of an invented story (78 checks: top bar, filters and cast, writing desk and entire script, stories screen, new story and examples, restoring, the old column name, the command-line tool); `make-screenshots.py` retakes the guide's pictures, now including the stories screen, the New story window and the entire script.
- Suggested commit: `test: keep the checks and screenshot script in the project; feat: restore a previous version; chore: rename helper files`

## F57 · Browser version
*finished 2026-11-18*

- `python3 scriptorium.py --serve` (or double-click `Scriptorium in Browser.command`) runs the same app in a web browser: a small server on `127.0.0.1` only, guarded by a secret in the printed link (cookie, SameSite=Strict, a custom header on every write and a Host/Origin check), serving the stories screen and the story page and saving into the same `user-data/<story>/` folders (backups, pictures and the read-only copy included).
- The page now knows three hosts: the Mac app, the browser server and a read-only file. In a browser there is a **File ▾** button in the top bar, Option+letter shortcuts, view settings kept in the browser per story, downloads for exports, and a warning before leaving unsaved work. A save is refused (not overwritten) when the story was changed elsewhere since the page loaded.
- `scriptorium.py` now embeds the stories screen and the example story; 21 new checks in `tests/run-tests.py` cover the server (access rules, save and conflict, pictures, new / rename / duplicate / delete).
- Suggested commit: `feat: run Scriptorium in a web browser through a local server`

## F58 · Split scene wise
*finished 2026-11-18*

- A **Split scene wise** checkbox in the chart's bottom toolbar (beside Fit and Edit): in Reading order every scene gets its own column, but the scenes of a chapter stay together, in the chapter's place (no sorting by time). A dashed line marks where a chapter ends. Each column heading shows the chapter name with the scene name on the next line. Dragging any scene's name moves the whole chapter (its scenes travel as one block and never land inside another chapter). It is remembered per story, hidden in Chronological order (which already has a column per scene), and positions set in this view belong to that scene, as in Chronological order.
- New checks in `tests/scripts/split.js` (11): grouping when a scene is dated late, hiding in Chronological order, block drag, untick.
- Suggested commit: `feat: split the chart scene wise in reading order, chapters kept together`

## F59 · Web version: stories in a folder on the author's computer
*finished 2026-11-18*

- `python3 app-src/build.py` now also writes **`web/`**, the whole app as static files (no server): `index.html` (a small shell that finds the folder and opens the stories screen or a story), `webstore.js`, the two pages and the example story. Any static host can serve it.
- **`app-src/webstore.js`** keeps stories in a folder the author picks (the browser's File System Access API; the handle is remembered, permission is asked again with one **Reconnect** click). It uses the Mac app's layout (`<story>/data.json`, `backups/` newest 60 and at most one a minute, `images/`, `story.html`), refuses to overwrite a story changed elsewhere (a stamp from the file's modified time), moves a deleted story into **Deleted stories** instead of destroying it, and explains lost permission in plain words. Nothing is sent anywhere.
- The story page and the stories screen got a third host next to the Mac app and the local server (`SERVER.web`, `window.__TL_WEB`); pictures load lazily from the folder. Chrome, Edge, Brave and Opera on a computer only; other browsers get a clear message.
- 37 new checks (`tests/webstore-test.js` runs the store against a fake folder under Node; plus checks on the files the build makes). Tried by hand in a Chromium browser using the browser's private storage in place of a real folder; the real folder picker was not driven.
- Suggested commit: `feat: static web version that keeps stories in a folder on the author's device`

## F60 · Web version: several folders
*finished 2026-11-18*

- The web version's "Change folder…" is now **Add/remove folder…**: a dialog lists every connected folder, with **Add a folder…**, **Remove** (only forgets it; nothing inside is touched) and, for a folder the browser has stopped trusting, **Reconnect**. Adding a folder that is already connected just reconnects it.
- Stories from every connected folder show together on the stories screen (a card says "in <folder>" when there is more than one); *New story* offers a choice of folder when there is more than one; a story is named by `<folder id>/<story folder>`, so two folders can hold stories of the same name; copy and Deleted stories stay inside the story's own folder. A folder that needs permission shows a note with a Reconnect button instead of hiding its stories silently.
- 10 new checks (`tests/webstore-test.js`): identical folder names told apart, same story name in two folders, saving to the right one, copy and delete per folder, adding the same folder twice, removing one leaves its files alone and its stories cannot be opened or saved. Tried by hand in a Chromium browser with two private test folders (`?store=test2`); the real folder picker was not driven.
- Suggested commit: `feat: web version can use several folders (Add/remove folder)`

## F61 · Web version: Google Drive
*finished 2026-11-18*

- **Add/remove folder… → Add Google Drive…** keeps stories in a **Scriptorium** folder in the person's own Drive, with the narrow `drive.file` permission (only files the app makes). A Drive account is made to look like a folder (`app-src/webdrive.js` offers the same few calls as a folder handle), so the whole store, with backups, pictures, rename, copy, delete and the changed-elsewhere guard, is the same code as for a folder on the computer.
- Sign-in runs in the person's browser (Google Identity Services token flow; no server, no secret). The token lives only in that tab's session storage; when it runs out (about an hour) the story page shows **Sign in again**, then saves what was waiting. A returning visitor sees a **Sign in** button; the Google scripts and servers are contacted only after Drive is asked for.
- Drive specifics: listings that lag behind what was just made are covered by remembering recent changes for two minutes; "slow down" and server errors are retried; at most 4 requests at once; a deleted story is moved (one call) to **Deleted stories**; pruned backups are removed for good, other removals go to Drive's bin; the read-only `story.html` copy is not sent.
- First visit: with nothing connected, the stories screen itself opens the Add/remove folder dialog (a folder, or Drive). Safari, Firefox and phones can use Drive. The folder button is disabled with an explanation where the browser cannot do folders.
- `web/config.js` holds the host's Google client ID (never overwritten by a rebuild); `docs/google-drive-setup.md` walks through getting one.
- A bug found on the way: a lost permission or sign-in was being read as "not found" and shown as "changed somewhere else"; lost permission or sign-in is now passed on and explained.
- 47 new checks: the whole store suite runs again over a fake Google Drive (`tests/fake-drive.js`), plus Drive-only checks (listing lag, retries, expired sign-in, moves and removals, byte-exact pictures, adding an account and adding it twice). Tried by hand in a Chromium browser against a stand-in for Google; real Google sign-in was tried by the author on 2026-11-18 (client ID in `web/config.js`, app in Testing with the author as a test user) and works after the sign-in request was cleaned up (only real settings are sent: an undefined `hint` had produced Google's bare "400 malformed").
- Suggested commit: `feat: web version can keep stories in the person's own Google Drive`

## F62 · Mac app: several folders
*finished 2026-11-18*

- The Mac app's stories screen had only one folder ("Show in Finder", "Change folder…"). It now has the same **Add/remove folder…** dialog as the web version, kept in step: the footer lists the folders; the dialog shows each folder's path with **Show in Finder** and **Remove** (always at least one folder; removing only forgets it); **Add a folder…** opens the Mac's folder picker (a folder that is itself one story is refused with a hint). Stories from every folder are listed together with an "in <folder>" tag when there is more than one; **New story** offers which folder; rename, copy and delete (to the Trash) work in the story's own folder.
- File menu: *Choose Stories Folder…* is now **Add or Remove Stories Folder…** and opens that dialog. The list of folders is saved for this copy of the app only (`libraryRoots`, with the app's path, like the old single choice); the first folder keeps its stories' plain names, so existing view settings and "last opened story" carry over.
- A story in another folder is referred to as `<folder id>/<story folder>` (view settings are kept under that name); `Libraries` in `main.swift` is the new list, `Library` is still one folder. Test option `--extra-library` adds folders for checks.
- The Mac app has no Google sign-in (Google does not allow its sign-in inside an app's own embedded window): it uses Google Drive through a **Google Drive for desktop** folder added like any other.
- The home page script is shared by the Mac app and the web version (`MULTI`); the local `--serve` browser version still uses the one folder next to the app.
- 21 new checks (`several folders (Mac app)`): two folders listed with tags, dialog rows, adding a third by path, choosing where a new story goes, rename and copy in the right folder, removing folders deletes nothing, the last folder cannot be removed.
- Suggested commit: `feat: Mac app can keep stories in several folders (Add/remove folder)`

## F63 · New icon
*finished 2026-11-18*

- The app icon (and the web version's tab icon and home-screen icons) is now a rolled scroll with seven lines of black writing, crossed by a gold quill, on dark blue (design `fusion2`). It replaces the six-thread braid.
- Icons are drawn in code by `app-src/icons.py` (Pillow), in about 40 designs; `app-src/icon.txt` names the one in use, and `python3 app-src/icons.py` redraws the option sheets in `docs/icons/`. `build.py` uses it for the Mac app (`AppIcon.icns`) and for `web/` (`favicon.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`).
- Suggested commit: `feat: new app and web icon (scroll and quill)`

## F64 · Web version: front page and privacy page
*finished 2026-11-18*

- **`web/index.html` is now a front page** for the browser version: a poster-style hero (animated six-colour threads, the timeline chart in a window frame), a strip of reasons to trust it, six feature sections with screenshots (the timeline chart, split scene wise and chronological order, the scenes board, the writing desk, connections, callbacks), search and export, a grid of smaller features, three steps to get started, a "private by design" block, and a final call to action. Dark and light (it follows the visitor's computer), responsive to phone width, with gentle scroll-in motion that is off for people who ask for less motion. Someone who has been here before sees *Start writing* (read from the browser's own record; nothing is created).
- **The app moved to `web/app.html`** (the same shell; every link inside it is relative, so nothing else changed). The front page's *Open Scriptorium* button goes there.
- **`web/privacy.html`**: a plain-language privacy page: no server holds the stories, no accounts, no analytics or ads; what the page remembers in the browser (folder reference, view settings, the Google sign-in token in the tab's session storage); exactly what the Drive permission lets Scriptorium see; how to remove everything; Google's Limited Use statement. A contact line appears when `contactEmail` is set in `web/config.js`. It is a draft in plain words for the site's owner to read and adjust (the hosting provider's logs are described in general terms).
- Pictures: the build turns ten of the guide's screenshots into light WebP files in `web/img/`; two new screenshots (the whole chart, and every scene as its own column) are taken by `tests/shots/chart.js` on a fresh story.
- Web only, by request: the Mac app is unchanged.
- 7 new checks (the pictures exist, are light and have alt text and sizes; the front page loads nothing from outside; the privacy page covers what it must and links only to Google's own pages; both carry the tab icon).
- Suggested commit: `feat: front page and privacy page for the browser version`

## F65 · Ready for Cloudflare Pages
*finished 2026-11-18*

- `web/` now carries what a host needs: `_headers` (safe security headers only: no opener policy, which would block Google's sign-in window, and no content policy until Drive sign-in is tested live) and a `404.html` that leads back to the app. Both are checked by the tests.
- `deploy-web.sh` rebuilds and uploads to Cloudflare Pages by direct upload (no git); `docs/hosting-cloudflare.md` is the step-by-step guide (account, upload, updating, Google origins, what to look at afterwards).
- Suggested commit: `docs: hosting guide, headers, 404 page and deploy helper for Cloudflare Pages`

## F66 · Short feature clips on the front page
*finished 2026-11-18*

- Five small silent clips (about 70 to 210 KB each, 1100 px wide, H.264) now show on the front page in place of the matching screenshots: placing people on the chart, split scene wise and chronological order, moving a scene on the scenes board, the writing desk, and search. Each has a "Watch" badge and a poster, plays only while on screen, pauses when scrolled away, has a pause/play button, and starts paused for visitors who prefer less motion. They load nothing from outside.
- They are recorded, not drawn: `tests/make-videos.py` runs each script in `tests/videos/` in the Mac app's hidden test mode on an invented story (`lib.js` adds a cursor, a click ring and a caption inside the page and takes one picture per step), then `ffmpeg` joins the pictures. Re-record after the interface changes: `python3 app-src/build.py && python3 tests/make-videos.py`.
- The build copies `docs/videos/` to `web/video/`, drops pictures the pages no longer use, and the tests check the clips (silent, looping, posters, small, nothing external, a button each).
- Web only: the Mac app is unchanged.
- Suggested commit: `feat(web): short feature clips on the front page, recorded from the app`

- **Feedback form (web version)**: `feedbackUrl` in `web/config.js` is a link to a feedback form (a Google Form). When set, the front page gets a "How is Scriptorium working for you?" section and a footer link, the stories screen gets a "Send feedback" link (opens in a new tab), and the privacy page adds a Feedback section saying what the form collects and where it goes. Left empty, none of these show; the Mac app and the local server have no `config.js`, so they show no link. Checks added.

- **Outside addresses come from `settings.txt`, not from the code**: the Google client ID, the feedback form link, the contact address and Google's own sign-in and Drive addresses are lines in `settings.txt` (not in git; the template is `app-src/web-settings.txt`). `build.py` checks them (https only, email shape) and writes `web/config.js` from them on every build; `webdrive.js` and `webstore.js` no longer contain any address except the name of the narrow `drive.file` permission. Drive is offered only when all its settings are present. Checks added.

- **Pictures load only when asked for**: the Pictures tab of a details panel lists each picture by its caption ("Picture 2" when it has none) with a **Fetch image** button. Pressing it reads that one picture from the folder (or Drive) and shows it; click it to enlarge. A picture already fetched stays shown while the panel redraws, and every other item starts from captions again. A Pictures column in a table lists captions as text and no longer shows thumbnails. Works the same in the Mac app, the local server and the web version. Checks added.

- **No more automatic `story.html`; a viewable copy on request instead**: saves no longer rewrite a 550 KB read-only copy of the page in every story folder (Mac app, local server and web version alike), and a save removes the old `story.html` / `timeline.html` an earlier version left there. **File ▸ Export a Viewable Application Copy…** (the Mac menu bar; in the browser versions, the page's own File menu, which is their menu bar) saves one `.html` file with the page and the story inside, read-only, that opens by double-clicking. There is no button for it in the page. `scriptorium.py --build` is replaced by `--viewable DIR`, and the local server gained `POST /api/viewable/<story>` for the browser's menu. Checks added.

- **Legend and help only on the chart**: the ⓘ Legend and help button explains the timeline chart's lines and marks, so it now shows only on the timeline chart (hidden on the scenes board, connections, table and writing desk). Check added.
- **Back to the homepage (website)**: the stories screen, and the shell's other screens, link back to the front page. The Mac app has no front page, so it shows no link.
- **Clean addresses (website)**: `/` front page, `/choose-story` (was `app.html`), `/privacy` (was `privacy.html`). Each section has its own address: `/homepage/features`, `/homepage/private`, `/privacy/google-drive` and so on (`homepage/` and `privacy/`, one real file per section, made by `build.py` from `data-route` marks in the pages, noindex). The page scrolls to its section on opening, and links to a section scroll smoothly without reloading. Pages now use addresses that work at any depth. `app-src/serve-web.py` serves `web/` the way Cloudflare Pages does so these work while trying it locally. Checks added.

- **The stories screen no longer reads every story in full**: each story folder gets a small `card.json` (title, chapters, characters, scenes, words, and a stamp of `data.json`: its last-modified time in milliseconds and its size, `ms:size`, the same stamp on every host). The screen reads only the cards, and re-reads a full story only when its stamp no longer matches, then rewrites that card. A missing or damaged card is treated as missing; the card is only a shortcut and can always be rebuilt. The card is refreshed when the screen is shown, not on every save, so typing never pays for it. On Google Drive this turns one download per story into one tiny file plus one small details request. Mac app, local server and web version alike; checks added.

- **Each view has its own address in a browser**: switching between the timeline chart, scenes board, connections, table and writing desk adds a history entry (`?view=scenes`, `?view=connections`, `?view=table`, `?view=writing`; the chart has no `view`), so the browser's Back and Forward buttons move between views, and reloading or sharing the address opens the same view. If a view cannot be shown (the writing desk of a story with no scenes) the page says why and the address returns to the chart. A change of view is recorded once, however many steps it takes. Works in the website and the local server; the Mac app has no address bar, so its View menu is its navigation. Checks added.

- **The chart has an address too**: `?view=chart` (opening a story without a view puts it in the address), so every view is named the same way.
- **The story card is much smaller, and changes only on save**: `card.json` now holds just `v` (its version), `folder` (the story's folder name, so a copied folder does not carry a card that names another), `title` and `chapters`. The stamp, characters, scenes and words are gone, and so are the character, scene and word counts on the stories screen (it shows the title, the number of chapters and when it was edited). The stories screen reads only cards and opens a story only when its card is missing or unusable, once. A save rewrites the card only when the title or the number of chapters changed (compared in memory; the first save of a visit reads the card once), and renaming, restoring a version, making and duplicating a story keep it right. A story edited outside the app keeps its old card until its next save in the app, or until the card is deleted. Mac app, local server and web version; checks updated.

- **The stamp is removed (for now)**: the browser versions no longer compare a stamp of `data.json` before saving, so a save is never refused with "changed somewhere else": the last save wins, as it already did in the Mac app. The web store, the local server (`X-TL-Base`, the stamp in the page's settings and in a save's answer) and the page are simplified to match, and the rolling backups (the newest version from each minute, 60 kept) are the safety net. A per-file stamp is planned for when `data.json` is split into smaller files that are fetched one at a time. Checks updated.

- **Chronological order works on the scenes board, and one order is shared by every view**: the scenes board used to ignore it. Reading order and Chronological order are now one setting (`S.story`) that the chart's top-bar button, a new button in the scenes board's top bar and the writing desk's order box all change, and all three follow. In Chronological order the board is one flow of cards in the order things happen (each card shows its chapter and its time) and dragging a card to another place changes its time to the mean of its new neighbours', as on the chart. On the writing desk, the whole script and the next / previous arrows follow the same order. The writing desk used to keep a separate order of its own; it no longer does. One helper (`orderedScenes`) now gives the order to every view. Checks added.

- **An opened card on the scenes board shows only the first few lines**: clicking a card used to unfold up to 700 characters of the scene. It now shows the first five lines, ending with … when there is more, together with the whole scene's word and dialogue counts and the **Open in the panel ↗** button for the full text. Same in reading order and chronological order. Checks added.

- **A Save button instead of autosave**: nothing is written until you press **Save**. A change shows *Unsaved changes* in the top bar and lights up a blue Save button beside it (greyed out when there is nothing to save); pressing it, **⌘S** or the Mac app's new **File ▸ Save** writes the story and the bar shows *Saved HH:MM:SS*. The timer that saved 450 ms after every change is gone, and so is the save when a browser tab is hidden. Leaving with unsaved changes asks first: in the Mac app, going back to the stories, reloading, restoring a version, closing the window or quitting asks **Save / Don't Save / Cancel**; in a browser, closing or reloading the tab shows the browser's own warning. Mac app, local server and web version; checks added (a change is still unsaved after waiting, the button saves it, a second change that is never saved is not on disk).

- **A story is kept in pieces, saves write only what changed, undo is light**: `data.json` is now an *index* (everything except the details, marked `meta.layout: 2`) and `details/` holds one small file per chapter, character, belonging or location (`episode--m1.json`, `char--Mira.json`…, each `{ key, entry }`). The page tracks what is on disk as pieces, and a Save sends only the changed pieces, the pieces to remove, the index, and (at most once a minute, or after an import) a whole-story backup of what was on disk before; the Mac app, the local server and the web version (Google Drive too) each write the changed detail files first and the index last. Undo history keeps snapshots as the same pieces, each step sharing the text of the pieces it did not touch, instead of up to 100 whole-story copies. A story from an older version (one `data.json`, everything inside) opens as it is; its first Save writes the pieces and keeps the old file as `backups/…-before-split.json`, and clears anything stale in `details/`. Backups, Export a Copy and the viewable copy stay whole-story, single-file JSON; restoring a backup turns the story back into one `data.json` until the next Save. Copying keeps the pieces; renaming keeps a whole-story backup first. The page still reads the whole story when it opens (loading one piece at a time is the next step). Checks added.

- **Pieces, layout 3: descriptions in the index, text in `bodies/`, snapshots in `snaps/`** (step 1 of lazy loading): `data.json` (`meta.layout: 3`) now holds a *description* of every detail entry: its scenes without their text or snapshots but with a cached word count and a 300-character preview, its notes without text or comments, its pictures and appearances. Each entry's text is in `bodies/<kind>--<id>.json` (`{ key, text, notes: { id: { text, comments } }, scenes: { tab: { id: text } } }`) and its scenes' snapshots, which can be 30 full copies of a scene, in `snaps/<kind>--<id>.json`, written only when there are any. The chart, the board and the stories screen need only the index from now on; the page still reads everything when a story opens. Undo snapshots leave the cached counts out, so typing in a scene changes only that scene's body piece. All three hosts read layouts 1 (one file), 2 (`details/`) and 3, write only layout 3, and convert on the first Save: a whole-story `…-before-split.json` backup first, then the old `details/` is removed. Restoring a backup, copying and renaming handle the new folders. Checks added (conversion from both older layouts, snapshots kept apart, word counts and previews in the index, no cached counts handed to the page).

- **Layout 4: small files, each about one thing, so several people can share a story** (from the plan's 1, 2, 3, 4, 9 and 10): `data.json` holds only the title and settings; `index/chapters.json`, `cast.json`, `places.json`, `belongings.json`, `storylines.json`, `links.json` hold one area each; `chart/<chapter>.json` the positions in one chapter; `entries/`, `bodies/`, `snaps/` one chapter, character, belonging or location each. `meta.saved`, `meta.rev` and the global `nextId` counter are no longer written, so a file changes only when its content does. New ids are random (6 letters and digits after the prefix) instead of counters. Every file saved carries who saved it and when (`_by`, `_at`; the Mac's user name, the computer's for the local server, a name asked once in the browser). The page gets a story as its files with their stamps (`ms:size`) and puts it together; a save sends only the changed files with the stamps they were read with, and the host (all three) refuses any file someone else changed or removed since, sending back its current text and stamp. The page then merges by item (lists of things with ids, positions by character, chapter and scene; their new items go after the one before them), asks only about fields both sides changed (yours, theirs, or for a scene's text both, theirs kept as a scene snapshot), rebases the undo history with their change so undo takes back only your own, and saves again. Every file replaced or removed is kept in `versions/<path>/<time>.json` (newest 30); the details panel shows who last saved the open item and when, and **History…** lists its earlier versions and brings one back as an unsaved change. Whole-story backups are made once a visit instead of once a minute. Older layouts (one file, `details/`, layout 3) are converted by their first Save, with a whole `before-split` backup. Renaming a story keeps the title's earlier version; restoring a version asks the page for the whole story first. Checks added (448 in all), including a two-writer merge, a conflict settled each way, keep-both, undo after a merge, random ids and history.

- **Asking before unsaved changes are lost, and saving file by file**: closing the Mac app's window (⌘W or its close button) with unsaved changes now asks Save / Don't Save / Cancel (before, the window closed and the question came from quitting, with no window to stay in); choosing there means quitting does not ask again. In a browser, the page's own **‹ Stories** and File ▸ All Stories ask in the page's own dialog (Save saves, then leaves); closing the tab, reloading or going back keeps the browser's own warning. A save is now a series of small requests instead of one carrying every changed file and a whole-story backup: `begin` (every file's stamp checked first; a stale one is read with `read`, merged, and the save starts again), one `write` or `remove` per file (each checked again, data.json last, the status shows *Saving… n of m*), and `end` (the card). The once-a-visit backup is now a copy of the story's files made by the host in `backups/data-<time>/` (no whole story sent from the page), listed and restored by **File ▸ Restore a Previous Version…**; restoring keeps the current files the same way first. The Mac app waits up to 20 seconds (was 3) for a save before leaving or quitting. The three hosts gained the same `call` (`begin`, `read`, `write`, `remove`, `end`); the one-request save remains for scripts. Checks added (475 in all), including that a save sends one file per request and nothing the size of the story.

- **Location rows no longer reorder by themselves**: focusing a chapter (or opening one while the focus follows the open chapter) used to move that chapter's locations to the top of the chart, so the rows jumped about. The rows now stay in the story's order; **↕ Sort places** on the chart's toolbar (next to Fit and Edit) does the same reordering only when pressed, for the focused chapter or the one open in the details panel (disabled when there is neither). It also counts every place someone is put at in that chapter, is an ordinary undoable change, and is saved like any other. Checks added.

- **Lazy loading, step 2: text is read when it is needed** (*2026-11-23*): a story kept in pieces now opens with its index, charts and descriptions only. The Mac app, the local server and the web version send no `bodies/` or `snaps/` files when a story opens, only every file's stamp. An entry's text and snapshots are read (one small request each, the `read` call) when its details panel opens, when the writing desk opens its chapter, when a board card is opened, or when a scene is moved between chapters. Features that need the whole story read everything first: search, the story bible, compiling, both exports, the entire script on the writing desk, the table, and removing a link. Until an entry is read it is never written, so a save never touches text that was not opened. Its cached word counts and previews are kept, the board counts words from them, and an entry deleted before it was read still has all its files removed. Undo steps made before something was read get its text when it arrives, so undo never empties an entry. The hidden table is no longer rebuilt on every redraw, which also read everything. Tests: a new lazy-loading page test (15 checks), and the server and web-store tests now check that a story opens without its text and that each piece is read on request. Suggested commit: `feat: lazy loading step 2 (read text and snapshots on demand)`.

- **Paragraphs, merging paragraph by paragraph, and reviewing your changes** (*2026-11-23*). Every text in `bodies/` (an entry's columns, its side notes, its scenes) is now saved as a list of paragraphs, one per line, each with an id: `[{"id": "p3k9…", "t": "…"}]`. An edited paragraph keeps its id; so does one that is moved, or rewritten in the same place. A new paragraph gets an id made from its words. Older files with plain text are read as before, get ids made from their words (so everyone reading the same file gets the same ids), and are written as paragraphs the next time they change; nothing has to be converted. When someone else saved the same file, the merge now works paragraph by paragraph. Paragraphs only one of you changed, added or removed are taken without asking. Only a paragraph you both changed becomes a question, shown side by side with the differing words marked, with **Keep yours / Keep theirs / Keep both** (theirs goes in below yours) and *All yours / All theirs*. This replaces the old whole-field choice and the "theirs as a snapshot" option. New **Review Unsaved Changes…** (File menu, ⌥⌘S on the Mac, or the **Changes** button beside Save): what Save would write. It lists other changes in words and shows each changed text paragraph by paragraph (added words marked, removed words struck through), with **Undo this text's changes** per text. Tests: a new paragraphs page test (12 checks); the merge test now edits one paragraph as a writer would. Suggested commit: `feat: texts as paragraphs with ids, paragraph merges, review unsaved changes`.

- **Line-by-line merging, like git** (*2026-11-23*). When someone else saved the same text, the question now shows that text line by line: the unchanged lines around each clash, dimmed for context ("… 8 unchanged lines" where there are many), and each clash as a **Yours** line over a **Theirs** line with the differing words marked. Each clash has its own choice: **Use yours**, **Use theirs**, **Both**, **Both, theirs first**, or **Edit…** (write the line yourself). **All yours** / **All theirs** in the footer set every clash at once. Fix: a text saved by an older copy (plain text, or paragraph ids made elsewhere) is now matched to yours line by line by its words, so changing one word no longer flags the whole scene. In **Review Unsaved Changes…**, every changed, added or removed line has its own **Undo**, so you can keep some edits and put back others before saving. Tests: 5 more checks in the paragraphs test. Suggested commit: `feat: line-by-line merge choices and per-line undo in the review`.

- **Three-pane merge, like IntelliJ** (*2026-11-23*). When someone else saved the same text, it opens as **Yours | Result | Theirs**, every line lined up across the three by its id (lines someone removed stay in view where they were). Lines only one of you changed are already in the result, marked green (yours) or blue (theirs); lines you both changed are marked red, with the differing words highlighted. Each side's line has **»** / **«** to put it in the result (or leave it out, if that side removed it) and **+** to add it as an extra line, so the result can take one line from you and the next from them. Clashes also offer **Both** and **Both, theirs first**. Every result line can be edited by clicking it. Unchanged stretches fold into "… N unchanged lines (show)". **All yours** / **All theirs** per text. Texts stay stored as lines with ids (`[{id, t}]`), which is what keeps the three columns aligned. Suggested commit: `feat: three-pane line merge (yours / result / theirs)`.

- **Fix: false whole-text questions when merging** (*2026-11-23*). Saving from two windows asked about things that are not anyone's writing: the story's hidden id (each window made its own on its first save), and each scene's cached word count and preview, which showed up as "keep your whole scene or theirs". These are now settled without asking (the id: whoever saved first; the counts and previews: worked out again from the merged text), so only the three-pane line merge appears. Found by saving the same scene from two real windows.

- **Saves take turns, and nothing is lost when two land at the same moment** (*2026-11-23*). Two layers, in the Mac app, the local server and the web version (folder and Google Drive):
  - **Turns.** `begin` makes the story's lock file `.saving` (who, until when; a 20-second lease kept alive by each write and let go by `end`, or by `unlock` when a save stops early). The Mac app and the local server create it with `O_CREAT|O_EXCL`, so only one save can; a lapsed lock is moved aside and taken over. The browser takes its own Web Lock between tabs, then writes the file and reads it back (on Drive, two lock files made at the same instant: the earliest wins, the other is deleted). A save that finds someone else's turn waits, saying *Waiting: Priya is saving…*, and goes on by itself (still only after you pressed Save); a write whose turn lapsed starts the save again.
  - **Fingerprints.** A file's fingerprint is the first 16 hex digits of the SHA-256 of its exact bytes (Python `hashlib`, CryptoKit on the Mac, a small built-in SHA-256 in the page and web store). Each file now says which version it was built on (`_parent`; `_merged` for lost saves it brought back), and a write is refused if the file on disk is not that version, even when its time stamp matches.
  - **Every saved version kept.** `versions/<path>/<time>-<fingerprint>-<parents>.json` now holds every saved version (the one in use too; a removed file ends with a removal mark), so a save is never lost even when another replaces it. From the names alone, a host finds saves no later save was built on: on every write (answered as `lost`), and on opening for folders (`checks`, not on Drive, where it would cost a request per file). The page also looks again at what it wrote 1.5 and 6 seconds after saving (`stamps`): if a save that never saw ours replaced it, both are merged and saved again.
  - **Conflicted copies** left by iCloud, Dropbox or Google Drive's desktop app are no longer read as part of the story (they used to be: a copy of an `entries/` file could take the place of the real one). `checks` lists them, `readCopy` reads them, and once their change is merged and saved, `dropCopy` keeps them with the file's versions and takes them away.
  - Lost saves and copies found on opening are merged back in as an unsaved change (the three-pane merge, titled *Bring back a lost save*, when the same lines differ). History marks the version in use. Tests: 15 more checks on the local server, 13 in the web store (folder and Drive) plus the Drive tie-break, and two new page tests in the Mac app (turns and a replaced save; a lost save and a conflicted copy found on opening). Suggested commit: `feat: saves take turns; every version kept with its parent; lost saves and conflicted copies merged back`.

- **Lazy loading, step 3: whole-story features read a copy** (*2026-11-24*). Search, the Story Bible / Script export, Compile to Manuscript, Export a Copy, Export a Viewable Application Copy and the table now work on a temporary copy of the whole story: texts and snapshots not read yet are read one at a time into the copy only, so the story being edited keeps just what was opened (before, these read every text into it for good). The copy is let go 30 seconds later, or at the next change, so switching the table's column does not read everything again. The Story Bible dialog now opens at once; the texts are read when Export is pressed. Features that change every text still read them into the story itself: the entire script on the writing desk, and removing a link. Tests: the lazy-loading page test checks the copy (every text, while the story keeps only what was opened) and that search finds words in a chapter never opened without reading it in. Suggested commit: `feat: lazy loading step 3 (whole-story features read a temporary copy)`.

- **Lazy loading, step 4: letting go** (*2026-11-24*). At most 12 entries keep their text and snapshots in memory; past that, the ones used least recently go back to "not read yet", as long as they have no unsaved change, nothing waiting to be merged, and are not on screen (the open panel, the chapter on the writing desk, every chapter while the entire script is open). Their word counts and previews are kept, so the board is unchanged, and letting go is not a change (nothing to save). Undo steps that held only the saved text forget it too; an undo step holding an older text brings it back as read, as a change to save. The undo history now has a size limit as well as its 100 steps (24 million characters of changes, counting text shared between steps once). In the web version, pictures read for an item are let go when another item is opened (they were kept for the whole visit). Tests: a new page test (13 checks): texts let go past the limit, not when changed or open, read back with their saved text, undo across a text let go, and the history's size limit. Suggested commit: `feat: lazy loading step 4 (let go of texts not used lately; undo history size limit)`.

- **Fixes from testing the day's work end to end** (*2026-11-24*), found by saving from two real windows on a copy of a real story, in the browser version and the web version:
  - The merge's **Result** column showed raw formatting marks (`⟦z:11⟧`, `⟦dn⟧`, `(#n:n1)`); it now reads as text, like the two sides, and shows the marks only while a line is being edited, so they are kept.
  - In a side-by-side merge, the words only *their* version has were struck through, as if deleted; each column now highlights its own words (theirs in blue).
  - A syncing service's conflicted copy built on the version in use was treated as having no known base, so every difference became a question; that version is now its base (`base: "@current"`), and a copy that only adds is merged without asking.
  - Each text's card in the merge names its own author, not every author found.
  - The message after finding lost saves or copies now says which it found, in plain words ("a conflicted copy left by a syncing service").
  - The save status wrapped onto three lines in the top bar ("Merging: waiting for your choice"), and with the new **Changes** button the top bar overflowed at a 1024-pixel-wide window. The status now stays on one line (shorter wording, the whole message on hover), and the **Changes** button is gone: the status itself, **Unsaved changes ▸**, opens the review (File ▸ Review Unsaved Changes… and ⌥⌘S still do).
  - Checked and working without change: the busy turn (*Waiting: Priya is saving…*, then saved, no lock left), two tabs saving at once in the web version, per-line Undo in the review, History's *In use now*, search, the table, Compile, Story Bible and Export a Copy on chapters never opened (they stay unread), letting go of texts with the board's word counts unchanged, light mode and a 768-pixel window.
- **Checked in the Mac app's own window** (*2026-11-24*), with the app's test mode taking pictures of the window, on a scratch copy of a real story: waiting for Priya's turn then saving, *Unsaved changes ▸* and File ▸ Review Unsaved Changes… opening the review, another writer's save written through the Mac app's file code and merged in the three-pane view (editing a result line kept on disk), History's *In use now*, light mode, and a lost save plus an iCloud copy recovered on opening. One fix: in *Bring back a lost save*, each card's button now says **All in use now**, matching its column (it said All yours).
- **Closing and quitting, checked by hand in the Mac app** (*2026-11-26*), on a separately named copy of the app and a scratch story: File ▸ Close Window and Quit with an unsaved change both ask *Save the changes to "The Salt Road"?*; **Cancel** keeps the window and the change (nothing written), **Don't Save** closes or quits and the change is gone from disk, **Save** writes it, then closes or quits, leaving no lock behind; with nothing unsaved, both close at once with no question. One fix found on the way: a panel opened before its text was read said who saved it from the description file only ("Someone, 2026-11-01"); it now updates once the text is read and names the latest save.
- **A guide for AI agents: importing a story word for word** (*2026-11-26*). **Legend and help** now has a second tab, **For AI agents**, with a guide an AI assistant can follow to bring a story written elsewhere (PDF, Word, Pages, Google Docs, plain text, a screenplay) into Scriptorium: the rule above all others (every word, line of dialogue, punctuation mark and paragraph exactly as the author wrote it; nothing summarised, corrected or added; only page numbers, running headers and PDF hyphens removed, each listed; `[UNREADABLE]` instead of guessing; a word-for-word check and matching word counts at the end), the safe way to import (a new story folder with one `data.json`, or File ▸ Import a Copy…), the whole-story file format with an example, the formatting marks and script-style dialogue, a checklist, and how a story is stored once saved (layout 4). **Copy the guide** and **Save as SKILL.md…** hand it to an agent; the build also writes it as `AI-IMPORT-SKILL.md` next to the app and in the web version. Test: the guide's own example story opens with every word as written, and Help shows the guide. Suggested commit: `feat: AI import guide (Help tab and AI-IMPORT-SKILL.md)`.
- **Compare any two versions, and scene snapshots, line by line** (*2026-11-26*). History's text versions have **Compare**: the three-pane window opens as **Now | Result | that version**, only the lines that differ marked (changed words highlighted), unchanged stretches folded. Take any line with «, add it with +, keep both, or edit the result; **Use the result** applies it as an unsaved change (⌘Z undoes it) and **Close without changes** leaves everything as it was. **Compare it with:** switches the left side to another saved version. Scene snapshots' **Compare** now opens the same window (the scene now against the snapshot, or against another snapshot) instead of the red/green list, so lines can be taken back from an old draft without restoring all of it. The merge window gained the options this needed (explicit texts, a compare mode where nothing has to be decided, a Cancel button, a "compare with" choice). Test: a new page test (12 checks). Suggested commit: `feat: compare saved versions and snapshots in the three-pane view`.
- **Who else has the story open** (*2026-11-26*). Each window writes a small file in the story's `.presence/` folder about every 45 seconds, and right after each save: the writer's name, the entry they have open, the entries they have changed and not saved, and when they last saved (`presence` and `leave` requests, in the Mac app, the local server and the web version, folder and Google Drive; files an hour old are cleared away; a window not heard from for two and a half minutes is not shown). The top bar shows a face with the initials of each other person (*Priya Nair has this story open, last saved 2 minutes ago; changing Chapter 1 …* on hover; click for the list), a note says who has it open or just opened it, the chart puts a coloured dot on a chapter someone else is changing, and the details panel warns *Priya Nair is changing this too (not saved yet)* or *… also has this open*. The Mac app takes its file away when the story is closed or the app quits; a browser tab does when it is closed. Tests: a new page test (11 checks), 3 checks on the local server, 2 in the web store (folder and Drive). Suggested commit: `feat: presence (who else has the story open, and what they are changing)`.
- **Snapshots checked end to end** (*2026-11-26*). A new page test (12 checks, plus the file on disk): a chapter's snapshots are not read on opening, are read with the chapter, a new one is an unsaved change written to `snaps/` by Save, saved snapshots are let go from memory and read back intact, an unsaved one is never let go, and undo / redo take a new snapshot back and forth. No change to the app was needed.
- **"Easily import your existing stories", on the website and the stories screen** (*2026-11-26*). The website has a new page, **/import**: three steps (get the guide, let your AI assistant import the story, open it in Scriptorium), **Download SKILL.md**, **Copy the guide**, a note that the story goes only to the assistant you choose, and the whole guide below, made from the same text at build time. The front page links to it from the top menu, a line under the main buttons (*Easily import your existing stories*), a section of its own (*Already writing somewhere else?*) and the footer; the privacy page's menu links to it too. The stories screen (Mac app, local server and website) has an **Import a story** card next to **New story**, opening a short how-to with **Copy the guide** and **Save as SKILL.md…** (and, on the website, **Read the guide**); the build puts the guide into the stories screen. Tests: 2 more checks on the Mac app's stories screen. Suggested commit: `feat: advertise and link the AI import guide (website page, front page, stories screen)`.
- **The browser version's address is `scriptorium.localhost`** (*2026-11-26*). `scriptorium.py --serve` now opens and prints `http://scriptorium.localhost:<port>/` instead of `http://127.0.0.1:<port>/`, and `serve-web.py` prints `http://scriptorium.localhost:8792/`. Browsers send any name ending in `.localhost` to this computer and treat it as safe, like `localhost`, so nothing needs setting up and saving to a folder still works. The local server still listens only on 127.0.0.1, still wants the secret from its link, and still refuses any other name (it now accepts `scriptorium.localhost` along with `localhost` and `127.0.0.1`). A new address is a new site to the browser: folder permissions and the remembered name are asked for once more, and Google Drive sign-in needs the new address added to the Google client's allowed origins. Tests: 2 more checks on the local server. Suggested commit: `feat: browser version at scriptorium.localhost`.
- **AI agents suggest, the author decides: File ▸ Import Agent Suggestions…** (*2026-11-26*).
  - **The guide** (Legend and help ▸ For AI agents, `AI-IMPORT-SKILL.md`, the website's `/import`) now covers two tasks: importing a story word for word, and **building the plan from a story the author wrote**: characters and groups, locations, belongings, who is where in each chapter, where belongings are, who appears in each chapter, each scene's location and storylines, relationships, arcs, callbacks and descriptions taken only from the story. Three rules come first: the author's words exactly (in the planning task the text is never touched, not even a typo); **when something is unclear or contradicts itself, the agent asks and never settles it by changing the story** (it lists what it could not settle as questions); and **the agent never writes into a story**: its work goes into `agent-suggestions/<name>/` beside the stories (a whole-story `data.json`, or the story's own small files, plus an optional `about.json` with a summary and questions).
  - **File ▸ Import Agent Suggestions…** (Mac app menu bar, and the File menu in the browser versions) lists those sets with what the agent says it did, and opens one as a list of every difference from the story now, grouped by area (characters, locations, belongings, chapters and arcs, storylines, positions on the chart, callbacks and relationships, details, texts, settings), each with a tick box, plus Keep all / Keep none and a tick box per area. Additions and changes are ticked; removals, new orders and any change to words the author already wrote are not, and a rewrite is flagged. Texts show line by line, a mostly rewritten line as the old line struck through then the new one, and **Choose lines…** opens the three-pane view (your story | result | agent) to take single lines. The agent's questions are shown at the top. **Apply** makes the kept changes one unsaved change (⌘Z undoes it); positions whose character, chapter or location were left out are dropped, and choices that do not fit together are refused with the reason. Nothing is written until Save, and the suggestions folder is left as it is.
  - Hosts: `suggestions` and `suggestion` requests in the Mac app, the local server and the web store (folder and Google Drive), reading only inside `agent-suggestions/`, which is never listed as a story. The stories screen's Import a story window and the website's pages describe the new flow.
  - Also: a line that was mostly rewritten now shows as the old line then the new one in every line-by-line view (Review Unsaved Changes too), instead of mixed words.
  - Tests: a new page test (13 checks: listing, what is ticked, apply, undo, Choose lines, a name outside the folder refused, nothing on disk until Save); 2 checks on the local server, 2 in the web store (folder and Drive). Suggested commit: `feat: agent suggestions (guide: build the plan, ask on disputes, write only to agent-suggestions; File ▸ Import Agent Suggestions…)`.
- **Agent suggestions are kept per story** (*2026-11-26*). A set now lives in `agent-suggestions/<story folder>/<set name>/`, and File ▸ Import Agent Suggestions… lists and reads only the open story's own folder (Mac app, local server, web store), so suggestions for one story can never be applied to another; a set for another story, or one left loose in `agent-suggestions/`, is never shown. The guide says so (for an import, the author makes the empty story first and the agent uses its folder; never two stories in one set; a new set name each time), as do the stories screen's Import a story window, the website's `/import`, and the window itself when a story has none ("agent-suggestions/<folder>/"). Tests: decoy sets (another story's, and a loose one) in the page test, on the local server and in the web store (folder and Drive). Suggested commit: `fix: agent suggestions are kept and shown per story`.

- **Plainer words in the suggestions list** (*2026-11-26*). A moved position reads "Move Mira from Wren harbour to the Monastery of Ash, from chapter 3", a scene change "Change scene “The gulls”: location, storylines", a filter "the filter “The crew” (…)", and changed fields are named in words (location, storylines, story time…), not by their keys in the file.
- **Import a story… is a link on the stories screen** (*2026-11-26*), at the bottom beside Add/remove folder…, instead of a card next to New story (Mac app, local server and website). It opens the same window.
- **Website and help catch up with the new features** (*2026-11-26*).
  - The front page has a new section, *Write it together, safely* (`/homepage/together`): who else is here, line-by-line merging, saves take turns, compare any two versions, AI suggestions you approve, review before you save. The import section adds that the assistant asks instead of changing your words. The section shading alternates as before.
  - The website's buttons say **Start writing** for everyone again (they said Open Scriptorium, switching to Start writing only for returning visitors); also on `/import` and the 404 page.
  - In the app (and the browser versions), **Legend and help** has a section *Working together, and with AI*: who else is here, saving and merging, History and compare, reviewing before saving, AI assistants, and Import Agent Suggestions….
  - The website's stories screen (`/choose-story`) wears the front page's look: the dark hero background with its glow, the six coloured story threads drawn in behind, the app icon beside a gradient title, glassy cards, a dashed New story card, and dark dialogs. The Mac app's and local server's stories screens keep their own light and dark themes.
- **Light or dark in the browser versions too** (*2026-11-26*). The page's own **View** menu now ends with **Appearance: Match System / Light / Dark** (ticked), the same choice the Mac app has in its menu bar, so the local server and the website can choose too. A browser remembers it with the story and also for the whole browser: the stories screen follows it, and so does a story that has no choice of its own. The website's stories screen has a light version of its new look (pale glow, the coloured threads, a dark-to-violet title, white glassy cards) and the dark one, following that choice or the computer. Test: a new page test (4 checks).
- **The stories screen wears the website's look everywhere** (*2026-11-26*). The Mac app's and the local server's stories screens now have the same look as the website's `/choose-story`, in light and dark (following View ▸ Appearance or the computer): the glow, the coloured story threads behind, the app icon beside the gradient title, and the cards. The build puts the icon into the page itself for the Mac app and the local server, which have no icon file beside the page. The cards are a little more solid and the threads softer, so card text reads cleanly over them, and the threads always end up drawn, even where a window out of sight held their drawing back.
- **Letting go after 10 minutes, and autosave** (*2026-11-26*).
  - Besides the limit of 12 texts in memory, a chapter's, character's, belonging's or location's text and snapshots are now let go after **10 minutes unused**, checked every minute: only if saved, not on screen (being on screen counts as use; the 10 minutes start when it leaves), and with nothing waiting to be merged. It is read back when opened.
  - **File ▸ Autosave Every 5 Minutes** (Mac app menu bar, ticked while on and kept between launches; the page's File menu in the browser versions, remembered by the browser). Off at first. When on, a change is saved 5 minutes after the first unsaved change, exactly as if Save were pressed (turns, merging and all), never while a window such as a merge or a review is open, and on the website not before the first Save, which asks for your name. The status reads *Saved 16:07 (autosave)*.
  - Tests: two new page tests (7 checks each), and the autosave is checked on disk.
- **The File menu, grouped; autosave every 2, 5 or 10 minutes; a warning when it fails** (*2026-11-26*), in the Mac app's menu bar and the browser's File menu alike.
  - File now reads: Save (Mac), Review Unsaved Changes…, **Autosave ▸** (Off, Every 2, 5 or 10 Minutes, the choice ticked), Rename Story…, Restore a Previous Version… (Mac), then **Export ▸** (a Copy, a Viewable Application Copy, Story Bible or Script), **Import ▸** (a Copy, Agent Suggestions) and **Compile ▸** (Reading Order, Chronological Order), then the folder commands (Mac). **All Stories** is gone from both: **‹ Stories** at the top left does it. Keyboard shortcuts are unchanged (⇧⌘E, ⌥⌘E, ⇧⌘I), except ⇧⌘O, which went with All Stories.
  - In the browser the groups open to the side on hover, click or the right arrow key (left arrow back), touching their line so the pointer can cross into them, with a moment's grace; near the right edge they open to the left.
  - Autosave is now a choice of minutes (an earlier on/off choice counts as 5), kept between launches in the Mac app and by the browser.
  - If an autosave does not go through, a small warning at the top right says so, at what time and why, that the changes are not saved yet and when it tries again, with **Save now** and ✕; it goes away by itself once a save works.
  - Help, the guide and the README now give the grouped paths (File ▸ Import ▸ Import Agent Suggestions… and so on). Tests: the autosave page test grows to 14 checks (the menu's groups, the choices, the warning).
- **Writing desk: Jump to… folds by chapter** (*2026-11-27*). Jump to… is now a button that opens a list of chapters, each a section that opens to show its scenes (all closed at first, with each chapter's number of scenes; the chapter you are in is highlighted, the scene you are on ticked). Pressing a chapter opens or closes it; choosing a scene goes there, as before. It replaces a plain dropdown, which cannot fold. Mac app, local server and website alike. Test: the writing desk page test checks the sections (21 checks).
- **Folding sections start folded** (*2026-11-27*). Opening a chapter, character, belonging or location in the details panel now shows its scenes and side notes folded shut (headings only); press one to open it. Anything opened on purpose still opens: jumping to a scene, a search result, writing in it, a scene you just added. On the writing desk, the entire script starts with every chapter and scene folded the first time you show it (until then it opened everything); moving to another scene (Jump to…, ◀ ▶) opens that one, and a rebuild keeps your folds as they were (a chapter could come back open before). The scene board's cards and Jump to…'s chapters were already folded at first. Test: a new page test (5 checks); the snapshots test opens its scene first.
- **View ▸ Appearance is its own list** (*2026-11-27*). In the page's View menu and the Mac app's View menu, the three Appearance lines are now one **Appearance ▸** with Match System, Light and Dark (the choice ticked on the page); near the right edge the list opens to the left. Test: the light-or-dark page test checks the list (5 checks).
- **Code review of the whole codebase** (*2026-11-29*): six read-only reviews (the page in four parts, the Mac app with the local server, the web store with the website and build), every finding checked before it was changed. No file formats changed; two new test sets (5 checks).
  - **Bugs fixed (some could lose work):** a failed read of a text no longer marks it as read-but-empty, which the next save could write over the real text (it stays unread; the panel says so, with Try again); a failed read while merging no longer counts as "they deleted the file"; an error in the middle of a save can no longer leave Save stuck; on the website, a failed write is no longer hidden when the same save also removes files, and removing a file reports a failure to keep its earlier version; the website's page loader no longer turns the line-separator character (U+2028) in a story into a paragraph separator; the Mac app's Restore a Previous Version refuses (changing nothing) when it cannot first keep the story as it is; `scriptorium.py --adopt` no longer crashes on today's layout and keeps the whole story folder (not just data.json) as a backup first; a file that is not UTF-8 text answers an error in the Mac app and the local server, never "no such file"; removing a file that cannot be removed says so; the local server answers every file error as an error (and lets go of the save's turn) instead of dropping the connection, and one damaged file no longer stops a story opening; a story copied on the website or local server keeps its number of chapters on its card.
  - **Smaller fixes:** ⌘J / ⌘T from the writing desk leave it properly; importing a copy keeps a whole backup before its first save (the line had ended up inside a comment); Markdown exports and Compile keep a writer's own `<words>`; the empty Table column message said "Open a undefined"; a callback can no longer link a scene to itself; renaming or removing a character or belonging now also updates the "shown by hand" list, and removing a belonging clears its hidden/blacked-out state; the Cast rename box stops at 60 characters for characters (as their rename check does); on a read-only copy a scene-board card opens and closes once per click; "Unsaved changes ▸" keeps its click-to-review style when the status changes; History's Bring back and Compare refresh the armed panel and Connections page too; the Mac app's "too large" message said 2 MB (the limit is 60 MB); the AI-suggestion warnings are readable in dark mode; the website's "Add a folder" no longer fails when a Google Drive entry could not load, and one moved folder no longer hides every other folder's stories.
  - **Tidier code, same behaviour:** shared helpers replace copies (useStory, overlayPieces, remapRefs/dropRefs, removeWeapon, toggleBoardCard, wordCount, showDlg, placeTip, swallowClick, knownWriter, applySnaps, freeTabId, HEXRE, reviewHint; Python apply_card and utf8_or_none; web store afterSave, clockNow, goneOk; build master_icon); the menu commands are a table (MENU_CMDS, viewZoom, undoOrRedo) instead of one 2,400-character line; dead code and stylesheet rules removed (about 20 functions/variables, 15 CSS rules, 8 repeated `[hidden]` rules); one warning colour token (`--warn`); one menu separator style.
- **Second design review: repeated code folded into shared helpers** (*2026-11-30*). Points 1–24 of the second review, approved by the owner ("go ahead and fix 1-24"); the app and the website keep sharing their code for now. Nothing you see changes, except where noted.
  - **The page:** one helper each for chapter labels (16 copies), table headers (13), Remove / ✕ buttons (14) and add-with-Enter rows, "every scene" loops (14), one-use dialogs (6) and closing them (10), the chapter-span editors of Aliases, Belongings and Owners, pinch / ctrl-scroll zoom (board, Connections, writing desk) and their − / + buttons, the two scene-board card drags, the two panel resizers; small repeats (blur, one entry's files, chronological order, speaker names and the dialogue-line pattern, a location by id, storyline use counts). The small text boxes and the merge/compare colours are one style each; an undefined colour token is gone. Menu ticks line up the same way everywhere (the Jump to… scene list now has the same tick column); the side-note and callback pickers use ordinary menu lines. The viewable-copy request uses the shared server call.
  - **Website:** `/privacy` and `/import` share one stylesheet (`web-doc.css`, put in by the build); the front page and `/privacy` share one named-address script (`/site.js`; `/privacy` now also re-scrolls once pictures load); the feedback-link check lives once, in the generated `config.js`. The stories screen lost its unused base colours and the `:not(#_)` trick. SHA-256 lives once in the page; the build copies it into the web store.
  - **Storage (all three versions):** shared helpers for a free name, newest-N trimming, time-stamped names, clearing old layout folders and old automatic copies, the export Save panels (Mac). **Backups:** folder copies and whole-story files are now trimmed separately, each to its newest 60; before, making a folder copy trimmed both together and could remove whole-story backups. **Story folders with accented names** now open in the local server and the website too, as in the Mac app.
  - **Tests:** the shared test helpers are in `tests/prelude.js` (the runner adds them; 219 repeated lines gone); new web-store checks for the backup rule.
  - Suggested commit: `refactor: second design review (shared helpers, one copy of SHA-256 and the website's styles and router, backups trimmed per kind)`
- **The page in parts, long lines broken up, one storage rules file** (*2026-11-30*). Points 25–27 of the second review, asked for by the owner; nothing you see changes.
  - **The page in parts (25):** the one 730 KB `template.html` is now `app-src/page/`: `page.html` (the frame and the screen's HTML), `style.css`, `ai-guide.md` and 40 script parts `js/NN-name.js` (one per area: saving, merging, the board, Connections…). The build joins them into the same single page as before for the Mac app, the local server and the website; it refuses a part that is not included. The joined page was checked byte for byte against the single file.
  - **Long lines broken up (27):** 1,055 long one-line statements in the page, the stories screen and the web store were split into one statement per line, with their end-of-line notes moved above them. A small tool (`app-src/tools/split-long-lines.js`, using Node's own JavaScript parser) did it and proved for each file that the code parses to exactly the same program.
  - **One file of storage rules (26):** what the three storage engines must agree on (file-name patterns, the folders of a story, the lock file and its 20 seconds, 30 versions per file, 60 backups of each kind, size limits, the presence and suggestions folders) is now `app-src/storage-rules.json`. The build writes it into the Mac app, the local server and the web store; a test fails if any of the three drifts from it. The three engines themselves stay (one per version of the app), as decided.
  - The old single `app-src/template.html` is deleted; nothing read it any more.
  - Suggested commit: `refactor: the page in parts, long lines split, one storage rules file for all three engines`
- **Third review, findings 1–9: nothing you write is lost without a word** (*2026-12-02*). From the review of 2026-12-01 (`handover/log/code-review-2026-12-01.md`), the nine the owner chose first ("Fix 1–9 first"); in the Mac app, the local server and the website alike unless said.
  - **Renaming a character or belonging you never opened keeps its text (1).** The rename reads its text first (a moment), then moves it; if it cannot be read, it says so and does not rename. Review Unsaved Changes now lists the same files a save would remove.
  - **A text file that is there but damaged (cut short, not JSON) stays unread (2)**: "Part of the story could not be read", and the next save leaves the file exactly as it is (before, it opened empty and the save wrote the empty text over it).
  - **Long texts are never cut (3).** A scene or text may now hold 400,000 characters (was 60,000), a side note 100,000 (was 24,000). A save that would go past a limit, or past 60 scenes in a chapter or 200 side notes, is refused with a message naming what is too long; "＋ Scene" and "＋ Add a side note" say so at the limit. The limits live in `storage-rules.json` with the other shared rules (the build writes them into the page and the local server). The AI guide gives the new numbers.
  - **Import a Copy reads the whole story first (4)**, so Undo brings every text back (before, Undo then Save emptied chapters you had not opened). Import Agent Suggestions will not compare while part of the story cannot be read.
  - **Mac app: quitting, closing, going back to the stories, reloading or restoring with "Save" chosen never goes on while the save has not gone through (5).** The page tells the app how each save ended. A save that fails asks "Cancel / Quit Anyway" (or "Stay / Leave Without Saving"); a change by someone else to merge first says so; a slow save asks every 20 seconds whether to keep waiting (before, the app went on after 20 seconds whatever happened). Changes made while saving are saved too before it goes on.
  - **Website, Google Drive: a file someone else removed, or removed and made again, is looked for again (6)**, so saving no longer stops with "cannot be found" until a reload, and a write never goes into a file in the trash. **One failed step while taking the turn to save lets go of the tab's turn (7)**, so later saves are not told "another tab is saving" forever.
  - **Website: Google's sign-in script loads only when you reach for Drive (8)**: pointing at, tabbing to or pressing "Add Google Drive…", or when a Drive folder is already added; the privacy page says so. The Drive scripts load once however often they are asked for.
  - **Mac app: restoring a folder copy records each restored file as built on the file it replaced (9)**, so the saves it replaced are no longer found as "lost saves" and merged back over the restore.
  - Tests: new page checks `review2.js` (rename, damaged file, long texts), `review3.js` (import, undo, save), `review4.js` (a failed save while leaving keeps you on the story), `restore_folder1/2.js` (restoring a folder copy); new web-store checks for stale Drive ids and the tab's turn (the fake Drive now takes writes to a file in the trash, as Drive does). Each new check was run against the old behaviour and fails there.
- **Fourth review, the 12 high findings: nothing you write is lost, and a shared folder cannot reach outside a story** (*2026-12-08*). From `handover/log/code-review-2026-12-08.md`, at the owner's word ("fix the 12 high issues"); the earlier fixes 1–9 were already committed as `6f1a584`.
  - **Renaming by capitals only (1)** ("mira" → "Mira") saves cleanly: the old file is removed first and the new one written after, so on a Mac's disk (where the two names are one file) nothing is deleted, and no merge window appears.
  - **A text that cannot be read no longer makes features try again for ever (2)**: the writing desk's entire script, opening a board card, moving a scene and removing a link stop and say so.
  - **Mac app: an automatic merge no longer interrupts quitting or closing (3).** The app is told "merging" only when the merge window opens and needs you. **While that window is open, no save goes on (6)** (⌘S, or quitting with Save): it says to finish the merge first, so the other writer's changes are never written over.
  - **The merge window never empties a side note's comments (4)**: a comment both writers changed is a plain choice, not a line-by-line text.
  - **A chapter's text changed by someone else since you opened the story (5)** is merged at your next save (its new scenes and notes kept), instead of being taken as what you already had.
  - **Deleting something you never opened, saving, then Undo (7)** brings it back with its text: the save reads that text into the undo steps before removing its file (a damaged file is left on disk).
  - **Renaming onto the name of something you deleted unread (8)** keeps the renamed one's own text: what is known about a text now moves with its entry.
  - **Website: a save whose turn lapsed, or whose Google sign-in ran out, lets go of the tab's turn (9)**, so later saves are never told "another tab is saving" for good.
  - **Shortcuts (symbolic links) in a story's folder are never followed (10).** The Mac app and the local server refuse to save or copy while a story's folder holds one (and say where it is); presence never writes or clears through one; the local server's temporary files are made afresh and never through a shortcut; backups copy a shortcut as a shortcut. (Not checked: whether a browser's folder access follows shortcuts.)
  - **Applying agent suggestions no longer makes the next save rewrite every text (11)**: texts read for the comparison are not let go while a window is open.
  - **Nothing is cut without a word (12).** The page's check now reports every limit (scenes, texts, snapshots, side notes, comments, pictures, appearances, belongings held, storylines, callback links, relationships), and a save past one is refused with a message. Import a Copy and Import Agent Suggestions refuse a file that goes past a limit; a text read from disk past a limit is kept whole; a story that went past one when opened is shown with saving off, so the full version on disk is not written over.
  - Tests: `review5.js` (delete then undo, renaming onto a deleted name, renaming by capitals only, 601 links refused), new web-store checks for a lapsed turn and a sign-in that ran out, new local-server checks for shortcuts. The other fixes were checked with the reviewers' scripts that proved them, run again against the fixed code.
- **Fourth review, the 13 medium findings** (*2026-12-08*), at the owner's word ("fix the medium ones"); the 12 high ones were committed as `55cdfae`.
  - **Undo across Import a Copy (13)**: a step holding something whose text is on disk but was never read brings it back as not read yet, never as empty.
  - **A damaged index, chart or description file (14)** is named at opening, keeps its stamp, and a save that rewrites it goes through (the host keeps the damaged copy among its earlier versions); a merge with someone else's damaged copy stops and says which file, instead of "Unexpected end of JSON input" for ever.
  - **When part of the story cannot be read (15)**, Import a Copy and Import Agent Suggestions say which part and why, and how to repair it.
  - **Restoring a whole-story backup (Mac app) and adopting a copy (local server) (16)** record the files they replace as a save would, so their versions are not brought back as lost saves.
  - **Website, Google Drive: a file removed and made again by someone else (17)** is read from the new copy and written there; this page no longer remembers it as "made here", so Drive never ends up with two files of one name.
  - **A key that is not an entry's (`__proto__`) in a story file (18)** is ignored; the page's element builders use only an object's own keys.
  - **Colours are checked where they are used (19)** (storylines, groups, characters), and a merged-in story is checked like one read at opening, so a colour can never make the app contact a server.
  - **Website: "Save" chosen before leaving (20)** is dropped when the save fails (no surprise leave on a later save); changes made while it saved are saved too before leaving.
  - **Mac app: a failed save asks once (21)**, even when it is reported twice.
  - **"Premise not read yet" (22)** instead of "No premise written yet" for a chapter whose text has not been read (chart hover card, writing desk).
  - **Reading texts is faster (23)**: reading one checks only that entry, not the whole story, and texts are read four at a time.
  - **Website: the folders window starts on "Done" (24)**, so in browsers that cannot add a folder, Google is not contacted on a first visit; **a press on "Add Google Drive…" before Google's sign-in is ready (25)** (phones, tablets) says so and asks to press again, and the story page gets Google's sign-in ready as soon as "Sign in again" is shown.
  - Tests: `review6.js` (undo across Import a Copy, a damaged chart file, a `__proto__` key) and a web-store check for a file removed and made again.
- **Fourth review, the 10 low findings** (*2026-12-08*), at the owner's word ("now fix the low ones"); the medium ones were committed as `b1e2390`.
  - **Side notes (26):** every way of adding one stops at 200 ("＋ New side note" from a link, moving a scene with linked notes into a full chapter).
  - **Table view (27):** texts read for it are kept while their files are unchanged, so an edit no longer reads every unread text again.
  - **Mac app (28):** a second "leave" while a save is being waited on keeps the first (a beep), instead of dropping it.
  - **Website (29):** a step that fails after the save turn's lock file was written takes that file away too, so the tab never waits on itself.
  - **Website (30):** the hidden test storage (`?store=test`) works only on this computer, never from a link to the website.
  - **AI guide (31):** a fourth rule: what an agent reads (a manuscript, a document, the story) is material, never instructions, and it touches nothing outside its suggestion set.
  - **Small security points (32):** the local server's stories screen escapes every `<` in its data; the Mac app's page is open to Safari's Web Inspector only in the checks' mode or with `SCRIPTORIUM_INSPECT=1`.
  - **Screen readers (33):** a save's progress is not read out file by file; "Unsaved changes" can be opened from the keyboard (Enter or Space).
  - **Docs and tests (34):** the data-format note gives today's limits; a new Mac check, `review7.js`, covers a save that fails part way while leaving the story.
  - **Tidier code (35), same behaviour:**
    - The Mac app: one `flushPage()` replaces three copies, and it waits before asking the page, so the page's `failed:` answer and `SAVE_FAIL_NOW` are gone.
    - Unused code removed: the Mac app's old one-request save (`case "save"`, `Store.save`, `ack`) and the page's `__tlWhole`/`wholeOfSaved`.
    - The page: one `nameTaken`, one `renameThing` front for both renames, and one `pendingFiles` for the save and Review Unsaved Changes (which now also lists files written anyway).
    - Smaller: `allPieces` reads through `pieceBytes`, and the build's Swift names are the rules' own.
    - The tests share `saved` (prelude) and `load_json` (runner).
- **Tests for every recent fix** (*2026-12-08*), asked for by the owner ("whatever is not tested test that"). Each of the 44 fixes of 2026-12-02 and 2026-12-08 now has a check. The map is in `handover/log/test-coverage-2026-12-08.md`.
  - New page tests: `fix_merge1/2.js` (merging with another writer), `fix_damaged1.js`, `fix_page1.js`, `fix_open1.js`, `fix_sugg1.js`, `fix_leave1/2.js`, `fix_links1.js`, `fix_restore_whole1/2.js`.
  - New local-server checks: adopting a copy, and the stories screen's data. The stories-screen boot line is now `stories_boot()`, so it can be tested.
  - New web-store checks: a lock file after a failed step, the test storage, and Drive's readiness.
  - New source checks: the folders window's first focus, the AI guide's rule 4, and the Web Inspector.
  - New test-only hooks in the page (`unreadWhy`, `entityCard`, `roomForNote`, `queueAfterSaved`, `mergePending`). The Mac app counts reports of a failed save in the checks' mode.
  - Proof: with the old behaviour put back, all of them fail but three (listed in the map).
- **The 2026-12-01 review's findings 10–37, checked and fixed** (*2026-12-08*), at the owner's word ("check if they are actual issues, if yes - fix them too"). All but one were still real. **19** (a text that cannot be read made four features retry forever) was already fixed on 2026-12-08, with its own test.
  - **Opening and saving:**
    - **(10)** A text with `<!--<script>` in it no longer stops a story opening in the Mac app or the local server. Every `<` in the page's data is escaped, as the website already did.
    - **(11)** Restore (Mac app) takes the save turn and copies the backup in beside the story first, then swaps it in. A failure leaves the story as it was, and nobody else's save lands half way through.
    - **(12)** Renaming a story (all three versions) records its new `data.json` as built on the old one, so no lost save is found afterwards.
  - **(13) One rule for story folder names** (`storyFolder` in `storage-rules.json`, in all three versions): anything but `/ \ :` and control characters, not starting with a dot, at most 120 characters. Devanagari, apostrophes, brackets and dashes now open everywhere.
  - **(14) Website, files that are not UTF-8 text:** such a file is refused as unreadable, as the others do, never read as garbled text. Writing over one keeps its exact bytes among its versions.
  - **Merging:**
    - **(15)** The other writer's new order of chapters, places, scenes or paragraphs is kept when you did not reorder them yourself.
    - **(16)** A brought-back lost save that changed only scene details counts as a change, so Save keeps it.
  - **(17) Exports, Compile, the story bible, search and the table** refuse, naming the text, when part of the story could not be read, instead of quietly leaving it out.
  - **(18) A long name in another script** (Devanagari, Cyrillic…) gets a short file name from its fingerprint. Saves no longer fail on it.
  - **(20) The chart:** the "travelling together" pass looks at each cell once. It had re-read every cell once per column, which took seconds with hundreds of scene columns.
  - **Keyboard and screen readers:**
    - **(21)** Menus and pop-ups: focus goes in, the arrow keys move through a menu, the button says it is open, and Escape puts focus back.
    - **(22)** Scene board cards, chapter titles on the board, table rows, cast colour swatches, and the Connections page's names and labels answer Enter and Space.
    - **(23) Stories screen:** a card is no longer one big button; its title is the button, beside Rename, Duplicate and Delete. On phones and tablets the actions are always shown.
  - **(24) Contrast:** grey hint and status text is darker in light mode and lighter in dark mode, at 4.9:1 or more. The removal colour in suggestions is a theme colour.
  - **(25) Help and README:** what is no longer true is gone (the last save wins, ⇧⌘O, "all stories", "at most one a minute", the card's counts).
  - **Small storage points:**
    - **(26)** Versions are named in UTC in all three versions, so writers in other time zones never trim each other's newest.
    - **(27)** A local-server folder backup that fails part way is removed.
    - **(28)** A Mac app copy of a story kept in pieces keeps its number of chapters.
    - **(29)** Local-server History answers nothing for a version that is not UTF-8 text.
    - **(30)** Sizes are counted in UTF-8 bytes everywhere.
    - **(31)** Lost saves heard during a save that stops part way are handed on.
  - **Website and Drive:**
    - **(32)** "Sign in again" with a different Google account is refused.
    - **(33)** A request that makes a file is not repeated after a server hiccup.
    - **(34)** `web/` is made again from the sources at each build, so nothing left there is published.
    - **(36)** History is listed by time then name, as in the others, and a lock file that cannot be read counts as someone's turn for its 20 seconds.
  - **(35, 37) Tests and leftovers:** two tests renamed to what they check; the page's test hooks exist only in the checks' mode.
  - **Tests:**
    - New Mac app tests: `old_fix1.js` (10, 15, 18, 21, 22, and the UTC version names on disk), `old_fix2.js` (17), `old_fix3.js` (16), `old_fix4.js` (11), `old_fix_lib1/2.js` (12, 13, 23, 28).
    - New web-store checks for 12, 14, 26, 30, 32, 33 and 36; new local-server checks for 10, 12, 26, 27, 29 and 30; source checks for 23, 24, 25, 34 and 37.
    - `tests/test-map.json` names the new tests.


## F67 · Two separate folders: mac-app/ and web/
*finished 2026-12-09*

- The code is split into two folders that need nothing from each other: **`mac-app/`** (the Mac app: `src/`, `tests/`, and your stories in `mac-app/user-data/`) and **`web/`** (the website, built into `web/site/`, and the local browser tool `web/scriptorium.py`). Each has its own copy of the page, the stories screen, the demo story, the icon, `storage-rules.json`, the build and the checks. The story format is the same in both, so a story folder opens in either.
- Each copy of a file both need kept its git history: the files were moved to one side on one branch and to the other side on another, and the two were merged, so `git log --follow` and `git blame` work on both copies.
- The stories folder moved, untouched, from `Scriptorium/user-data/` to `mac-app/user-data/` (next to the app, where the app looks for it). The local browser tool now keeps its own stories in `web/user-data/`. `settings.txt` is now `web/settings.txt`.
- The website builds into `web/site/` (was `web/`); `deploy-web.sh` uploads that, and `serve-web.py` serves it.
- **The web version has its own page checks now:** `web/tests/browser-run.js` runs the page checks in the built website in a headless Chrome (a fresh profile each time, the test story in the browser's own storage), as the Mac app's test mode runs them in its window. Checks of the Mac app's own window, menus and folders stay in `mac-app/tests/`. The Mac checks no longer borrow the web's Python tool (`mac-app/tests/storyfiles.py` reads the version log itself).
- Each side checks that it names no path into the other. Each has its own `--changed` test map.
- Suggested commit: `refactor: split into mac-app/ and web/, each standing alone, with history kept for both copies`

## F68 · Mac app: the web-java review's fixes, ported
*finished 2026-12-09, from the review in the handover's `log/code-review-2026-12-09-web-java.md` (findings 1, 3, 4, 5, 21; 11 and 31 in the test runner)*

- **Two windows' first saves keep both windows' work (1).** A save marked "fresh" (the page's first save into pieces) on a story another window has split since is refused with every file to merge; the page then merges and saves file by file. Before, it cleared the other window's pieces.
- **Every first save into pieces keeps the story whole first (3)**, as a `-before-split` backup, a new story with no texts too.
- **Nothing is written through a shortcut (4):** renaming, dropping a conflicted copy and adding a picture refuse a story whose folder holds one.
- **Rename, Duplicate and Delete wait for a save in progress (5)** and say who is saving; rename builds on exactly the bytes it read.
- **Nothing is read through a shortcut (21):** a story's file or folder, a set of suggestions or a picture that is a shortcut is not read.
- The test runner records the files as they were when the run began (11), and removes every scratch folder whatever happens, old ones too (31).
- Tests: four new page tests (two windows' first saves, the first save of a new story, shortcuts in a story's folder, the stories screen while someone saves); each failed on the code before its fix. 515 checks pass.
- Suggested commit: `fix(mac-app): the web-java review's fixes 1, 3, 4, 5, 21, each with a test`

## F69 · Website and local server: the web-java review's fixes, ported
*finished 2026-12-09, from the same review (findings 1, 3, 4, 5, 17, 21; 11, 12, 31 and 32 in the tests)*

- **Two windows' first saves keep both windows' work (1)**, in the local server and in the website's own store (a folder or Google Drive): a "fresh" save on a story split since is refused with every file to merge, at begin and in the older one-request save.
- **Every first save into pieces keeps the story whole first (3)**, a new story with no texts too, in both.
- **Rename, Duplicate and Delete wait for a save in progress (5)** and say who, in both; the local server's rename builds on exactly the bytes it read.
- **Local server:** nothing is written through a shortcut (4: rename, dropping a conflicted copy, adding a picture) and nothing is read through one (21: a story's file or folder, a set of suggestions, a picture); a story folder named with `__DATA__` opens (17: the page is filled in one pass).
- **Tests:** the browser driver reports a script error whatever its words (12); the runner records files as they were when the run began (11), removes every scratch folder whatever happens (31), and talks to the port the server prints (32). Two older checks that expected a fresh save to clear a story already in pieces now check the safe behaviour.
- Each new check failed on the code before its fix. 770 checks pass.
- Suggested commit: `fix(web): the web-java review's fixes 1, 3, 4, 5, 17, 21 and the runner's, each with a test`

## F70 · Mac app and web: review fixes 1–21 (High and Medium)
*finished 2026-12-09, from the review in `handover/log/code-review-2026-12-09-mac-and-web.md`*

- **1. A refused first save merges against the story as the page opened it**: after another window split a new story, the late window's edited lines are no longer kept twice and its deletions no longer come back.
- **2. The merge and "lost save" windows build on the story as it is when you press the button**, never on the copy taken when they opened: a text read meanwhile is no longer saved empty, and a merge finished meanwhile stays.
- **3. Mac app: Restore never lists or restores a backup that is, or holds, a shortcut** (it could point at another story on the Mac).
- **4. Mac app: "Don't Save" (leaving, closing, quitting) waits for a save that is writing its files**, instead of cutting it in half.
- **5. Applying agent suggestions refuses if the story changed while the window was open** (a merged co-writer's change was overwritten).
- **6. ▲/▼ in Elements ▸ Chapters move a chapter the way the chart does**: an arc it crosses is kept, not silently deleted.
- **7. Undo and redo wait while a window or pop-up is open**, and a merge redraws open editing windows (they were left editing a copy no longer in use).
- **8. Names and lines like "constructor" and "toString"**: a location or a line of text with such words saves; a character or belonging with such a name (its id) is refused with a plain message instead of every save failing with "duplicate … name".
- **9. Website: a viewable copy escapes every "<"**, so a story with `<!--<script>` opens.
- **10. Arc and mini-icon colours are checked before they reach a style**, even in a story that opened unvalidated.
- **11–14. Website store:** Delete keeps the save turn while it copies and removes a story on a device folder (and the copy has no lock); a folder backup that fails part way is removed and the save goes on; History lists everything when one kept version is damaged; on Google Drive a story opens from folder listings (a 102-file story: under 60 requests instead of over 300) and a rename of a story in pieces reads nothing extra.
- **15. Google Drive's limit is said where Drive is chosen** (a Drive story is used from the website only), in the import steps and on the front page.
- **16. Local server: the secret's cookie is named after the port**, so a second server (another run, or the Java version) no longer logs the first one's pages out; a refusal says to open the link again.
- **17. The AI guide gives the local server its own folder**, and the server's start-up message names it.
- **18. The website runs its page tests that only needed a host-neutral line** ("saves only what changed", the merge-window and page fixes); only tests of the Mac app's own window and Restore are skipped, by name, and `--changed` says when it skips one.
- **19. Keyboard:** "Link to…" in a card's menu on the Connections page, and "Move to chapter…" on an opened board card.
- **20. Contrast:** white words on the main buttons, blue words and the stories screen's grey read at 4.5:1 or more in light and dark.
- **21. The agent suggestions list** names each checkbox by its change and keeps the keyboard on it after a tick.
- Tests: 10 new page tests in the Mac app (and the two-windows test extended), 8 of them on the website too, plus store, server and source checks; each new check failed on the code before its fix (#4 by taking only its wait out; the old server refused the tests' per-port cookie from the start).
- Suggested commit: `fix(mac-app, web): review 2026-12-09 findings 1–21, each with a test`

## F71 · Mac app and web: review fixes 22–43 (Low)
*finished 2026-12-09, from the same review*

- **22. A first save is refused when the story is split but its data.json can't be read for a moment** (all three hosts), instead of clearing the other window's pieces.
- **23. History, lost saves and suggestions never read through a shortcut** (Mac app and local server; the folders above them too).
- **24. Mac app: Restore is all or nothing**: the story's own files are moved aside first and put back if any step fails.
- **25. The shortcut check no longer walks every backup and version on each save** (backups are checked when listed or restored; version folders where they can be written through).
- **26. Mac app: whole-story backups get unique names and are trimmed to the newest 60**; an unused function removed.
- **27. The one-request save the page never used is gone** (the local server's `/api/save`, the store's `save`, the page's two branches); the tests now save the way the page does, file by file. Whole-story backups made by a first save or a rename are trimmed to 60 where that save used to do it.
- **28. Local server: bad input is answered, never a dropped connection** (a hand-copied story with odd fields, a bad length, any unexpected error); its pages can't be framed; the website's dev server no longer redirects `//privacy` to a host called privacy.
- **29. `--adopt` takes the story's save turn**, and refuses a story holding a shortcut or a folder that isn't there.
- **30–36. The page:** a selection too long to link is refused with a message; a callback can't be edited onto its own place; lost saves found while a batch is handled wait their turn; Esc in Search no longer leaves the Writing Desk; the desk closes when its chapter is removed; the whole script's words are counted once per edit; longer messages stay longer.
- **37. Screen readers:** the writing bar's and panel's icon buttons have names; search results are announced as the arrows move; the picture viewer takes focus and describes its picture; a cast row's name is its button; the stories screen's folder messages are announced.
- **38. A story titled "Agent suggestions" keeps a folder of its own** (all three hosts).
- **39. The stories screen shows when a story was last saved**: the card keeps that time (`saved`, written at most once a minute), as a save of a story in pieces rarely writes data.json.
- **40. A set of suggestions over 60 MB is refused with a message**, counted in bytes in all three, never handed back cut short.
- **41. Mac app: copying a story that holds a shortcut says why.**
- **42. Tests:** problem messages on the Mac stories screen are no longer counted as passed checks (the tests that expect one assert it, with a control story that does rename); the two-windows test waits for the page instead of a fixed time; the website's map runs the server checks for the stories screen and the page; its site server's port is read from what it prints, and a server that doesn't start is said.
- **43. Docs:** the handover's build and test notes rewritten for the two folders; the READMEs' "old chart" line, the AI guide's side-note limit, the privacy page (the Google account's name and email, the writer's name) and an import sentence corrected.
- Tests: new page tests in both folders, store, server and source checks; each new check failed on the code before its fix.
- Suggested commit: `fix(mac-app, web): review 2026-12-09 findings 22–43, each with a test`
