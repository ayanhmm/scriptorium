# Story Timeline: user guide

A small Mac app that answers one question: **who was where, at each point of the story?**
Every character and weapon is one coloured line. Rows are places, columns are chapters (or any points in time you choose).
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
- **Columns are chapters** (points in time), in the order you list them. They do not have to match story order.
- **A line is one character.** Weapons are dashed lines in their group's colour.
- **A mark** shows where a person is at a chapter. **Solid marks** are positions you set by hand; **hollow marks** are the same position carried forward.
- **A position means "from this chapter on, they are here"**, until you place them somewhere else. You only record changes.
- **Names** sit on the lines, spread out so they never overlap and always stay inside the chart. A character can be called something else from a given chapter (section 9).
- People in the same place at the same time share one height, so their lines meet; where they travel together, their colours alternate along the shared line.
- Characters, weapons and places can all belong to **groups**, each with a colour and an icon you choose (section 10).

The chart starts empty except for the lists of places, characters and weapons. You add chapters and place people yourself.

## 4. Getting started: your first few positions

1. Turn **Edit** on: the **✎ Edit** button on the chart itself (bottom right), the Edit button in the top bar, or **⌘E**. The chart gets a blue border while editing is on. Edit also shows the *Editing tools* panel. **Positions can only be placed or changed while Edit is on**; with Edit off the chart is view-only, so nothing moves by accident.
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
| Move a position (Edit on) | Drag one of its marks to another place and/or chapter. Solid marks are positions you set; **hollow marks** are the same position carried forward into later chapters. Drag a hollow mark to change where they are *from that chapter on*. |
| Remove a position (Edit on) | **⌥-click** (Option-click) its solid mark. ⌘Z undoes it. |
| Mark someone gone | Place them in the bottom row. |
| Weapons | Same as characters. Click a place for "it was here", or click or drop **on a character's mark** to say that character holds it (it then travels with them). |

Undo (**⌘Z**) reverses any of it. (Dragging a place row by its name to reorder the rows still works with Edit off.)

## 6. People who are together

When two or more people are in the same cell, their marks become **one round mark** (split into their colours if they were all set by hand, a hollow ring if they were carried forward).

- **Rest the pointer on that mark** for a moment: everyone in the cell **fans out with their names**, in bigger marks that are easy to grab. With Edit on, **drag one name's mark** to move just that person. Move the pointer away and the fan closes. (Double-clicking the mark also opens or closes the fan.)
- Dragging the merged mark itself (Edit on) moves everyone together.
- **Hovering a shared stretch of line** lists everyone travelling together on it.

## 7. Chapters (columns)

- **＋ Chapter** adds one at the end.
- **Chapters…** opens a list where you can rename, reorder (▲ ▼), remove, add one right **after** another (＋ after), or add many at once, one name per line.
- In Edit mode you can also double-click a chapter's name at the top of the chart to rename it.
- A new chapter, even one added between two others, starts with everyone **where they were in the chapter before it**; you only change what changed.
- Removing a chapter also removes the positions set in it (Undo brings it back).

### Arcs and sub-arcs: grouping chapters on the chart

Two thin rows above the chapter names group **consecutive chapters**: the top row holds **arcs**, the row under it **sub-arcs**. An arc is made of whole sub-arcs; a sub-arc is a run of chapters.

- **Make one:** turn **Edit** on (the two rows appear), then **drag across the chapter columns** in the *Arc* or *Sub-arc* row. A single click makes a one-chapter group. A box opens so you can name it straight away.
- **Resize one:** with Edit on, **drag either end** of an arc or sub-arc left or right; a dashed outline shows where it would end up (blue if allowed, red if it would break a rule below), and it snaps to the chapter columns when you let go.
- **Change one:** click it. In the box you can rename it, move its **start** or **end** one chapter **◀ earlier / later ▶** (same as dragging), pick a **colour** (or *Automatic*: an arc gets a colour of its own and its sub-arcs share it), or **Remove** it (the chapters stay; **⌘Z** brings it back).
- **Rules, kept for you:** groups in a row never overlap; a sub-arc has to sit inside one arc (it can't cross an arc's edge); an arc drawn over part of a sub-arc grows to include the whole sub-arc. When a move would break a rule, a message says so and nothing changes.
- Chapters outside any arc are fine. Adding a chapter in the middle of a group puts it in the group; removing a chapter shrinks the group (a group that was only that chapter goes away); reordering chapters regroups by the new order.
- With Edit off the rows only show if you have made arcs. Clicking an arc then tells you its chapters. A chapter's details panel names its arc and sub-arc under the chapter's name.

## 8. Places (rows)

- **Drag a place by its name** (the ⋮⋮ at the left edge) up or down to move its row. A blue line shows where it will land.
- **Places…** lets you rename, reorder, remove or add places (or many at once, one per line).
- Removing a place removes the positions that used it (Undo brings it back).

## 9. Characters, names and weapons

- **Characters…** lets you add a character, rename, change group, edit the role note, remove, and open **Names…** (below).
- **Weapons…** lets you add, rename, give a weapon a **group**, add a note, or remove weapons.
- **Rename quickly:** double-click a name in the Cast list (or select it and press **F2**), type, press Return. Renaming keeps all positions.
- **Main name and chart names:** the *main name* is what the Cast list shows and what the app uses everywhere. A **chart name** is a different name shown on the chart for a **stretch of chapters**: pick the *first* and *last* chapter (or "to the end of the story") and the name. For example "Prince Arjun" for chapters 1–10, then "Partha" for 11 onwards. Outside every stretch the main name is shown; if stretches overlap, the one that starts later wins. Set them in the **Aliases** column of a character's details panel (a table: name, first chapter, last chapter, with a **＋ Add an alias ▾** button under it that opens the form), or from **Names…** in the Characters… list. Weapons have the same **Aliases** column and their chart name changes the same way; a place's aliases are notes (its row keeps the main name). The chart writes each name on its own stretch of the line, and hovering still tells you who it is.
- **Rearrange the Cast list:** drag a name up or down to reorder; drag it onto another group's heading (or between its names) to **move it to that group**. Weapons work the same among weapon groups.
- Removing a chapter also removes the chart names set for it.

## 10. Groups, colours and icons

**Groups…** (editing tools) is where groups live. There are three kinds: **character groups**, **weapon groups** and **place groups**. For each group you can:
- choose its **icon** from a catalogue of 28 (circle, star, heart, moon, flame, sword, shield, crown, mountain, house, tree, book, eye, gem and more);
- choose its **colour**: one of the eight palette colours (they follow light and dark mode), neutral grey, or your own `#rrggbb` / the system colour picker;
- rename it, reorder it (▲ ▼), remove it, and add as many new groups as you like.

What groups do:
- **Characters** in a group get a **different shade of the group's colour** each, with the group's icon as their mark. Click the colour dot next to a name in the Cast list to give one character their own colour; *Use the group's shade* undoes it.
- **Mini icons:** every item of a group gets a small **dot** drawn *inside* the group's icon, and each member of a group gets its **own colour** for it (white, black, yellow, pink, cyan, green, orange, violet, red, blue, then round again), so people of the same group are easy to tell apart on the chart. All mini icons are circles (dot, small dot, large dot, ring, dot in a ring), plus *no mini icon* and *the first letter of the name*. **Click the icon beside a name in the Cast list** to choose another circle or a colour of your own (a swatch or any `#rrggbb`). *Automatic* goes back to the assigned one. Weapons have mini icons too. They are small: zoom the chart in (⌘+) to see them best; they are always clear in the Cast list and when a shared mark fans out.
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
- **Click a line** (or a name in the Cast list) to select it. With Edit off, everyone else fades a little while someone is selected; press **Esc** or click ✕ on the chip to deselect. Clicking a name in the Cast list, a chapter name or a place name also opens its details panel (section 13).
- **Hover** a line, a mark or a cell for a tooltip: who, where, when, and who else is there.
- **Filters** (the panel at the top, under the title: click *Filters* to open it as side-by-side columns of plain names with a ✓ beside the ones that are on: *Show or hide*, *Custom filters*, *Chart*):
  - show or hide a whole group (character groups and weapon groups);
  - **custom filters**: **＋ New filter**, name it, tick the characters and weapons it contains. Click a filter to switch it on (click again to switch it off): while any filter is on, the chart shows **only the members of the filters that are on** (switch on several to show all of them together). **To see more people next to a filter, just add them:** with a filter on, everyone who isn't in it has a dashed **＋** box in the Cast list; one click adds that person to the view (italic, with a ✓) and one more click takes them out again. A *group* row in Filters does the same for the whole group (✓ when all of it is in), and **Clear the N you added** removes everyone you added in one go. Switching the last filter off, or *Show everyone*, forgets the added people. The ✎ beside a filter edits it. Filters are saved in your timeline file; which ones are switched on is remembered between sessions;
  - **chapter focus** (in the *Chart* column): choose a chapter (or *the open chapter*, which follows whichever chapter's details you have open) and the chart shows **only the characters and weapons listed in that chapter's Appearances**, while the **places that go with the chapter come to the top** (the places in its Appearances, and the places where those characters and weapons are in that chapter), then the others in their usual order. It only changes the view: nothing is moved or deleted. While it is on, the Filters title says so and rows can't be dragged; set it back to *off* to return. A chapter with an empty Appearances list shows nobody, so fill that in first (or press 👥 Mark appearances);
  - turn names on the chart on or off; *Show everyone* resets every show/hide, blacked-out and filter choice.
- **Table** (top bar or **⌘T**): by default the same information as plain text, one row per chapter; or choose **a column across everything** (section 13). Click the button again for the chart.
- **Light / dark:** View menu → **Appearance** (Match System, Light, Dark).

## 13. The details panel: descriptions, plot, side notes, pictures

**Click something and a panel opens on the right** with everything you have written about it. Click:
- a **name in the Cast list** (character or weapon),
- an **chapter's name** at the top of the chart,
- a **place's name** on the left of the chart.

The panel has **tabs** ("columns"); only one is visible at a time, and the tabs wrap onto a second row rather than scrolling. Click a tab, or use the **← →** keys while a tab is focused, to move between them. The app remembers which tab you were on for each kind of thing. **✕** closes the panel. Everything you type is saved as you type (no Edit mode needed).

**Default columns**
| For | Columns |
|---|---|
| Chapters | **Premise**, **Plot** (scenes), **Appearances**, **Side notes** |
| Characters | Premise, **Aliases**, Appearance, Weapons & abilities, Backstory, Notes, **Side notes**, **Pictures** |
| Weapons | Premise, **Aliases**, Appearance, Powers, **Owners**, Notes, **Side notes**, **Pictures** |
| Places | Premise, **Aliases**, Appearance, History, Notes, **Side notes**, **Pictures** |

Under the name there is a one-line field: the chapter's name, a character's role, or a weapon's note.

**Plot: scenes with folding headings (chapters).** The **Plot** tab is a list of **scenes**. Press **＋ Add a scene**, give it a heading and write it. In *Edit scenes* mode each scene has its heading box, ▲ ▼ to reorder and ✕ to remove; press **Done** to read: every scene shows as a heading with a **▾ / ▸** to fold it away or open it (**Close all / Open all** for many). A plot written before scenes existed becomes *Scene 1*.

**Weapons carried (characters).** A character's **Weapons & abilities** column is a table like Aliases: choose a weapon from the ones you have added, then the first and last chapter it was carried (or “to the end of the story”). A character can carry several weapons at once, with overlapping chapters. **＋ Add a weapon ▾** opens the form. The free text you had written under *Weapons & abilities* is kept underneath (“Abilities and notes”). A weapon's **Owners** column is the same list seen from the other side (owner, first and last chapter): add, change or remove an owner in either place and the other updates; choosing a different owner there hands the entry over to that character. This is a record for the story notes; it doesn't move anything on the chart (that is still *who holds it* when you place it).

**Appears in ▾.** Under a character, weapon or place, the chapters it appears in are a dropdown: press **Appears in 3 chapters ▾** to open the list.

**Dialogue in scenes.** Open a chapter's **Plot**, press *Edit scenes*, click where you want the line and press the **💬** button in the Formatting bar. Choose who is speaking (the characters in that chapter's Appearances come first; type a name to use someone else) and the cursor lands after **Name ::**, ready for the words. **Select some words first and then press 💬** and those words jump into a new dialogue line as what that person says (the sentence is split around them). **Double-click a speaker's name** (while editing, or when just reading the scene) to pick a different speaker. The name and the speech are ordinary text. Both use the normal plain font, and you can change either, or bold, colour or resize either part, with the Formatting bar. The speech is shown inside “quotation marks” (added for you, not typed) and stays beside the name with a hanging indent: when it wraps, every line lines up under the first word of what they said, not under the name. All the names in a scene share one column width. **Enter** finishes the line and starts an ordinary line under it; press 💬 again for the next speaker, or press 💬 inside a dialogue line and choose *Turn this line back into plain text*. Dialogue is saved as plain text with a marker (`⟦dn⟧Mira⟦/dn⟧…`), shows the same way when you read the scene, appears as “Mira :: …” in the Table view, and *Mark appearances* counts the speaker as appearing.

**Search everything (⌘F, or the *Search* button, or Edit ▸ Find in Story…).** One box that looks through every name, alias and role, every premise and text column, every scene (including the dialogue), every side note and every comment, in chapters, characters, weapons and places. Every word you type has to appear in the same piece of text, capitals don't matter, and names rank first. Each hit shows what it is, where it is and the words around it with your search marked. **↑ ↓** to choose, **Enter** (or a click) to go there: the right panel and column open and the scene or side note flashes (a comment hit opens that note's comments). **Esc** closes it.

**Export a story bible or a script (⌥⌘E, or File ▸ Export Story Bible or Script…).** Makes one file on your computer; nothing is sent anywhere. Choose *Story bible* (arcs outline, chapter premises, plot scenes with dialogue, who appears in each chapter, side notes with their comments, then pages for every character, weapon and place) or *Script only* (just the scenes, with each line of dialogue set out as NAME then “what they say”), tick what to include, pick a range of chapters, and choose **Markdown** (.md) or a **web page** (.html: open it in a browser and print to PDF). Bold, italics and strike-through come across; links to side notes become “[note 2]”.

**The scenes board (the *Scenes* button in the top bar, ⌘J, or View ▸ Scenes Board).** Shows every scene of the story as a card, in one column per chapter (the column title also shows its arc and sub-arc and its word count). Each card has the scene's name, its first words, and how many lines of dialogue and words it has. **Drag a card** up or down to reorder it, or **onto another chapter's column** to move it there (a blue line shows where it will land; drag to the edge to scroll sideways). If a moved scene's words were linked to side notes, those notes are copied into the new chapter along with it so the links keep working. **Click a card** to open that scene in the details panel, **＋ Scene** adds a scene to a chapter, and clicking a column's title opens the chapter. The button turns into *Chart* while the board is showing; press it to go back. ⌘Z undoes a move.

**Zooming the board.** On the scenes board use the **− / + / Fit** buttons at the top right, **⌘+ / ⌘− / ⌘0**, or **pinch on the trackpad** (it zooms around your fingers). Fit shows every chapter across the window. The zoom is remembered. Dragging cards works at any zoom.

**Reordering scenes.** In a chapter's Plot, drag a scene by its **⋮⋮** handle (left of the fold button, shown when there are two or more scenes). A blue line shows where it will land; let go to drop it there. The ▲ ▼ buttons in *Edit scenes* still work too.

**Double-click to edit, click away to finish.** In the details panel, double-click a scene's text, a scene's heading, a text column you are reading, or a comment to start editing it (a comment: Enter saves, Esc cancels). **Click anywhere outside the box you are editing and the editing closes by itself**: you don't need to press *Done* or *Read* (the Formatting bar, its menus and the buttons above the text don't count as outside). A text column that already has text opens as reading; one that is empty opens as a text box so you can start writing. Double-clicking a linked word still just follows the link.

**Wrapping.** Long words and strings wrap inside the panel, the cards, the comments, the hover cards, the pop-ups and the Table view instead of running off the edge.

**Clearer cards.** The details panel sits on a darker background and everything you write or list in it (side notes, scenes, text boxes, the Aliases, Weapons, Owners and Appearances rows, pictures) is a lighter card with its own border; side notes have a blue edge and scenes a green one. The question bars and short messages at the bottom follow the light/dark theme, with a bright blue outline so they are hard to miss. A side note's **🔗 Linked from (n) ▾** is a dropdown too.

**Not born and Dead.** The Places list starts with two ready-made places, **Not born** and **Dead**, for the stretches before someone appears and after they are gone (they were added once to your existing list, at the bottom; delete or rename them like any place). The chart's grey *gone / not in the story* row at the bottom is separate and still there.

**Resizing.** The right-hand details panel can be dragged wider or narrower by the thin bar on its left edge (double-click: back to normal), just like the Cast column. The sizes are remembered.

**Folding side notes.** Like scenes, each side note has a **▾ / ▸** button before its name: a folded note shows just its name and its first words (click them to open it again), and **Close all / Open all** at the top folds or opens every note. A note you have just made, or jumped to from a link, always opens.

**Side note names and comments.** Each side note has a **name** field at its top (the hover card, the link list and pickers use it instead of “Side note 3”) and a **💬 Comments ▾** dropdown: a list of dated comments about the note, with a box to add one and ✕ to remove. Comments are for you (the hover card just says how many there are).

**Keeping the earlier name.** When you rename a character, weapon or place (by double-click, in the Cast list, or in the Characters / Weapons / Places lists), a small question appears at the bottom of the window: *Keep “old name” as an alias?* Press **Add as alias** (the question is a bright blue bar at the bottom of the window so it's hard to miss) and the old name is added to its **Aliases** with **no chapters**: it is just another name for it (it isn't shown on the chart, but *Mark appearances* recognises it in your text). Press **Set chapters…** on that alias later if you want it shown on the chart for a stretch of chapters. **No thanks**, or ignoring it, does nothing.

**Hovering a link.** Hover words that are linked to a side note (in the text you are reading, in the text box while you write, or in the link list under it) and a small card shows what the side note says.

**Renaming by double-click.** Double-click the name at the top of a character, weapon or place's details panel to rename it in place (Enter to keep, Esc to cancel; everything that points at it follows the new name). Double-click a column name (a tab such as *Premise*) to rename that column everywhere it is used.

**Premise.** The first column of every chapter, character, weapon and place is its **Premise** (it used to be called Summary; anything you had written there moved across). Hover a chapter's name along the top of the chart to see its premise (and its arc and sub-arc) in a small card; click the name to open the chapter.

**Appearances (chapters).** Every chapter has an **Appearances** column listing the characters, weapons and places that appear in it, grouped and linked: click a name to open its details. **＋ Add…** opens a searchable list where you tick what appears (tick again to remove); **✕** removes one. Under every character, weapon and place there is an **Appears in:** line of chapter buttons that take you to that chapter's Appearances, and on a character's (weapon's, place's) own Appearances column you can choose chapters from that side too. The Table view can list the Appearances column for everything at once.

**Mark appearances (one press).** In a chapter, the formatting bar has a **👥** button (the Appearances column has the same thing as **👥 Mark from the text**). Press it and every character (including the other names you gave them with *Aliases*), weapon and place written in that chapter's plot and text is added to its Appearances, labelled *from the text*. It is a one-off: it doesn't watch what you type afterwards, and it never removes anything, so write more and press it again when you want to catch up. Names are matched as whole words and **capital letters don't matter** (“hina”, “Mira” and “HINA” all count), so “Mira's” counts and “Sidney” does not count as “Pip”. If the text uses one of their aliases the row says so (*Mira as “Little H”*). When you read the chapter's text (not edit), the names of what is listed in Appearances are drawn marked, and clicking one opens its details.

**Formatting the text.** Whenever a details panel is open, a collapsible **Formatting** panel appears at the very top of the window (under the title, beside *Editing tools* and *Filters*; fold it away with its ▾). Its one toolbar acts on whichever text box you last clicked in: **Font ▾** (Serif, Sans-serif, Typewriter, Handwriting, Display, Rounded), **Size ▾** (Small, Normal, Large, Huge), **B** bold, **I** italic, **U** underline, **S** strike-through, **A** text colour, **ab** highlight (both take a swatch, a `#rrggbb` code or the colour picker, plus a way back to standard), **Tx** to clear the formatting from the selected words, **🔗** / **⛓** to link or unlink words to a side note, and in chapters **👥** to mark appearances. Select words, then press a button; with nothing selected the choice applies to what you type next. Shortcuts while writing: ⌘B, ⌘I, ⌘U, ⇧⌘X (⌘B only blacks out the selected character when you are *not* writing in a text box). Pasting keeps the words but drops the source's formatting. Formatting is stored as small markers inside the text (for example `⟦b⟧bold⟦/b⟧`, `⟦c:#e5484d⟧red⟦/c⟧`), so unformatted text from before reads exactly as it did, and the **Table** view shows the formatting too. Highlighted words get dark ink automatically so they stay readable in dark mode; very dark custom text colours will be hard to read in dark mode, so check them there.

**Side notes, from any column (every kind of thing).** In any text column or scene: select some words and press **🔗 Link to a side note**, then choose **＋ New side note** or an existing note. The words become `[words](#n:n1)`; a **Link list** under the text names each linked phrase and its note, and **Read** shows the text with the words underlined as links. Clicking a link (or a phrase in the list) jumps to the note in the **Side notes** column, which flashes. Each note lists **Linked from: "words" · column**, and clicking that takes you back to the text (opening and flashing the scene if it is in one). **＋ Add a side note** makes a note that is not linked yet. Removing a note turns its links back into plain text. Every kind has a **Side notes** column by default (add one with *Columns…* if you removed it).

**Columns are consistent everywhere.** A column is the same column in every kind it is used in: it has **one name everywhere** (renaming "Appearance" renames it for characters, weapons, places and chapters alike), and the app knows which items share it.
- **Add a column:** press **＋** at the end of the tabs, or **Columns…** at the top of the panel → **＋ Add a column…**. The menu lists just the **names of the columns that already exist for other things** (hover one to see its kind and where it is used), so you can reuse one with a single click and keep things consistent. At the bottom, **＋ Create a new column ▾** opens a small form: a name, whether it holds text, scenes, side notes or pictures, and tick-boxes to **also add it to** characters, weapons, places or chapters in the same step.
- **Columns… dialog:** rename, reorder (▲ ▼), remove from this kind only, see which other kinds use each column, or go back to the defaults.

**A table of one column across everything.** Press **▦ Table of every "<column>"** at the bottom of any tab, or open **Table** in the top bar and choose a column in **Show:**. You get one table listing every character, weapon, place or chapter that has that column filled in, with its text: for example *Appearance* for all characters, weapons and places at once. Tick or untick **characters / weapons / places / chapters** to narrow it, or **also list items where it is empty** to see what is still missing. **Click a row** to jump to that item's details on that column. (Scene columns show each scene's heading and text, side notes are numbered, picture columns show thumbnails.)

**Pictures:** open the **Pictures** tab, press **＋ Add a picture…** (or drop picture files on the panel), add a caption, click a picture to enlarge it, ✕ to remove it. Pictures are resized to at most 1400 px and kept **in your own folder, `user-data/images/`**, never sent anywhere. Removing a picture from an item leaves its file in that folder. Pictures are *not* part of "Export a Copy…" or the 60 backups, which hold only `data.json`: back up the whole `user-data/` folder to keep everything.

All of it (text, notes, picture list, column setup) is saved in `user-data/data.json`. The read-only `timeline.html` snapshot shows the text but not the pictures.

## 14. Making room for the chart

- Every panel can be folded: click the heading of **Editing tools**, **Filters**, **Cast** or **Legend and help**.
- **Focus chart** (**View ▸ Focus Chart**, which shows a tick while it is on, **⌘\\**, or the ⤢ button on the chart) hides everything except the chart. Press it again to bring the panels back.
- **Resize the Cast column:** drag the thin bar between the Cast list and the chart (double-click it: back to normal). The width is remembered.
- **Resize the place names and the chapter row:** drag the line to the right of the place names (left/right), or the line under the chapter names (up/down); double-click a line to go back to automatic size. Names too long for the space are shortened with “…”.
- **Zoom the chart:** **pinch on the trackpad** over the chart (a small pinch zooms a lot; the chart is redrawn at every step and the spot under your fingers stays put), the − + buttons on the chart, **⌘−** and **⌘+**. **Fit** (or **⌘0**) shows the whole chart in the window.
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
| **⌘F** | Search everything |
| **⌥⌘E** | Export a story bible or script |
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
