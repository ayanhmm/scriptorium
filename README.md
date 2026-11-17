# Story Timeline: user guide

A small Mac app that answers one question: **who was where, at each point of the story?**
Every character and weapon is one coloured line. Rows are places, columns are episodes (or any points in time you choose).
A line stays level while someone stays put, and slants straight to the next place when they move. When people are in the same
place at the same time, their lines run together.

Everything stays on your Mac. Nothing is sent anywhere, and the app never connects to the internet.

---

## 1. Opening it

Double-click **`Story Timeline.app`** in this folder (drag it to the Dock if you like).

The first time, macOS asks whether the app may use your Desktop folder. Click **Allow**, otherwise it cannot save.

## 2. What is in this folder

| Item | What it is |
|---|---|
| `Story Timeline.app` | The app. |
| **`user-data/`** | **Everything you create.** `data.json` is your timeline; `backups/` holds the last 60 versions; `images/` holds the pictures you add; `timeline.html` is a read-only copy of the chart you can open in a browser. |
| `app-src/` | The app's source files, only needed to rebuild the app. |
| `timeline.py` | A small command-line helper (see section 15). |
| `README.md` | This guide. |

Back up or move `user-data/` and you have moved your whole timeline. Nothing you create is stored anywhere else
(apart from window and view preferences, which the app keeps in the Mac's normal preferences).

## 3. The chart in one minute

- **Rows are places**, in the order you set. The bottom row, *gone / not in the story*, means "not around any more".
- **Columns are episodes** (points in time), in the order you list them. They do not have to match story order.
- **A line is one character.** Weapons are dashed lines in their group's colour.
- **A mark** shows where a person is at an episode. **Solid marks** are positions you set by hand; **hollow marks** are the same position carried forward.
- **A position means "from this episode on, they are here"**, until you place them somewhere else. You only record changes.
- **Names** sit on the lines, spread out so they never overlap and always stay inside the chart. A character can be called something else from a given episode (section 9).
- People in the same place at the same time share one height, so their lines meet; where they travel together, their colours alternate along the shared line.
- Characters, weapons and places can all belong to **groups**, each with a colour and an icon you choose (section 10).

The chart starts empty except for the lists of places, characters and weapons. You add episodes and place people yourself.

## 4. Getting started: your first few positions

1. Turn **Edit** on: the **✎ Edit** button on the chart itself (bottom right), the Edit button in the top bar, or **⌘E**. The chart gets a blue border while editing is on. Edit also shows the *Editing tools* panel. **Positions can only be placed or changed while Edit is on**; with Edit off the chart is view-only, so nothing moves by accident.
2. Click **＋ Episode** a few times to make columns. Rename them later (section 7).
3. In the **Cast** list on the left, click a character (or click their line on the chart). A chip at the top shows who you are placing.
4. Click the chart: the **column** is the episode, the **row** is where they were. A mark appears.
5. Click another episode column and another row to say they moved. The line slants between the two.
6. Press **Esc**, or click ✕ on the chip, to deselect.

Click the bottom row to mark someone as **gone** from that episode on. **Clicking never moves or deletes a position that already exists**: to change one, drag its mark (section 5).

## 5. Placing and moving people: every way

| To do this | Do this |
|---|---|
| Select someone | Click their name in the Cast list, or click their line or mark. Works with Edit on or off (use it for ⌘B / ⌘V, section 11). |
| Place someone (Edit on) | Select them, then click a cell. If they already have a position at that episode, nothing changes and you are told to drag instead. |
| Place by dragging (Edit on) | Drag a name from the Cast list onto a cell of the chart. |
| Move a position (Edit on) | Drag one of its marks to another place and/or episode. Solid marks are positions you set; **hollow marks** are the same position carried forward into later episodes. Drag a hollow mark to change where they are *from that episode on*. |
| Remove a position (Edit on) | **⌥-click** (Option-click) its solid mark. ⌘Z undoes it. |
| Mark someone gone | Place them in the bottom row. |
| Weapons | Same as characters. Click a place for "it was here", or click or drop **on a character's mark** to say that character holds it (it then travels with them). |

Undo (**⌘Z**) reverses any of it. (Dragging a place row by its name to reorder the rows still works with Edit off.)

## 6. People who are together

When two or more people are in the same cell, their marks become **one round mark** (split into their colours if they were all set by hand, a hollow ring if they were carried forward).

- **Rest the pointer on that mark** for a moment: everyone in the cell **fans out with their names**, in bigger marks that are easy to grab. With Edit on, **drag one name's mark** to move just that person. Move the pointer away and the fan closes. (Double-clicking the mark also opens or closes the fan.)
- Dragging the merged mark itself (Edit on) moves everyone together.
- **Hovering a shared stretch of line** lists everyone travelling together on it.

## 7. Episodes (columns)

- **＋ Episode** adds one at the end.
- **Episodes…** opens a list where you can rename, reorder (▲ ▼), remove, add one right **after** another (＋ after), or add many at once, one name per line.
- In Edit mode you can also double-click an episode's name at the top of the chart to rename it.
- A new episode, even one added between two others, starts with everyone **where they were in the episode before it**; you only change what changed.
- Removing an episode also removes the positions set in it (Undo brings it back).

## 8. Places (rows)

- **Drag a place by its name** (the ⋮⋮ at the left edge) up or down to move its row. A blue line shows where it will land.
- **Places…** lets you rename, reorder, remove or add places (or many at once, one per line).
- Removing a place removes the positions that used it (Undo brings it back).

## 9. Characters, names and weapons

- **Characters…** lets you add a character, rename, change group, edit the role note, remove, and open **Names…** (below).
- **Weapons…** lets you add, rename, give a weapon a **group**, add a note, or remove weapons.
- **Rename quickly:** double-click a name in the Cast list (or select it and press **F2**), type, press Return. Renaming keeps all positions.
- **Main name and chart names:** the *main name* is what the Cast list shows and what the app uses everywhere. A **chart name** is a different name shown on the chart for a **stretch of episodes**: pick the *first* and *last* episode (or "to the end of the story") and the name. For example "Prince Arjun" for episodes 1–10, then "Partha" for 11 onwards. Outside every stretch the main name is shown; if stretches overlap, the one that starts later wins. Set them from **Chart names…** at the top of a character's details panel, or **Names…** in the Characters… list. The panel also lists them ("On the chart: Prince Arjun (episodes 1–10) · …"). The chart writes each name on its own stretch of the line, and hovering still tells you who it is.
- **Rearrange the Cast list:** drag a name up or down to reorder; drag it onto another group's heading (or between its names) to **move it to that group**. Weapons work the same among weapon groups.
- Removing an episode also removes the chart names set for it.

## 10. Groups, colours and icons

**Groups…** (editing tools) is where groups live. There are three kinds: **character groups**, **weapon groups** and **place groups**. For each group you can:
- choose its **icon** from a catalogue of 28 (circle, star, heart, moon, flame, sword, shield, crown, mountain, house, tree, book, eye, gem and more);
- choose its **colour**: one of the eight palette colours (they follow light and dark mode), neutral grey, or your own `#rrggbb` / the system colour picker;
- rename it, reorder it (▲ ▼), remove it, and add as many new groups as you like.

What groups do:
- **Characters** in a group get a **different shade of the group's colour** each, with the group's icon as their mark. Click the colour dot next to a name in the Cast list to give one character their own colour; *Use the group's shade* undoes it.
- **Mini icons:** every item of a group gets its own small glyph (dot, bar, plus, triangle, ring, cross-out, square, upright bar, diamond, sparkle…) drawn *inside* the group's icon, so people of the same group are easy to tell apart on the chart. **Click the icon beside a name in the Cast list** to choose one yourself (including *no mini icon* and *the first letter of the name*), and its colour (automatic, black, white, yellow or any `#rrggbb`). *Automatic* goes back to the assigned one. Weapons have mini icons too. They are small: zoom the chart in (⌘+) to see them best; they are always clear in the Cast list and when a shared mark fans out.
- **Weapons** in a group take its colour and icon (they stay dashed lines). Weapons with no group are plain black and white with a diamond.
- **Places** in a group show the group's icon and a colour stripe beside their name.
- A removed group's characters move to the first remaining character group; weapons and places simply become ungrouped.
- Assign groups in the Characters…, Weapons… and Places… lists, or by dragging in the Cast list.

Group names, icons and colours are saved in your timeline file (`user-data/data.json`).

## 11. Shown, blacked out, hidden

The box beside each name in the Cast list has three states. Click it to cycle:

1. **Shown** (✓): drawn in colour.
2. **Blacked out** (filled dark box): still drawn, but in black (grey in dark mode), so you can keep someone on the chart without them standing out.
3. **Hidden** (empty box): not drawn at all.

**Keyboard shortcuts.** Click a character's line (or their name in the Cast list) to select them, then:

- **⌘B** blacks them out, or brings their colour back.
- **⌘V** hides them, or shows them again (a blacked-out character comes back blacked out).

A small message at the bottom confirms what happened. A hidden character stays selected, so ⌘V brings them back. When you are typing in a text field, ⌘V is an ordinary paste. The same two actions are in the View menu.
Show/hide choices are remembered between sessions but are not part of `data.json`.

## 12. Finding your way around the chart

- **Cast list** (left): the whole cast by group, with a search box. Numbers show how many positions each has.
- **Click a line** (or a name in the Cast list) to select it. With Edit off, everyone else fades a little while someone is selected; press **Esc** or click ✕ on the chip to deselect. Clicking a name in the Cast list, an episode name or a place name also opens its details panel (section 13).
- **Hover** a line, a mark or a cell for a tooltip: who, where, when, and who else is there.
- **Filters panel:**
  - show or hide a whole group (character groups and weapon groups);
  - **custom filters**: **＋ New filter**, name it, tick the characters and weapons it contains. A filter chip, when switched on, shows **only** its members (switch on several to show all of them together). The ✎ on a chip edits it. Filters are saved in your timeline file; which ones are switched on is remembered between sessions;
  - turn names on the chart on or off; *Show everyone* resets every show/hide, blacked-out and filter choice.
- **Table** (top bar or **⌘T**): by default the same information as plain text, one row per episode; or choose **a column across everything** (section 13). Click the button again for the chart.
- **Light / dark:** View menu → **Appearance** (Match System, Light, Dark).

## 13. The details panel: descriptions, plot, side notes, pictures

**Click something and a panel opens on the right** with everything you have written about it. Click:
- a **name in the Cast list** (character or weapon),
- an **episode's name** at the top of the chart,
- a **place's name** on the left of the chart.

The panel has **tabs** ("columns"); only one is visible at a time, and the tabs wrap onto a second row rather than scrolling. Click a tab, or use the **← →** keys while a tab is focused, to move between them. The app remembers which tab you were on for each kind of thing. **✕** closes the panel. Everything you type is saved as you type (no Edit mode needed).

**Default columns**
| For | Columns |
|---|---|
| Episodes | **Summary**, **Plot** (scenes), **Side notes** |
| Characters | Summary, Appearance, Weapons & abilities, Backstory, Notes, **Side notes**, **Pictures** |
| Weapons | Summary, Appearance, Powers, History & owners, Notes, **Side notes**, **Pictures** |
| Places | Summary, Look & feel, History, Notes, **Side notes**, **Pictures** |

Under the name there is a one-line field: the episode's name, a character's role, or a weapon's note.

**Plot: scenes with folding headings (episodes).** The **Plot** tab is a list of **scenes**. Press **＋ Add a scene**, give it a heading and write it. In *Edit scenes* mode each scene has its heading box, ▲ ▼ to reorder and ✕ to remove; press **Done** to read: every scene shows as a heading with a **▾ / ▸** to fold it away or open it (**Close all / Open all** for many). A plot written before scenes existed becomes *Scene 1*.

**Formatting the text.** Every text column, scene and side note has a toolbar above the writing area: **Font ▾** (Serif, Sans-serif, Typewriter, Handwriting, Display, Rounded), **Size ▾** (Small, Normal, Large, Huge), **B** bold, **I** italic, **U** underline, **S** strike-through, **A** text colour, **ab** highlight (both take a swatch, a `#rrggbb` code or the colour picker, plus a way back to standard), and **Tx** to clear the formatting from the selected words. Select words, then press a button; with nothing selected the choice applies to what you type next. Shortcuts while writing: ⌘B, ⌘I, ⌘U, ⇧⌘X (⌘B only blacks out the selected character when you are *not* writing in a text box). Pasting keeps the words but drops the source's formatting. Formatting is stored as small markers inside the text (for example `⟦b⟧bold⟦/b⟧`, `⟦c:#e5484d⟧red⟦/c⟧`), so unformatted text from before reads exactly as it did, and the **Table** view shows the formatting too. Highlighted words get dark ink automatically so they stay readable in dark mode; very dark custom text colours will be hard to read in dark mode, so check them there.

**Side notes, from any column (every kind of thing).** In any text column or scene: select some words and press **🔗 Link to a side note**, then choose **＋ New side note** or an existing note. The words become `[words](#n:n1)`; a **Link list** under the text names each linked phrase and its note, and **Read** shows the text with the words underlined as links. Clicking a link (or a phrase in the list) jumps to the note in the **Side notes** column, which flashes. Each note lists **Linked from: "words" · column**, and clicking that takes you back to the text (opening and flashing the scene if it is in one). **＋ Add a side note** makes a note that is not linked yet. Removing a note turns its links back into plain text. Every kind has a **Side notes** column by default (add one with *Columns…* if you removed it).

**Columns are consistent everywhere.** A column is the same column in every kind it is used in: it has **one name everywhere** (renaming "Appearance" renames it for characters, weapons, places and episodes alike), and the app knows which items share it.
- **Add a column:** press **＋** at the end of the tabs, or **Columns…** at the top of the panel → **＋ Add a column…**. The pop-up first lists **the columns that already exist for other things** (for example *Appearance*, *Backstory*, *Powers*, each with where it is used), so you can reuse one with a single click and keep things consistent. Or **create a new one** (a name, and whether it holds text, scenes, side notes or pictures) and tick **also add it to** characters, weapons, places or episodes in the same step.
- **Columns… dialog:** rename, reorder (▲ ▼), remove from this kind only, see which other kinds use each column, or go back to the defaults.

**A table of one column across everything.** Press **▦ Table of every "<column>"** at the bottom of any tab, or open **Table** in the top bar and choose a column in **Show:**. You get one table listing every character, weapon, place or episode that has that column filled in, with its text: for example *Appearance* for all characters, weapons and places at once. Tick or untick **characters / weapons / places / episodes** to narrow it, or **also list items where it is empty** to see what is still missing. **Click a row** to jump to that item's details on that column. (Scene columns show each scene's heading and text, side notes are numbered, picture columns show thumbnails.)

**Pictures:** open the **Pictures** tab, press **＋ Add a picture…** (or drop picture files on the panel), add a caption, click a picture to enlarge it, ✕ to remove it. Pictures are resized to at most 1400 px and kept **in your own folder, `user-data/images/`**, never sent anywhere. Removing a picture from an item leaves its file in that folder. Pictures are *not* part of "Export a Copy…" or the 60 backups, which hold only `data.json`: back up the whole `user-data/` folder to keep everything.

All of it (text, notes, picture list, column setup) is saved in `user-data/data.json`. The read-only `timeline.html` snapshot shows the text but not the pictures.

## 14. Making room for the chart

- Every panel can be folded: click the heading of **Editing tools**, **Filters**, **Cast** or **Legend and help**.
- **Focus chart** (top bar, **⌘\\**, or the ⤢ button on the chart) hides everything except the chart. Press it again to bring the panels back.
- **Zoom the chart:** **pinch on the trackpad** over the chart (it zooms around your fingers), the − + buttons on the chart, **⌘−** and **⌘+**. **Fit** (or **⌘0**) shows the whole chart in the window.
- **Text size:** **⌥⌘+** and **⌥⌘−**, back to normal with **⌥⌘0** (View menu).

## 15. Saving, backups and copies

- **There is no Save button.** Every change is saved to `user-data/data.json` within a second; the top bar says *Saved 16:07:12*. If it says **NOT SAVED**, the message tells you why.
- The last 60 versions (at most one a minute) are kept in `user-data/backups/`. To go back, copy a backup over `data.json` (with the app closed) or use **Import a Copy…**.
- All of these are in the **File menu**, not on the screen: **Export a Copy…** (**⇧⌘E**) saves the whole timeline as a file anywhere you like; **Import a Copy…** (**⇧⌘I**) replaces everything with such a file (it asks first, and **⌘Z** brings your current version back; files that are not a timeline are refused); **Show data.json in Finder** (**⇧⌘O**); **Reload from Disk** (**⌘R**) rereads `data.json` if you changed it outside the app; **Choose Data Folder…** points the app at a different folder that holds a `data.json`.
- `user-data/timeline.html` is a read-only snapshot of the chart, rewritten on every save. Open it in any browser to look (it cannot edit).
- Files from older versions of the app are upgraded automatically the first time they are saved.
- Command-line helper (rarely needed), run from this folder: `python3 timeline.py --build` rewrites the snapshot;
  `--adopt FILE` makes an exported file the current data; `--reimport` starts again from the Obsidian notes (lists only, the old data is kept in `backups/`).

## 16. Undo and redo

**Edit → Undo** (**⌘Z**) and **Redo** (**⇧⌘Z**) cover placing, moving, dragging, adding, renaming, removing, reordering, groups, colours and imports. Typing inside a text field undoes that text first.

## 17. All shortcuts

| Keys | Does |
|---|---|
| **⌘E** | Edit on / off |
| **⌘B** | Selected character: black out / restore colour |
| **⌘V** | Selected character: hide / show (normal paste while typing in a field) |
| **⌘T** | Chart / Table |
| **F2** | Rename the selected name in the Cast list (or double-click it) |
| **⌘\\** | Focus chart: hide or show all panels |
| **Pinch** (trackpad, over the chart) | Zoom the chart in / out |
| **⌘+ / ⌘− / ⌘0** | Zoom the chart in / out / fit to window |
| **⌥⌘+ / ⌥⌘− / ⌥⌘0** | Bigger / smaller / normal text |
| **⌘Z / ⇧⌘Z** | Undo / redo |
| **Esc** | Deselect the picked person; put pulled-apart marks back together |
| **⌥-click** | (Edit on) remove the position under a solid mark |
| **⇧⌘E / ⇧⌘I** | Export / import a copy |
| **⇧⌘O** | Show data.json in Finder |
| **⌘R** | Reload from disk |
| **⌃⌘F** | Full screen |
| **← / →** (on a tab) | Previous / next tab in the details panel |
| View → Appearance | Match System / Light / Dark |
| **⌘W / ⌘Q** | Close window / quit (the last change is saved first) |

## 18. If something looks wrong

- **Nothing happens when I click the chart:** turn Edit on (✎ Edit on the chart) and pick a person first (Cast list or their line). The chip at the top shows who is picked.
- **I clicked a mark and nothing moved:** by design. Drag the mark to move it; ⌥-click removes it.
- **"NOT SAVED" in the top bar:** read the message. Usually the Desktop-folder permission was refused: allow it in System Settings → Privacy & Security → Files and Folders.
- **I cannot tell two people apart:** click a name to select them, rest the pointer on a shared mark to fan the names out, or give one a custom colour (section 10).
- **Someone vanished:** their box in the Cast list may be set to hidden; click it, or press *Show everyone* in Filters.
- **The old chart from before the redesign:** it is kept for reference in `user-data/backups/` as `data-before-reset-*.json`. It uses an older format that the app cannot import.

## 19. For the curious: rebuilding the app

The app is one Swift file (`app-src/main.swift`) wrapped around one web page (`app-src/template.html`). After editing either,
run `python3 app-src/build.py` from this folder (needs the Xcode command-line tools). It rebuilds and re-signs the app and leaves
`user-data/` alone, except for refreshing the read-only snapshot.
