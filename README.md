# Scriptorium: user guide

A small Mac app for planning and writing a story, in one place. It keeps the cast, the locations, the chapters and scenes, the storylines and the notes together, and shows them in several views: a timeline chart, a scene board, a connections map, a table and a writing desk.

Its heart is the chart, which answers one question: **who was where, at each point of the story?** Every character and belonging is one coloured line. Rows are locations, columns are chapters (or any points in time you choose). A line stays level while someone stays put, and slants straight to the next location when they move. When people are in the same location at the same time, their lines run together.

Everything stays on your Mac. Nothing is sent anywhere, and the app never connects to the internet.

![The chart, the Cast list on the left, and a chapter's scenes open in the details panel on the right](docs/screenshots/01-overview.png)

*The chart (rows are locations, columns are chapters, arcs and sub-arcs along the top), the Cast list, and a chapter's plot open in the details panel. The screenshots in this guide use sample text, not your story.*

---

## 1. Opening it

Double-click **`Scriptorium.app`** in this folder (drag it to the Dock if you like).

![The stories screen: one card for each story, and a New story card](docs/screenshots/19-stories.png)

The first screen lists your **stories**, one card each (its name, how many chapters, characters and scenes it has, and when you last edited it). **Click a card to open that story**, or press **New story** (**⌘N**) and give it a name. The dialog has a **Start with example elements** box: tick it and the story starts with a few made-up **names only** (groups, characters, belongings, locations, chapters and storylines): nothing is plotted on the chart and nothing is written, so they are just something to rename, move around or delete. Leave it unticked for a completely empty story. It is ticked for you only the first time, when you have no stories yet. Each card also has **Rename**, **Duplicate** and **Delete…** (point at the card to see them; Delete moves the story to the Mac's Trash after asking). With more than six stories a **Find a story** box appears.

To switch stories, press **‹ Stories** at the top left of a story: if it has unsaved changes you are asked whether to **Save**, **Don't Save** or **Cancel**, then the list comes back.

**Several folders (Mac app).** The line at the bottom of the stories screen says where your stories are kept, with an **Add/remove folder…** button (also **File ▸ Add or Remove Stories Folder…**). The dialog lists each folder with its path, a **Show in Finder** button and **Remove**; **Add a folder…** picks another one (an empty folder is fine, or one in iCloud Drive, Dropbox, or a Google Drive for desktop folder to keep stories in Google Drive). Stories from every folder show together, each card saying which folder it is in once there is more than one; **New story** asks which folder to keep the new story in; a copy stays beside its original. **Remove** only stops Scriptorium using a folder: nothing inside it is deleted, and there is always at least one folder. The choice is remembered for this copy of the app. (The web version has the same dialog; see section 1, *On the web*.)

![The New story window with the example elements box ticked](docs/screenshots/20-new-story.png)

The first time, macOS asks whether the app may use your Desktop folder. Click **Allow**, otherwise it cannot save.

If you used an earlier version that kept one story directly in `user-data/`, it is moved, untouched, into a folder of its own the first time you open this version, and shows up as your first card.

### In a web browser

The same app also runs in a browser, on the same stories: double-click **`Scriptorium in Browser.command`** (or run `python3 scriptorium.py --serve`). A window opens that says Scriptorium is running and your browser opens on the stories screen, at **`http://scriptorium.localhost:8765/`** (any address ending in `.localhost` is your own computer, so this needs no setup; if port 8765 is busy, another one is used). It is a small server that only answers **this Mac** (it listens on `127.0.0.1` and wants the secret from the link it printed, so other websites and other computers cannot reach your stories), and nothing is sent anywhere. Close that window, or press **Ctrl+C**, to stop it.

- It uses the same `user-data/` folders as the Mac app, so a story you start in one opens in the other. **Edit a story in one place at a time:** nothing checks whether the story was changed somewhere else (the other app, another browser tab) since you opened it, so the last save wins. The newest version from each minute of editing is kept in `backups/`, and a change like that can be got back with **File ▸ Restore a Previous Version…**. (A check per small file is planned for when a story is split into smaller files.)
- With no menu bar, the Mac app's **File** menu is a **File ▾** button in the top bar (copies, story bible, manuscript, rename, all stories). *Restore a Previous Version* stays Mac-menu-only (or copy a backup by hand).
- Shortcuts that would clash with the browser's own use **Option (Alt) + a letter** instead: **E** edit, **J** scene board, **T** table, **W** writing desk, **B** black out, **H** hide, **F** focus chart. Zoom the text with the browser's own zoom (⌘+ / ⌘−); the chart has its − + Fit buttons. Pictures, exports (they download as files), search, undo and everything else work as in the Mac app.
- View settings (hidden groups, zoom, theme, folded groups…) are remembered **by the browser**, per story, so each browser keeps its own.
- Checked in a Chromium-based browser; Safari and Firefox use only standard features and should work too (scrollbars are only styled in Safari and Chrome-based browsers).

### On the web, with your stories in a folder on your own computer

The `web/` folder (made by `python3 app-src/build.py`, or just `python3 app-src/build.py --web`) is the whole app as **plain files with no server**. Put it on any static host, or try it here with `python3 app-src/serve-web.py` (it serves the clean addresses below the way Cloudflare Pages does) and open `http://scriptorium.localhost:8792/`. The first time, the page asks you to **choose a folder**; your stories are then kept in it exactly as the Mac app keeps them (one folder per story with `data.json`, `index/`, `chart/`, `entries/`, `bodies/`, `snaps/`, `versions/`, `backups/`, `images/` and a small `card.json`), so you can pick the Mac app's `user-data` folder, or an empty folder (or one inside iCloud Drive, Dropbox or a synced drive to have the stories on every computer).

- **The pages and their addresses.** `/` is the **front page** (what Scriptorium does, with screenshots, and an *Open Scriptorium* button; someone who has been here before sees *Start writing*); `/choose-story` is the app itself (where you pick a story; it has a *Back to the homepage* link); `/privacy` is the **privacy page** (it shows a contact address if you set `contactEmail` in `settings.txt`). Every section has its own address that opens the same page at that section, for example `/homepage/features`, `/homepage/private`, `/privacy/google-drive` or `/privacy/your-choices` (the privacy headings show a **#** link to theirs). They are real files made by the build (`homepage/` and `privacy/`), so any static host serves them with no rewrite rules, and they are marked noindex so search engines list each page once. Files are named `choose-story.html`, `privacy.html` and so on; Cloudflare Pages (and `serve-web.py`) serve them without the `.html`, and send `/privacy.html` to `/privacy`. The pages assume they are served from the top of a site (`/`), not from a sub-folder. The front page's pictures are the guide's screenshots, turned into light WebP files by the build (`tests/make-screenshots.py` retakes them).
- **Short clips on the front page.** Five silent loops (placing people on the chart, split scene wise and chronological order, the scenes board, the writing desk, search) are recorded from the real app on an invented story by `python3 tests/make-videos.py` (needs ffmpeg; it scripts each clip in `tests/videos/`, draws a cursor and a caption in the page, and encodes small MP4s into `docs/videos/`). The build copies them to `web/video/`. They play only while on screen, have a pause button, and stay paused for visitors who prefer less motion.
- **Nothing is uploaded.** The page has no server to send your story to; it reads and writes your folder directly, and its files never contact any other site.
- **Folders on your computer need Chrome, Edge, Brave or Opera on a computer** (they are the browsers that let a page save into a folder). Safari, Firefox, phones and tablets can only use Google Drive (below), or show a message saying so.
- **Several folders.** The stories screen's **Add/remove folder…** button (bottom of the page) lists the folders you have connected: **Add a folder…** connects another (its stories appear alongside the others, each card saying which folder it is in, and *New story* asks which folder to keep the new story in); **Remove** only stops Scriptorium using a folder, and nothing inside it is deleted. A copy of a story stays in its own folder.
- Each time you come back the browser asks for permission again: press **Reconnect** (one click per folder).
- **Delete** moves a story into a **Deleted stories** folder inside yours (drag it back out to restore it). A story changed somewhere else (another tab, the Mac app) is overwritten by the last save, with the earlier version kept in `backups/`.
- Everything else (File ▾ button, Option+letter shortcuts, view settings kept per browser) is as in the browser version above.
- **Google Drive.** If the host has switched it on (`googleClientId` in `settings.txt`, see [docs/google-drive-setup.md](docs/google-drive-setup.md)), **Add/remove folder… → Add Google Drive…** keeps stories in a **Scriptorium** folder in your own Drive. The app sees only the files it makes itself, nothing else in your Drive. It works in every browser, not only Chrome and Edge. Google's sign-in lasts about an hour; when it runs out the page shows **Sign in again** and saves what was waiting. 
- Not done yet: keeping stories in the browser's own storage (planned).

## 2. What is in this folder

| Item | What it is |
|---|---|
| `Scriptorium.app` | The app. |
| **`user-data/`** | **Everything you create: one folder per story.** Inside a story's folder, the story is kept in **small files, each about one thing**: `data.json` (the title and settings), `index/` (chapters and arcs, characters and groups, locations, belongings, storylines, links and relationships: one file each), `chart/` (the positions in each chapter), `entries/` (each chapter, character, belonging or location described: its scenes' titles, status, place, storylines and time with a word count and preview, its notes' titles, pictures), `bodies/` (its text, kept as paragraphs with ids so two people's edits merge paragraph by paragraph), `snaps/` (its scenes' snapshots) and `versions/` (the earlier versions of each file); a story opens with its descriptions only, and each entry's text and snapshots are read when you open it (or when a feature needs the whole story, such as search or an export); a save writes only the files you changed; `backups/` holds its last 60 versions; `images/` holds the pictures you add; `.presence/` holds a small file for each window that has the story open; `card.json` is a tiny card for the stories screen (version, folder, title and number of chapters; safe to delete, it is rebuilt). Nothing else is written automatically. |
| `app-src/` | The app's source files, only needed to rebuild the app. |
| `Scriptorium in Browser.command` | Double-click to run Scriptorium in a web browser (see section 1). |
| `web/` | The static web version (plain files, no server): see section 1. Made by the build; not part of your stories. |
| `scriptorium.py` | The command-line helper and the browser version's server (see sections 1 and 18). |
| `tests/` | The app's checks and the script that retakes the guide's pictures. |
| `docs/screenshots/` | The pictures used in this guide. |
| `docs/icons/` | The icon designs that were tried (the chosen one is named in `app-src/icon.txt`; `app-src/icons.py` draws them all). |
| `README.md` | This guide. |

Back up or move `user-data/` and you have moved all your stories (copy one story's folder to move just that story). Nothing you create is stored anywhere else
(apart from window and view preferences, which the app keeps in the Mac's normal preferences).

## 3. The chart in one minute

- **Rows are locations**, in the order you set. The bottom row, *gone / not in the story*, means "not around any more".
- **Columns are chapters** (points in time), in the order you list them. They do not have to match chronological order.
- **A line is one character.** Belongings are dashed lines in their group's colour.
- **A mark** shows where a person is at a chapter. **Solid marks** are positions you set by hand; **hollow marks** are the same position carried forward.
- **A position means "from this chapter on, they are here"**, until you place them somewhere else. You only record changes.
- **Names** sit on the lines, spread out so they never overlap and always stay inside the chart. A character can be called something else from a given chapter (section 9).
- People in the same location at the same time share one height, so their lines meet; where they travel together, their colours alternate along the shared line.
- Characters, belongings and locations can all belong to **groups**, each with a colour and an icon you choose (section 10).

The chart starts empty except for the lists of locations, characters and belongings. You add chapters and place people yourself.

## 4. Getting started: your first few positions

1. Turn **Edit** on: the **✎ Edit** button on the chart itself (bottom right) or **⌘E**. Edit only applies to the timeline chart, so it has no button in the top bar, and ⌘E in the other views just tells you to switch to the chart. The chart gets a blue border while editing is on. Edit also shows an **✎ Editing** strip under the top bar with a hint about how to place people (the old row of tool buttons is gone: everything it did is in the **Elements** menu of the top bar). **Positions can only be placed or changed while Edit is on**; with Edit off the chart is view-only, so nothing moves by accident.
2. Click **＋ Chapter** a few times to make columns. Rename them later (section 7).
3. In the **Cast** list on the left, click a character (or click their line on the chart). A chip at the top shows who you are placing.
4. Click the chart: the **column** is the chapter, the **row** is where they were. A mark appears.
5. Click another chapter column and another row to say they moved. The line slants between the two.
6. Press **Esc**, or click ✕ on the chip, to deselect.

Click the bottom row to mark someone as **gone** from that chapter on. **Clicking never moves or deletes a position that already exists**: to change one, drag its mark (section 5).

## 5. Placing and moving people: every way

| To do this | Do this |
|---|---|
| Select someone | Click their name in the Cast list, or click their line or mark. Works with Edit on or off (use it for ⌘B / ⌘V, section 11). |
| Place someone (Edit on) | Select them, then click a cell. If they already have a position at that chapter, nothing changes and you are told to drag instead. |
| Place by dragging (Edit on) | Drag a name from the Cast list onto a cell of the chart. |
| Move a position (Edit on) | Drag one of its marks to another location and/or chapter. Solid marks are positions you set; **hollow marks** are the same position carried forward into later chapters. Drag a hollow mark to change where they are *from that chapter on*. |
| Remove a position (Edit on) | **⌥-click** (Option-click) its solid mark. ⌘Z undoes it. |
| Mark someone gone | Place them in the bottom row. |
| Belongings | Same as characters. Click a location for "it was here", or click or drop **on a character's mark** to say that character holds it (it then travels with them). |

Undo (**⌘Z**) reverses any of it. (Dragging a location row by its name to reorder the rows still works with Edit off.)

## 6. People who are together

When two or more people are in the same cell, their marks become **one round mark** (split into their colours if they were all set by hand, a hollow ring if they were carried forward).

- **Rest the pointer on that mark** for a moment: everyone in the cell **fans out with their names**, in bigger marks that are easy to grab. With Edit on, **drag one name's mark** to move just that person. Move the pointer away and the fan closes. (Double-clicking the mark also opens or closes the fan.)
- Dragging the merged mark itself (Edit on) moves everyone together.
- **Hovering a shared stretch of line** lists everyone travelling together on it.

## 7. Chapters (columns)

- **＋ Chapter** adds one at the end.
- **Chapters…** opens a list where you can rename, reorder (▲ ▼), remove, add one right **after** another (＋ after), or add many at once, one name per line.
- In Edit mode you can also double-click a chapter's name at the top of the chart to rename it.
- **Reorder by dragging.** Drag a chapter's name along the top of the chart left or right: its column is tinted and a blue line shows where it will land; let go to move it (a plain click still opens the chapter). On the **scenes board** (section 14) drag a column's heading the same way. The chart, the board and *Chapters…* all use the **one chapter order that is saved in your timeline**, so a move made in any of them shows in the others straight away, and ⌘Z undoes it. Positions stay with their chapters; because a position means “from this chapter on”, moving a chapter changes where people are carried forward from.
- A new chapter, even one added between two others, starts with everyone **where they were in the chapter before it**; you only change what changed.
- Removing a chapter also removes the positions set in it (Undo brings it back).

### Arcs and sub-arcs: grouping chapters on the chart

Each arc and sub-arc can have a **description**: click it (with Edit on) and type it under the name. Hover the arc on the chart to read it, and in the Writing Desk the **Scene settings** panel shows the arc and sub-arc the scene's chapter is in, with their descriptions.

![Edit mode with the Arc and Sub-arc rows above the chapter names](docs/screenshots/08-arcs-edit.png)

Two thin rows above the chapter names group **consecutive chapters**: the top row holds **arcs**, the row under it **sub-arcs**. An arc is made of whole sub-arcs; a sub-arc is a run of chapters.

- **Make one:** turn **Edit** on (the two rows appear), then **drag across the chapter columns** in the *Arc* or *Sub-arc* row. A single click makes a one-chapter group. A box opens so you can name it straight away.
- **Resize one:** with Edit on, **drag either end** of an arc or sub-arc left or right; a dashed outline shows where it would end up (blue if allowed, red if it would break a rule below), and it snaps to the chapter columns when you let go.
- **Change one:** click it. In the box you can rename it, move its **start** or **end** one chapter **◀ earlier / later ▶** (same as dragging), pick a **colour** (or *Automatic*: an arc gets a colour of its own and its sub-arcs share it), or **Remove** it (the chapters stay; **⌘Z** brings it back).
- **Rules, kept for you:** groups in a row never overlap; a sub-arc has to sit inside one arc (it can't cross an arc's edge); an arc drawn over part of a sub-arc grows to include the whole sub-arc. When a move would break a rule, a message says so and nothing changes.
- Chapters outside any arc are fine. Adding a chapter in the middle of a group puts it in the group; removing a chapter shrinks the group (a group that was only that chapter goes away); moving a chapter out of an arc or sub-arc takes it out of the group (a group that ended on it keeps the chapters that were really in it), and moving one into the middle of a group puts it in.
- With Edit off the rows only show if you have made arcs. Clicking an arc then tells you its chapters. A chapter's details panel names its arc and sub-arc under the chapter's name.

## 8. Locations (rows)

- **Drag a location by its name** (the ⋮⋮ at the left edge) up or down to move its row. A blue line shows where it will land.
- **Locations…** lets you rename, reorder, remove or add locations (or many at once, one per line).
- Removing a location removes the positions that used it (Undo brings it back).
- The list starts with two ready-made locations, **Not born** and **Dead**, for the stretches before someone appears and after they are gone (added once to your list, at the bottom; rename or delete them like any location). The chart's grey *gone / not in the story* row at the bottom is separate and still there.

## 9. Characters, names and belongings

- **Characters…** lets you add a character, rename, change group, edit the role note, remove, and open **Names…** (below).
- **Belongings…** lets you add, rename, give a belonging a **group**, add a note, or remove belongings.
- **Rename quickly:** double-click a name in the Cast list (or select it and press **F2**), type, press Return. Renaming keeps all positions.
- **Main name and chart names:** the *main name* is what the Cast list shows and what the app uses everywhere. A **chart name** is a different name shown on the chart for a **stretch of chapters**: pick the *first* and *last* chapter (or "to the end of the story") and the name. For example "Prince Arjun" for chapters 1–10, then "Partha" for 11 onwards. Outside every stretch the main name is shown; if stretches overlap, the one that starts later wins. Set them in the **Aliases** column of a character's details panel (a table: name, first chapter, last chapter, with a **＋ Add an alias ▾** button under it that opens the form), or from **Names…** in the Characters… list. Belongings have the same **Aliases** column and their chart name changes the same way; a location's aliases are notes (its row keeps the main name). The chart writes each name on its own stretch of the line, and hovering still tells you who it is.
- **Rearrange the Cast list:** drag a name up or down to reorder; drag it onto another group's heading (or between its names) to **move it to that group**. Belongings work the same among belonging groups.
- Removing a chapter also removes the chart names set for it.

## 10. Groups, colours and icons

**Groups…** (Elements menu) is where groups live. Its three sections (character, belonging and location groups) are **dropdowns**: open the one you want. There are three kinds: **character groups**, **belonging groups** and **location groups**. For each group you can:
- choose its **icon** from a catalogue of 28 (circle, star, heart, moon, flame, sword, shield, crown, mountain, house, tree, book, eye, gem and more);
- choose its **colour**: one of the eight palette colours (they follow light and dark mode), neutral grey, or your own `#rrggbb` / the system colour picker;
- rename it, reorder it (▲ ▼), remove it, and add as many new groups as you like.

What groups do:
- **Characters** in a group get a **different shade of the group's colour** each, with the group's icon as their mark. Click the colour dot next to a name in the Cast list to give one character their own colour; *Use the group's shade* undoes it.
- **Mini icons:** every item of a group gets a small **dot** drawn *inside* the group's icon, and each member of a group gets its **own colour** for it (white, black, yellow, pink, cyan, green, orange, violet, red, blue, then round again), so people of the same group are easy to tell apart on the chart. All mini icons are circles (dot, small dot, large dot, ring, dot in a ring), plus *no mini icon* and *the first letter of the name*. **Click the icon beside a name in the Cast list** to choose another circle or a colour of your own (a swatch or any `#rrggbb`). *Automatic* goes back to the assigned one. Belongings have mini icons too. They are small: zoom the chart in (⌘+) to see them best; they are always clear in the Cast list and when a shared mark fans out.
- **Belongings** in a group take its colour and icon (they stay dashed lines). Belongings with no group are plain black and white with a diamond.
- **Locations** in a group show the group's icon and a colour stripe beside their name.
- A removed group's characters move to the first remaining character group; belongings and locations simply become ungrouped.
- Assign groups in the Characters…, Belongings… and Locations… lists, or by dragging in the Cast list.

Group names, icons and colours are saved in the story's file (`user-data/<story>/data.json`).

## 11. Shown, blacked out, hidden

The box beside each name in the Cast list shows what you actually **see** on the chart. Click it to change that:

1. **Shown** (✓): drawn in colour.
2. **Blacked out** (filled dark box; also reachable when someone was only added next to a filter or a hidden group: the box then goes not shown → shown → blacked out → hidden → not shown): still drawn, but in black (grey in dark mode), so you can keep someone on the chart without them standing out.
3. **Hidden** (empty box): not drawn at all.
4. **Not shown because of something else** (a dashed **＋** box): someone isn't drawn because a **filter** you switched on doesn't include them, their **group** is switched off, or the **chapter focus** (section 12) is on. The box follows those switches the moment you press them. Click the dashed box to **add just this person to the view**; click again to take them out (section 12, *Filters*). With chapter focus on it only explains why (turn the focus off to show them).

**Keyboard shortcuts.** Click a character's line (or their name in the Cast list) to select them, then:

- **⌘B** blacks them out, or brings their colour back.
- **⌘V** hides them, or shows them again (a blacked-out character comes back blacked out).

A small message at the bottom confirms what happened. A hidden character stays selected, so ⌘V brings them back. When you are typing in a text field, ⌘V is an ordinary paste. The same two actions are in the View menu.
Show/hide choices are remembered between sessions, separately for each story, but are not part of `data.json`.

## 12. Finding your way around the chart

- **Cast list** (left): the whole cast by group, with a search box. Numbers show how many positions each has.
- **Click a line** (or a name in the Cast list) to select it. With Edit off, everyone else fades a little while someone is selected; press **Esc** or click ✕ on the chip to deselect. Clicking a name in the Cast list, a chapter name or a location name also opens its details panel (section 13).
- **Hover** a line, a mark or a cell for a tooltip: who, where, when, and who else is there. Hover a **chapter's name** along the top to see its premise.
- The top bar has the **‹ story name** button (the back arrow and the name of the story in one: press it to go back to your stories), **Search** (section 15), the **Elements** menu (＋ Add a chapter, Chapters…, Locations…, Storylines…, Characters…, Belongings…, Groups…, Columns…: the same tools as the editing bar, available without turning Edit on), the **View** menu and **Reading order / Chronological order**. **View** is one dropdown for the main screens: **Timeline Chart**, **Scene Board** (section 14, ⌘J), **Connections** (the characters-and-belongings page, see “The Relationships page”), **Table View** (⌘T) and **Writing Desk** (writing mode, see section 13, ⌥⌘W). The button shows which one you are on.
- **Reading order ↔ Chronological order** (top bar; one setting for the whole story: the scenes board and the writing desk follow it too, see below): in *Reading order* every column is a **chapter**, in the order they are read. Click it to switch to *Chronological order*: every column becomes a **scene**, sorted by its chronological order number (named like “2.1 The stranger”: chapter 2, scene 1; **only scenes are shown**: a chapter with no scenes has no column here). **Drag a scene's name along the top** to change when it happens: its number becomes the **mean of the two scenes it lands between** (last + 1 at the end, first − 1 at the start), and ⌘Z undoes it. The switch is remembered. **Where people are:** by default every scene shows where its chapter has everyone. With Edit on you can place someone in a scene exactly as in the chapter view (pick them in the Cast list, click a location, or drag a mark): that position belongs to **that scene only** and is saved, while the chapter view and the other scenes keep what they had. The arc rows are hidden in this view.
- **Split scene wise** (checkbox in the chart's bottom toolbar, next to Fit and Edit): stay in *Reading order* but give every scene its own column. A chapter's scenes always sit together, in the chapter's place (they are not sorted by time), and a dashed line marks where each chapter ends. Each column's heading has **two lines: the chapter's name, and under it the scene's name** (numbered, like “1.2 Brann's table”). **Drag any scene's name** to move the **whole chapter** (all its scenes together; it can only land between chapters). Chapters with no scenes have no column while this is on. Remembered for the story; not shown in *Chronological order*, which already has a column per scene. Positions you set here belong to that scene only, as in *Chronological order*.
- **Filters** (the panel at the top, under the title: click *Filters* to open it, you get four **dropdowns side by side on one line** (*Show or hide*, *Custom filters*, *Storylines*, *Chart*); press one to see its plain names, with a ✓ beside the ones that are on, underneath (one at a time; press it again to close it; the one you leave open is remembered):
  - show or hide a whole group (character groups and belonging groups). The boxes in the Cast list update at once, so you can always see who is on the chart and who is not;
  - **custom filters**: **＋ New filter**, name it, tick the characters and belongings it contains. Click a filter to switch it on (click again to switch it off): while any filter is on, the chart shows **only the members of the filters that are on** (switch on several to show all of them together). **To see more people next to a filter, just add them:** with a filter on, everyone who isn't in it has a dashed **＋** box in the Cast list; one click adds that person to the view (italic, with a ✓) and one more click takes them out again. A *group* row in Filters does the same for the whole group (✓ when all of it is in), and **Clear the N you added** removes everyone you added in one go. Switching the last filter off, or *Show everyone*, forgets the added people. The ✎ beside a filter edits it. Filters are saved in your timeline file; which ones are switched on is remembered between sessions;
  - **chapter focus** (in the *Chart* column): choose a chapter (or *the open chapter*, which follows whichever chapter's details you have open) and the chart shows **only the characters and belongings listed in that chapter's Appearances**, while the location rows **stay where they are** (they no longer jump around as you focus or open chapters). To bring the chapter's locations to the top when you want, press **↕ Sort places** on the chart's toolbar (next to Fit and Edit): it moves the locations that go with the focused chapter, or the one open in the details panel, to the top in the order they had (the locations in its Appearances, where those characters and belongings are in that chapter, and anywhere someone is placed in it). It is an ordinary change: ⌘Z undoes it and Save keeps it, then the others in their usual order. It only changes the view: nothing is moved or deleted. While it is on, the Filters title says so and rows can't be dragged; set it back to *off* to return. A chapter with an empty Appearances list shows nobody, so fill that in first (or press 👥 Mark appearances);
  - **storylines** (a column appears once you have storylines): switch one or several on and the chart shows **only the chapters (or, in Chronological order, the scenes) that are on them**. Arc rows are hidden while this is on. *Show everyone* switches them off;
  - turn names on the chart on or off; *Show everyone* resets every show/hide, blacked-out and filter choice.
- **Table** (top bar or **⌘T**): by default the same information as plain text, one row per chapter; or choose **a column across everything** (section 13). Click the button again for the chart.
- **Light / dark:** View menu → **Appearance ▸** (Match System, Light, Dark): the Mac app's menu bar, or the **View** menu on the page itself (the only one in a browser, where the choice is also remembered for the stories screen).

![Filters open: a custom filter is on and one extra person has been added next to it](docs/screenshots/09-filters.png)

*A custom filter is on, and one more character has been added next to it: they have a ✓ and an italic name; everyone else outside the filter has a dashed ＋ box.*

![Chapter focus: only what appears in chapter 1 is shown, with its locations on top](docs/screenshots/10-chapter-focus.png)

*Chapter focus on chapter 1: only the people and things listed in its Appearances are drawn (this picture predates the change: the locations now stay in place unless you press ↕ Sort places).*

![The Table view: where everyone is, chapter by chapter](docs/screenshots/14-table.png)

*The Table view.*

![The same screen in light mode](docs/screenshots/15-light-theme.png)

*Light mode (the app follows your Mac's appearance, or View ▸ Appearance).*

## 13. The details panel: descriptions, plot, side notes, pictures

**Click something and a panel opens on the right** with everything you have written about it. Click:
- a **name in the Cast list** (character or belonging),
- a **chapter's name** at the top of the chart,
- a **location's name** on the left of the chart.

The panel has **tabs** ("columns"); only one is visible at a time, and the tabs wrap onto a second row rather than scrolling. Click a tab, or use the **← →** keys while a tab is focused, to move between them. The app remembers which tab you were on for each kind of thing. **✕** closes the panel. Everything you type is kept on the page straight away (no Edit mode needed) and is written to your story when you press **Save** (see *Saving happens only when you press Save* below).

**Default columns**
| For | Columns |
|---|---|
| Chapters | **Premise**, **Plot** (scenes), **Appearances**, **Callbacks**, **Side notes** |
| Characters | Premise, **Aliases**, Appearance, Belongings & abilities, Backstory, Notes, **Side notes**, **Pictures** |
| Belongings | Premise, **Aliases**, Appearance, Powers, **Owners**, Notes, **Side notes**, **Pictures** |
| Locations | Premise, **Aliases**, Appearance, History, Notes, **Side notes**, **Pictures** |

Under the name there is a one-line field: the chapter's name, a character's role, or a belonging's note.

### Writing in the panel

![The Formatting panel at the top of the window, with words selected in a scene being edited](docs/screenshots/02-formatting.png)

- **Formatting.** Whenever a details panel is open, a collapsible **Formatting** panel appears at the very top of the window (fold it away with its ▾). Its one toolbar acts on whichever text box you last clicked in: **Font ▾** (Typewriter, which is the **default**, Serif, Sans-serif, Handwriting, Display, Rounded), **Size ▾** (a **number**: type one from 6 to 99 and press Enter, or pick 9–48; **12** is the default and stores nothing), **B** bold, **I** italic, **U** underline, **S** strike-through, **A** text colour, **ab** highlight (both take a swatch, a `#rrggbb` code or the colour picker, plus a way back to standard), **Tx** to clear the formatting from the selected words, the **chain** / **broken chain** buttons to link or unlink words to a side note, the **speech bubble** for dialogue (scenes), the **two linked boxes** to tie words to a callback (scenes) and, in chapters, the **person with a check** to mark appearances. Select words, then press a button; with nothing selected the choice applies to what you type next. Shortcuts while writing: ⌘B, ⌘I, ⌘U, ⇧⌘X (⌘B only blacks out the selected character when you are *not* writing in a text box). Pasting keeps the words but drops the source's formatting. Formatting is stored as small markers inside the text (for example `⟦b⟧bold⟦/b⟧`), so unformatted text from before reads exactly as it did. Highlighted words get dark ink automatically so they stay readable in dark mode; very dark custom text colours will be hard to read in dark mode, so check them there.
- **Back and forward.** The details panel on the right (in the timeline chart and the other screens) has **◀** and **▶** buttons at the top: ◀ goes back through the tabs, characters, chapters and locations you have looked at in that panel, one step at a time, and ▶ goes forward again (a new click elsewhere clears the forward steps). The Writing Desk's right-hand tab has the same two buttons.
- **Double-click to edit, click away to finish.** Double-click a scene's text, a scene's heading, a text column you are reading, or a comment to start editing it (a comment: Enter saves, Esc cancels). **Click anywhere outside the box you are editing and the editing closes by itself**: you never need *Done* or *Read* (the Formatting bar, its menus and the buttons above the text don't count as outside). A text column that already has text opens as reading; an empty one opens as a text box so you can start writing. Double-clicking a linked word still just follows the link.
- **Cards.** The panel sits on a darker background and everything you write or list in it (side notes, scenes, text boxes, the Aliases, Belongings, Owners and Appearances rows, pictures) is a lighter card with its own border; side notes have a blue edge and scenes a green one. Long words and strings wrap instead of running off the edge, everywhere in the panel.
- **Resizing.** Drag the thin bar on the panel's left edge to make it wider or narrower (double-click it: back to normal), like the Cast column. The sizes are remembered.
- **Pop-ups.** Questions and short messages appear at the bottom of the window in the current light/dark theme with a bright blue outline, so they are hard to miss.
- **Premise.** The first column of every chapter, character, belonging and location (it used to be called *Summary*; what you had written moved across).
- **Renaming by double-click.** Double-click the name at the top of a character, belonging or location's panel to rename it in place (Enter to keep, Esc to cancel; everything that points at it follows the new name). Double-click a column name (a tab such as *Premise*) to rename that column everywhere it is used.
- **Keeping the earlier name.** When you rename a character, belonging or location, a bright blue bar asks *Keep “old name” as an alias?* Press **Add as alias** and the old name is added to its **Aliases** with **no chapters**: just another name for it (not shown on the chart, but *Mark appearances* recognises it in your text). Press **Set chapters…** on that alias later if you want it on the chart for a stretch of chapters. **No thanks**, or ignoring it, does nothing.

### Plot: scenes and dialogue

The **Plot** tab of a chapter is a list of **scenes**. Press **＋ Add a scene**, give it a heading and write it. In *Edit scenes* mode each scene has its heading box, ▲ ▼ and ✕; press **Done** (or just click away) to read: every scene shows as a heading with a **▾ / ▸** to fold it away or open it (**Close all / Open all** for many). Scenes and side notes **start folded** each time you open the entry; jumping to one, a search result or writing in it opens it. A plot written before scenes existed becomes *Scene 1*.

- **Status.** Every scene has a **status** (*Idea, Outlined, Draft, Written, Revised, Final*, or none). You set it while editing a scene (press **Edit scenes**; the dropdown is in the row under the heading). Reading the plot there is no status label: **the colour of the scene's left edge is the status** (grey = none, blue = outlined, amber = draft, orange = written, purple = revised, **green = final**, and only final). The scenes board uses the same edge colour and shows a coloured progress bar over each chapter's column.
- **Storylines.** A **storyline** is a thread that runs through the story (“The main plot”, “A rivalry”…). While editing a scene press **＋ Storyline** to put it on one or several (tick them in the little menu, or type a new name and press Enter to make one on the spot). When you are just reading, a scene's storylines are its **subheading**, right under its title (a coloured dot and the name), and the same subheading is on the scenes board cards, which can also show just one storyline. Storylines are a list of their own, like locations or belongings: **Storylines…** in the **Elements** menu lets you rename, recolour, reorder, remove and add them. Removing one only takes it off the scenes. Each storyline can have a **description** (a column in that dialog): hover the storyline's name anywhere (under a scene's title, in the Scene settings, in the picker) to read it.
- **Chronological order.** Chapters give the **reading order**; each scene also has a **chronological order**, a plain number (decimals allowed) that says *when it happens*. Set it in the *Chronological order* box while editing a scene.
- **Snapshots.** While editing a scene, **Snapshots ▾** saves a **named copy of the scene** (heading and text), for example “before the rewrite”. Each snapshot has **Compare** (the scene now and the snapshot side by side, line by line, in the same three-pane window as a merge: take any line back from the snapshot, keep both, or edit; **Compare it with:** picks another snapshot instead of the scene now), **Restore** (puts the scene back; the scene as it was just before is saved as a snapshot first, so nothing is lost) and **✕**. A scene keeps up to 30. Snapshots live in the scene, so they are saved with your data and survive quitting, unlike undo.
- **Writing mode.** Press **✎ Write** on a scene you are editing, or choose **View ▸ Writing Desk** in the top bar (or the Mac menu **View ▸ Writing Desk**, **⌥⌘W**). With nothing open it starts on the first scene of the story; with a chapter open it starts on the scene you last worked in there (else its first scene). Every panel goes away except the scene itself (its heading and text, large and centred), the Formatting bar, and two panels of its own:
  - **The top bar** shows the chapter name and the scene name, and on the right a **Jump to…** menu (every chapter as a section, all closed at first: press a chapter to open it and see its scenes, then choose one to go there), **◀ ▶** (previous / next scene), a **Show entire script** checkbox (see below), a dropdown choosing **Reading order** or **Chronological order** (the same setting as the chart's top bar and the scenes board's button: change it in one place and it changes in all three; the arrows and *Show entire script* follow it), a text-size control (**− 100% +**, also **⌘+ / ⌘−**, or **pinch** on the trackpad; click the percentage to go back to 100%; it is remembered), and **Done writing** (or press **Esc**).
  - **Show entire script.** Tick it to see every scene of the story on one continuous page instead of one scene at a time. A small heading marks each chapter (in *Chronological order* it marks each change of chapter). ![Show entire script: every scene on one page, with chapters and scenes that fold like dropdowns](docs/screenshots/21-entire-script.png)

  ![Show entire script: every scene on one page, chapters and scenes folding like dropdowns, with each scene's location and storylines under its heading](docs/screenshots/21-entire-script.png)


  The page opens in **reading mode**: every scene is plain text. To write in one, **double-click its text** or press its **✎ Edit** button (it appears when you point at the scene); that one scene becomes a writing box, and pressing anywhere outside it, or **Done**, takes it back to reading. **Chapters and scenes fold like dropdowns:** click a chapter heading, or a scene's heading or ▾, to close or open it; **Close all** folds everything into an outline (chapters, then scenes under each opened chapter) and **Open all** opens everything. It **starts with everything folded**, as an outline. Jumping to a scene, or pressing its Edit, opens whatever was closed around it. Each scene shows its **location** and **storylines** under its heading (change them in Scene settings). The scene you are in is the one named in the top bar and shown in Scene settings and the right-hand tab; **Jump to…** and **◀ ▶** scroll to a scene and put the cursor in it, and the word count adds the total for the whole script. Your choice is remembered; untick it to go back to one scene at a time.
  - **Scene settings** (left, like the Cast list, foldable): a live **word count** (this scene, and the whole script when *Show entire script* is on), the arc and sub-arc, and the scene's **status, location, storylines, chronological order, snapshots** and callback links, one labelled field under another.
  - **A tab on the right** opens whenever you click linked words, whether or not the scene is being edited: words linked to a **side note** open that note (edit it there, with its comments), words tied to a **callback** open the Callbacks tab at that link, and a character, belonging or location name opens an **Info** card with a way to open its full details. The tabs **Side notes / Callbacks / Appearances** stay available there, **◀ Back** takes you back through what you looked at on that tab, and ✕ closes it. **Nothing ever opens over the writing area**: clicking a character in Appearances, a chapter in a link, or a “linked from” entry stays in the side tab (or, for words in another scene, tells you to use ◀ ▶).
- **Location.** While editing a scene you can give it a **location** (where it happens). Reading, it shows in the subheading with 📍, before the storylines. New scenes get a time by themselves: the **mean of the scene before and the scene after** in reading order; after the last scene, the last time **+ 1**; before the first, the first time **− 1**. Scenes that were written before this existed got times 1, 2, 3… in reading order, so nothing moves until you say so.

![The Storylines list: name, colour and how many scenes are on each](docs/screenshots/17-storylines.png)

- **Reorder by dragging.** With two or more scenes, drag one by its **⋮⋮** handle (left of the fold button); a blue line shows where it will land. (Or use the scenes board, section 14, to move scenes between chapters.)
- **Dialogue.** Click where you want the line and press the **speech-bubble** button in the Formatting bar. Choose who is speaking (the characters in that chapter's Appearances come first; type a name to use someone else) and the cursor lands after **Name ::**, ready for the words. **Select some words first and then press the speech-bubble button** and those words jump into a new dialogue line as what that person says (the sentence is split around them). **Double-click a speaker's name** (editing, or just reading) to pick a different speaker. The name and the speech are ordinary text in the normal font that you can bold, colour or resize like any other; the speech is shown inside “quotation marks” (added for you, not typed) and stays beside the name with a hanging indent: when it wraps, every line lines up under the first word of what they said, not under the name. All the names in a scene share one column width. **Enter** finishes the line and starts an ordinary line under it; press the speech-bubble button again for the next speaker, or press it inside a dialogue line and choose *Turn this line back into plain text*. Dialogue is saved as plain text with a marker (`⟦dn⟧Ana⟦/dn⟧…`), appears as “Ana :: …” in the Table view, and *Mark appearances* counts the speaker as appearing.

### Side notes

![A chapter's Side notes tab: named notes, a Linked from dropdown and a comment](docs/screenshots/03-side-notes.png)

- **Link words to a note.** In any text column or scene, select some words and press the **chain** button, then choose **＋ New side note** or an existing note. The words become a link (dotted underline). **Hover** a link to see what the note says; click it to jump to the note, which flashes. A **link list** under the text names each linked phrase and its note.
- **Each note** has a **name** field at its top (used by the hover card, the link list and pickers instead of “Side note 3”), a **▾ / ▸** to fold it (a folded note shows its name and first words; **Close all / Open all** at the top), a **🔗 Linked from (n) ▾** dropdown listing where it is linked from (click one to go there), and a **💬 Comments ▾** dropdown of dated comments about the note (box to add one, ✕ to remove; double-click a comment to edit it). A note you have just made, or jumped to from a link, always opens.
- **＋ Add a side note** makes a note that is not linked yet. Removing a note turns its links back into plain text. Every kind has a **Side notes** column by default (add one with *Columns…* if you removed it).

### Who appears: Appearances

![A chapter's Appearances tab: characters, belongings and locations, with the ones added from the text marked](docs/screenshots/04-appearances.png)

- Every chapter has an **Appearances** column listing the characters, belongings and locations that appear in it, grouped and linked (click a name to open it). **＋ Add…** opens a searchable list where you tick what appears; **✕** removes one.
- **Mark appearances (one press).** The **person-with-a-check** button in the Formatting bar (also **👥 Mark from the text** in the Appearances column) adds every character (including the other names you gave them in *Aliases*), belonging and location written in that chapter's plot and text, labelled *from the text*. It is a one-off: it doesn't watch what you type afterwards, and it never removes anything, so press it again when you want to catch up. Names are matched as whole words and **capital letters don't matter** (“ana”, “Ana” and “ANA” all count; “Ana's” counts, “Anabel” is not “Ana”). If the text used an alias the row says so (*Ana as “Little A”*). When you read the chapter's text, the names of what is listed in Appearances are drawn marked, and clicking one opens it.
- Under every character, belonging and location, **Appears in 3 chapters ▾** is a dropdown listing the chapters it appears in; on its own Appearances column you can also choose chapters from that side.
- **Age.** Next to every character in a chapter's Appearances there is an **Age** dropdown: *Baby, Pre-teen, Late teen, Adult, Old, Elder* (or “?”). It is the life stage that character is at in that chapter. Press **by scene ▾** to set it scene by scene (a flashback, a time jump): a scene you leave on “same as the chapter” follows the chapter. The age shows in the chart's hover text (in Chronological order it is the scene's own).
- **Chapter focus** in Filters (section 12) uses these lists to show only what appears in one chapter.

### Callbacks: setups and payoffs

![A chapter's Callbacks tab: a setup linked to the chapter where it pays off](docs/screenshots/16-callbacks.png)

The **Callbacks** tab of a chapter links a **setup** (a hint, a promise, a planted object) to its **payoff** in another chapter, optionally down to the scenes involved.
- **One link, two chapters.** A link is a single record that shows on **both** chapters: under *This chapter sets up* on the chapter that plants it, and under *This chapter pays off* on the chapter that pays it off. Add it from either side (**＋ This sets up a payoff** / **＋ This pays off a setup**), and change its note, its chapters or its scenes, or **Remove** it, from either side: the other side follows at once.
- Each link has the other chapter, a **scene there** and a **scene here** (both optional: “(the whole chapter)” if you leave them), and a note about what is planted. Click a link's heading to jump to the same link in the other chapter. A red **⚠ payoff before setup** appears if, in the chapter order, the payoff has ended up before its setup (for example after you reorder chapters).
- **The other chapter can stay unspecified.** When you add a link, the chapter at the other end starts as **(not specified)**: you can plant a setup now and choose where it pays off later (change it from the link's own row). A link with an unspecified end shows only on the chapter that has the other end.
- **Tie it to the words.** In a scene you are editing, select the words that plant (or pay off) the hint and press the **two-linked-boxes** button in the Formatting bar (the same way the **chain** button links words to a side note). Choose a link the scene already has, or make a new one on the spot: *These words set up… / pay off…*, the other chapter, optionally its scene, a note. The words get a double underline; hover them to see what they set up or pay off, click them to jump to the other end (its tied words light up). The Callbacks tab shows the tied words (“here: …”, “there: …”). **⛓** removes the tie from selected words; removing the link itself puts the words back to plain text.
- A scene that is part of a link shows a small **▶ sets up ch 7** / **◀ pays off ch 2** button in its row on the Plot tab; click it to open the link. Moving a scene to another chapter on the scenes board takes its links with it; removing a chapter removes its links.
- Callbacks are searchable, appears in the Table view and in the story-bible export.

### Aliases, belongings and owners

![A character's Aliases tab](docs/screenshots/05-aliases.png)

- **Aliases.** A table of other names for a character, belonging or location: the name, and the first and last chapter it applies to (or “to the end of the story”). **＋ Add an alias ▾** opens the form. For characters and belongings the name shown on the chart changes along the stretch of chapters (outside every stretch the main name is shown; if stretches overlap, the one that starts later wins); a location's aliases are notes (its row keeps the main name). An alias with no chapters is just another name for it.

![A character's Belongings & abilities tab: a table of belongings by chapter, with their notes underneath](docs/screenshots/06-belongings.png)

- **Belongings carried (characters).** The **Belongings & abilities** column is a table like Aliases: choose a belonging from the ones you have added, then the first and last chapter it was carried. A character can carry several belongings at once, with overlapping chapters. Your free text stays underneath (“Abilities and notes”).

![A belonging's Owners tab](docs/screenshots/07-owners.png)

- **Owners (belongings).** The same list seen from the belonging: owner, first and last chapter. It is the **same list** as each character's Belongings column: add, change or remove an owner in either place and the other updates; choosing a different owner hands the entry over to that character. This is a record for your story notes; it doesn't move anything on the chart (that is still *who holds it* when you place it).

### Columns, tables and pictures

- **Columns are consistent everywhere.** A column is the same column in every kind it is used in: it has **one name everywhere** (renaming "Appearance" renames it for characters, belongings, locations and chapters alike).
- **Add a column:** press **＋** at the end of the tabs, or **Columns…** at the top of the panel → **＋ Add a column…**. The menu lists just the **names of the columns that already exist for other things** (hover one to see its kind and where it is used), so you can reuse one with a single click. At the bottom, **＋ Create a new column ▾** opens a small form: a name, whether it holds text, scenes, side notes or pictures, and tick-boxes to **also add it to** characters, belongings, locations or chapters in the same step.
- **Columns… dialog:** rename, reorder (▲ ▼), remove from this kind only, see which other kinds use each column, or go back to the defaults. The same dialog for **every kind at once** is **Elements ▸ Columns…**: four dropdown sections (Chapters, Characters, Belongings, Locations), like Groups.
- **A table of one column across everything.** Press **▦ Table of every "<column>"** at the bottom of any tab, or open **Table** in the top bar and choose a column in **Show:**. You get one table listing every character, belonging, location or chapter that has that column filled in, with its text (formatting included). Tick or untick **characters / belongings / locations / chapters** to narrow it, or **also list items where it is empty** to see what is still missing. **Click a row** to jump to it.
- **Pictures:** open the **Pictures** tab, press **＋ Add a picture…** (or drop picture files on the panel), add a caption, click a picture to enlarge it, ✕ to remove it. Pictures are resized to at most 1400 px and kept **in your own folder, `user-data/images/`**, never sent anywhere. Removing a picture from an item leaves its file in that folder. Pictures are *not* part of "Export a Copy…" or the 60 backups, which each hold the whole story as one JSON file (the text, not the pictures): back up the whole `user-data/` folder to keep everything.

All of it (text, notes, comments, picture list, column setup) is saved in the story's own files: for each chapter, character, belonging or location, its description in `entries/`, its text in `bodies/` and its scenes' snapshots in `snaps/`. A viewable application copy (File ▸ Export ▸ Export a Viewable Application Copy…) shows the text but not the pictures.

## 14. The scenes board

Choose **View ▸ Scene Board** in the top bar (or press **⌘J**) to swap the chart for a board of **every scene in the story**: one column per chapter (its title also shows the chapter's arc and sub-arc and its word count), and in each column one slim card per scene showing only its **title**, its **storylines** as a subheading, and its **status** as the colour of its left edge. A thin **progress bar** across the top of each column shows the mix of statuses of that chapter's scenes (hover a colour to see which). At the top right, two dropdowns show only **one status** or **one storyline**; a column then says “1 of 3 scenes”, and dragging still lands cards in the right place.

![The scenes board: one column per chapter, one card per scene, one card opened to read](docs/screenshots/11-scenes-board.png)

- **Reading order or Chronological order** (a button in the board's top bar; it is the same setting as the chart's top bar and the writing desk's order box, so changing it in one place changes it in all three). In *Reading order* the board is the chapter columns described here. In *Chronological order* it becomes **one flow of cards in the order things happen**: each card shows its chapter and its time, and you **drag a card to another place in the flow** to change when it happens (its time becomes the mean of its new neighbours' times, exactly as on the chart).
- **Click a card** to open it in place: you see only the **first few lines** of the scene, ending with … when there is more, plus how many lines of dialogue and words the whole scene has. **Open in the panel ↗** shows all of it. Click it again to close it. **Open in the panel ↗** inside an open card shows the scene in the details panel on the right (which stays beside the board).
- **Drag a card** up or down to reorder it, or **onto another chapter's column** to move it there (a blue line shows where it will land; drag to the left or right edge to scroll sideways). If the moved scene's words were linked to side notes, those notes are copied into the new chapter along with it so the links keep working (the original note stays where it was). **⌘Z** undoes a move.
- **Drag a column's heading** left or right to move the whole chapter to a new place in the order (a blue line shows where). The chart's columns follow at once, and the other way round.
- **＋ Scene** under a column adds a scene to that chapter; clicking a column's title opens the chapter.
- **Zoom:** **− / + / Fit** at the top right of the board, **⌘+ / ⌘− / ⌘0**, or **pinch on the trackpad** (it zooms around your fingers). Fit shows every chapter across the window. The zoom is remembered, and dragging works at any zoom.
- The Cast list is tucked away while the board shows, to give the cards room. The button turns into **Chart** while the board is showing; press it to go back.

### The Relationships page

![The Relationships page: characters as cards, a labelled link between two of them](docs/screenshots/18-relationships.png)

Choose **View ▸ Connections** in the top bar for a page of the characters and how they are related. **＋ Add a character…** (or **＋ Add a group…**) puts cards on the page, and **＋ Add a belonging…** puts belongings on it too (dashed cards; the **Belongings:** dropdown at the top shows them, greys them out so the characters stand out, or hides them): drag from a character to a belonging (or the other way round) and choose *Owns, Wields, Carries, Guards, Seeks, Forged, Lost* or your own words, so each character can have one or several belongings. **Pinch** (or ⌘ +/−, or the − + Fit buttons at the top) zooms the page. **Drag a card** to move it (positions are saved). **Drag from the small circle on a card's right edge onto another card** to link them, then choose what the link says (*Parent of, Child of, Sibling, Spouse, Friend, Ally, Enemy, Rival, Mentor of, Student of, Serves, Reincarnation of*, or your own words). Click a link's words to change them, remove the arrow (for two-way ones like *Sibling*), swap the direction or remove it; click a card to open the character or take it off the page. **Tidy up** arranges the cards with linked characters close together. Renaming or removing a character updates the page.

## 15. Search everything

Press **⌘F** (or **Search** in the top bar, or Edit ▸ Find in Story…).

![The search box with results for "compass"](docs/screenshots/12-search.png)

- One box that looks through every **name, alias and role**, every **premise and text column**, every **scene** (including the dialogue), every **side note** and every **comment**, every **callback** link, and the status and storyline names of scenes, in chapters, characters, belongings and locations.
- It also finds **relationship labels** (“Ana Sibling Ben” finds both characters), the **location of a scene** (“location: The Harbour”), and **ages** (“Pre-teen”), on the chapter, the character or the scene they belong to.
- Every word you type has to appear in the same piece of text; capitals don't matter; names rank first.
- Each hit shows what it is, where it is, and the words around it with your search marked.
- **↑ ↓** to choose, **Enter** (or a click) to go there: the right panel and column open and the scene or side note flashes (a comment hit opens that note's comments). **Esc** closes it.

## 16. Export a story bible or a script

**⌥⌘E**, or File ▸ **Export Story Bible or Script…**. It makes one file on your computer; nothing is sent anywhere.

![The export dialog](docs/screenshots/13-export.png)

- **Story bible**: an arcs outline, chapter premises, plot scenes with dialogue (and each scene's status and storylines), who appears in each chapter, callback links, side notes with their comments, then pages for every character, belonging and location (each part can be switched off).
  - It also includes, for each scene, its **location** and **chronological order**; for each chapter, who appears with their **age** (and the age in a scene where it differs); on each character's page their **age by chapter**, their **relationships** and the **belongings** linked to them on the Relationships page; on each belonging's page who it is linked to; and a **Relationships** section listing every link (turn it off with the *Relationships* tick in the export window).
- **Script only**: just the scenes, with each line of dialogue set out as NAME, then “what they say”.
- Pick a **range of chapters**, and a format: **Markdown** (.md) or a **web page** (.html: open it in a browser and print it to make a PDF).
- Bold, italics and strike-through come across; links to side notes become “[note 2]”.

## 17. Making room for the chart

- **The Cast list is made of dropdowns, one per group** (and one for belongings): click a group's heading, or its ▾, to fold its names away or open them again. Folded groups stay folded next time (per story); searching in the Cast box opens whatever matches; you can still drop a name onto a folded group's heading to move it there. The **Close all / Open all** button under the search box folds every group at once (it says *Open all* when everything is already folded).
- Every panel can be folded: click the heading of **Filters** or **Cast**. **Legend and help** is a button at the bottom of the window that opens its own window. Its first tab also explains working together and with AI (who else is here, merging, History and compare, reviewing, Import Agent Suggestions…). Its second tab, **For AI agents**, is a guide an AI assistant can follow to import a story written elsewhere (a PDF, Word or Pages document, plain text, a screenplay) keeping every word, line of dialogue and formatting choice exactly as written, and explains how a story is stored; **Copy the guide** or **Save as SKILL.md…** hands it over. The same guide is written next to the app as `AI-IMPORT-SKILL.md`. The guide also lets an assistant **build the plan from a story you wrote** (characters, locations, belongings, who is where in each chapter, relationships, storylines, arcs, callbacks). Either way the assistant **never changes your story**: it asks you about anything unclear or contradictory instead of settling it, and leaves its work in **`agent-suggestions/<story folder>/<set>/`** beside your stories: one folder per story, so a story only ever sees its own suggestions (for an import, make the empty story first). **File ▸ Import ▸ Import Agent Suggestions…** then lists every change it suggests, like a diff, grouped by area with a tick box each (removals and changes to words you already wrote are not ticked; texts can be taken line by line with **Choose lines…**), shows the agent's questions, and applies only what you kept, as an unsaved change. The stories screen has an **Import a story…** link at the bottom (beside the folder link) that explains the steps and hands over the same guide, and the website has a page for it at `/import`, linked from the front page (*Easily import your existing stories*).
- **Focus chart** (**View ▸ Focus Chart**, which shows a tick while it is on, **⌘\\**, or the ⤢ button on the chart) hides everything except the chart. Press it again to bring the panels back.
- **Resize the Cast column and the details panel:** drag the thin bar between the Cast list and the chart, or the one on the left edge of the details panel (double-click a bar: back to normal). The widths are remembered.
- **Resize the location names and the chapter row:** drag the line to the right of the location names (left/right), or the line under the chapter names (up/down); double-click a line to go back to automatic size. Names too long for the space are shortened with “…”.
- **Zoom the chart:** **pinch on the trackpad** over the chart (a small pinch zooms a lot; the chart is redrawn at every step and the spot under your fingers stays put), the − + buttons on the chart, **⌘−** and **⌘+**. **Fit** (or **⌘0**) shows the whole chart in the window.
- **Text size:** **⌥⌘+** and **⌥⌘−**, back to normal with **⌥⌘0** (View menu).

## 18. Saving, backups and copies

- **Saving happens only when you press Save**, unless you choose **File ▸ Autosave ▸ Every 2, 5 or 10 Minutes** (Off at first; one choice for every story, ticked in the menu; in a browser it is in the page's File menu and remembered there). With it on, a change is saved that many minutes after the first change not saved yet, as if Save were pressed (never while a window such as a merge is open; on the website not before your first Save, which asks for your name), and the bar says *Saved 16:07 (autosave)*. If an autosave fails, a small warning at the top right says why and offers **Save now**; it goes away once a save works. Otherwise nothing is written on its own. A change you make shows *Unsaved changes* in the top bar and lights up the blue **Save** button beside it; press it (or **⌘S**, or **File ▸ Save**) and the story is written (only the files that changed, in the story's folder inside `user-data/`), and the bar says *Saved 16:07:12* with the button greyed out again. If it says **NOT SAVED**, the message tells you why. Leaving a story with unsaved changes asks first, **Save**, **Don't Save** or **Cancel**: in the Mac app for **‹ Stories**, Reload (⌘R), restoring a version, closing the window (⌘W or its close button) and quitting (⌘Q); in a browser for the page's own **‹ Stories**, while closing the tab, reloading or going back shows the browser's own "Leave site?" warning (a browser does not let a page show its own question there). **Save** saves first and then leaves; Cancel stays. A save goes **file by file**: one small request to check the files, one per changed or removed file, one to finish (the bar shows *Saving… 3 of 12*), so no single request (to Google Drive, the local server, or anything over a network) carries the whole story. Pictures you add are copied into the story's folder at once, but they are only part of the story once you save it.
- **A story kept in small files, so several people can share it.** Each file is about one thing (see the folder table above), and each says who saved it last and when (`"_by"`, `"_at"`). That is what makes it safe for several people to work on one story in a shared folder (Dropbox, iCloud Drive, Google Drive):
  - **Only what changed is written.** Two people working on different chapters, characters or parts of the chart touch different files.
  - **New things get random ids** (`p-k3f9q2`-style), so two people adding scenes or places at once never hand out the same id.
  - **Nothing is overwritten unseen.** Every file is checked before it is written (its time stamp, and its fingerprint: the first 16 hex digits of the SHA-256 of its exact bytes). If someone else saved it since you opened the story, your change and theirs are **merged line by line** (their new scene and your edited one both survive; texts are kept as lines with ids, so an edited or moved line is still the same line), and the save goes through. Only a line you **both** changed is a question: **Merge changes** shows **Yours | Result | Theirs** side by side, and you take each line from either side (» / «), add both (+), or edit the result.
  - **Undo takes back only your own changes.** When someone else's change is merged in, the undo history is updated too, so ⌘Z never removes their work.
  - **Saves take turns.** A save starts by making the story's lock file `.saving` (who is saving, until when). The Mac app and the local server make it in one step of the file system, so only one save can; the browser uses its own lock between tabs and checks the file after writing it (on Google Drive, if two are made at the same instant, the earliest wins). Anyone else's Save waits and says *Waiting: Priya is saving…*, then goes through. A lock left by a save that stopped halfway lapses after 20 seconds.
  - **Nothing is lost when two saves land at the same moment** (possible where a folder is synced between computers, or on Google Drive). Every saved version of every file is kept in `versions/` (newest 30 per file), named `<time>-<fingerprint>-<the version it was built on>.json`, and each file says which version it was built on (`"_parent"`, and `"_merged"` for lost saves it brought back). A moment after each save, and again a few seconds later, the page looks at what it wrote: if a save that never saw it replaced it, both are merged and saved again. On opening (folders on the Mac and in the browser) and on every write, the story's saves that no later save was built on are found, as are a syncing service's conflicted copies (iCloud's `x 2.json`, Dropbox's `x (… conflicted copy …).json`, Google Drive's `x (1).json`, which are never read as part of the story); each is merged back in as an unsaved change (the three-way view if the same lines differ), and a copy is taken away once its change is saved.
  - **Who changed what.** The details panel shows who last saved the chapter, character, belonging or location you have open, and when. **History…** next to it lists the saved versions of its files (newest 30 per file, in `versions/`), each with who saved it; the one in use is marked, and **Bring back** restores an earlier one as an unsaved change. **Compare** shows an earlier text next to the text now (or next to another saved version), line by line: take the lines you want from it and press **Use the result**.
  - **Who else has the story open.** Each window leaves a small file in the story's `.presence/` folder (refreshed about every 45 seconds). The top bar shows a face for each other person who has the story open (hover or click: *Priya has this story open, last saved 2 minutes ago; changing Chapter 3 …*), the chart marks the chapters someone else is changing, and the details panel warns when someone else is changing the entry you have open, so clashes can be seen coming.
  - Your name: the Mac app uses your Mac's name; the browser version asks once and remembers it. A story opens with its descriptions only; each text is read when it is needed. Search, the exports, Compile and the table read the texts they need into a temporary copy, so the story you are editing keeps only what you opened. Texts you have not used lately (and have saved) are let go again once more than 12 are in memory, or after 10 minutes unused (not on screen); they are read back when you open them.
- The last 60 versions (at most one a minute) are kept in the story's `backups/` folder: the newest 60 folder copies (made when a save begins) and, separately, the newest 60 whole-story files, so one kind never pushes out the other. To go back, choose **File ▸ Restore a Previous Version…** in the Mac menu bar (there is no button for it on the screen, so it cannot be pressed by accident): pick a dated version from the list (each shows its chapters, characters and word count). The version you have now is kept as a `…-before-restore.json` backup first, so you can undo a restore the same way. Each backup is the whole story in one file. Restoring one turns the story back into a single `data.json` and clears `bodies/` and `snaps/`; your next Save writes the pieces again. (You can also use **Import a Copy…**.) A story made by an older version, kept in one `data.json` with everything inside, is opened as it is; its first Save writes it into pieces and keeps the old file once as a `…-before-split.json` backup. The same happens to a story in the short-lived earlier pieces layout (one file per entry in `details/`).
- **Compile to Manuscript** (File menu only, nowhere on the screen): **Compile to Manuscript (Reading Order)…** or **(Chronological Order)…** saves the story itself as one Markdown file: a heading per chapter, the scenes' text one after another with a scene break (`* * *`) between them, dialogue as **Name:** “line”, no scene titles, side notes or marks. In chronological order the chapter heading repeats whenever the story moves to another chapter.
- All of these are in the **File menu**, not on the screen: **Export a Copy…** (**⇧⌘E**) saves the whole timeline as a file anywhere you like; **Import a Copy…** (**⇧⌘I**) replaces everything with such a file (it asks first, and **⌘Z** brings your current version back; files that are not a timeline are refused); **Show data.json in Finder** (**⇧⌘O**); **Reload from Disk** (**⌘R**) rereads `data.json` if you changed it outside the app; **Choose Data Folder…** points the app at a different folder that holds a `data.json`.
- **Views have addresses in a browser.** In the website and the local server, each view is its own address (`?view=chart`, `?view=scenes`, `?view=connections`, `?view=table`, `?view=writing`), so the browser's Back and Forward buttons move between views and a reload keeps you where you were. The Mac app has no address bar and is unchanged.
- **A viewable copy, only when you ask for it.** In the Mac app, **File ▸ Export ▸ Export a Viewable Application Copy…** saves one `.html` file: the whole page with the story inside. It opens by double-clicking, with no app or server, and it cannot edit; so a story can still be looked at if the app is ever lost. In the browser versions the same command is in the page's own **File** menu. Nothing is written to the story folder automatically any more, and older versions' `story.html` is removed the next time the story is saved.
- Files from older versions of the app are upgraded automatically the first time they are saved.
- Command-line helper (rarely needed), run from this folder: `python3 scriptorium.py --serve` runs the browser version (`--port N`, `--no-open`); `python3 scriptorium.py --list` lists the stories, `--viewable DIR` writes a viewable application copy of every story into `DIR` (or of one story with `--story NAME`);
  `--story NAME --adopt FILE` makes an exported file that story's current data (the old data is kept in its `backups/`).

## 19. Undo and redo

**Edit → Undo** (**⌘Z**) and **Redo** (**⇧⌘Z**) cover placing, moving, dragging, adding, renaming, removing, reordering, groups, colours and imports. Typing inside a text field undoes that text first.

- **It never changes something you can't see.** Undo and redo only act at once when the change they would make is on screen (for example a position while the chart is showing, a scene while its chapter's Plot tab is open, a card while the Relationships page is open). If it is somewhere else (say you added a scene, closed the chapter and pressed undo), the first press **takes you to it** (opens that chapter's Plot tab, or the page) and says what it would do; **press again to do it**.
- **Every undo and redo says what it did**, in a small box at the bottom left for a few seconds: “↶ Undid: Added scene “Scene 4” to chapter “The orphanage””, “↷ Redid: …”. The Relationships page has **↶ Undo** and **↷ Redo** buttons as well as the shortcuts, and refreshes when you use them.

## 20. All shortcuts

| Keys | Does |
|---|---|
| **⌘E** | Edit on / off |
| **⌘B** | Selected character: black out / restore colour |
| **⌘V** | Selected character: hide / show (normal paste while typing in a field) |
| **⌘T** | Timeline Chart / Table View |
| **F2** | Rename the selected name in the Cast list (or double-click it) |
| **⌘F** | Search everything |
| **⌘J** | Scenes board / back to the chart |
| **⌥⌘E** | Export a story bible or script |
| **⌘\\** | Focus chart: hide or show all panels |
| **Pinch** (trackpad, over the chart) | Zoom the chart in / out |
| **⌘+ / ⌘− / ⌘0** | Zoom the chart (or the scenes board, while it shows) in / out / fit to window |
| **⌥⌘+ / ⌥⌘− / ⌥⌘0** | Bigger / smaller / normal text |
| **⌘Z / ⇧⌘Z** | Undo / redo |
| **Esc** | Deselect the picked person; put pulled-apart marks back together |
| **⌥-click** | (Edit on) remove the position under a solid mark |
| **⇧⌘E / ⇧⌘I** | Export / import a copy |
| **⇧⌘O** | All stories (back to the list) |
| **⌥⌘O** | Show the story in Finder |
| **⌘R** | Reload from disk |
| **⌃⌘F** | Full screen |
| **← / →** (on a tab) | Previous / next tab in the details panel |
| View → Appearance | Match System / Light / Dark |
| **⌘S** | Save the story (the same as the Save button) |
| **⌘W / ⌘Q** | Close window / quit (with unsaved changes you are asked first) |

## 21. If something looks wrong

- **Nothing happens when I click the chart:** turn Edit on (✎ Edit on the chart) and pick a person first (Cast list or their line). The chip at the top shows who is picked.
- **I clicked a mark and nothing moved:** by design. Drag the mark to move it; ⌥-click removes it.
- **"NOT SAVED" in the top bar:** read the message. Usually the Desktop-folder permission was refused: allow it in System Settings → Privacy & Security → Files and Folders.
- **I cannot tell two people apart:** click a name to select them, rest the pointer on a shared mark to fan the names out, or give one a custom colour (section 10).
- **Someone vanished:** look at their box in the Cast list. Empty means hidden: click it. A dashed ＋ means a filter, their group or the chapter focus is keeping them off the chart: click it to add them, or press *Show everyone* in Filters.
- **The old chart from before the redesign:** it is kept for reference in `user-data/backups/` as `data-before-reset-*.json`. It uses an older format that the app cannot import.

## 22. For the curious: rebuilding the app

The app is one Swift file (`app-src/main.swift`) wrapped around two web pages (the story page, kept in parts in `app-src/page/` that the build joins into one, and `app-src/home.html` for the stories screen); `app-src/scriptorium.src.py` is the command-line helper (built into `scriptorium.py`). After editing either,
run `python3 app-src/build.py` from this folder (needs the Xcode command-line tools). It rebuilds and re-signs the app and leaves
`user-data/` alone.

**Checks.** `python3 tests/run-tests.py` opens the built app on a copy of a small invented story and checks the main screens, the stories screen, restoring a version and the command-line helper (about a minute; see `tests/README.md`). `python3 tests/make-screenshots.py` retakes the pictures in this guide from that same story.

**Your stories are data, not code.** Nothing in the app is specific to one story. A story's name (rename it with **File ▸ Rename Story…** (⌥⌘R) or **Rename** on its card), its characters, locations, belongings, groups, storylines, chapters, scenes, relationships and every setting live in its own folder, `user-data/<story>/data.json`; the name appears in the heading, the window title and the exports (story bible, manuscript, copies). A new copy of the app starts with no stories, and shows only the **New story** card.

**Paths are relative.** The app finds its stories in the `user-data/` folder next to it (the folder it sits in), never at a path fixed at build time, so you can move or copy the whole folder anywhere. The folders you add with **Add/remove folder…** (stories screen, or **File ▸ Add or Remove Stories Folder…**) are remembered only for that one copy of the app. The only absolute path anywhere is the one macOS gives to the running app.

**History and git.** [CHANGELOG.md](CHANGELOG.md) lists every feature in the order it was built, each with a suggested commit message. [COMMIT-PLAN.md](COMMIT-PLAN.md) says what goes into each commit when the project is put on GitHub (private repository, `timeline/` as its root; `.gitignore` keeps your `user-data/` out). The saved states it uses are in `history/`.
