# Code review: Scriptorium, end to end (2026-12-24)

## Summary
Scriptorium is in good shape: the server is careful, saves are checked file by file, and the layers and small files the owner likes are in place. The review found no hole an outsider could use and no way for a save to overwrite someone else's work. It did find one way to lose text (an undo of a second deletion), a map desk where a double-click did not end a coast or a river, and keyboard shortcuts on the buttons and in the guide that were the old Mac app's and did nothing here. All 36 findings below are fixed. Three larger things are left as observations: Scriptorium does not run on Windows, it has no Restore command, and the page still carries the Mac app's and the website's code.

| Severity | Count |
|---|---|
| Critical | 0 |
| High | 4 |
| Medium | 19 |
| Low | 13 |

**Baseline** (before any change, at `7036a64`): `src/test/run.sh`: Java 16 of 16, server 260 of 260, page 612 of 612.
**After the fixes:** Java 16 of 16, server 268 of 268, page 672 of 672.
**Reviewed:** all the Java (core and add-ons), every page script, the seven older add-ons and Maps, the stories screen, the run script, the configs, the docs' claims. **Read only in passing:** the styles, the website's front and privacy pages, the test code. **Not reviewed:** `archive/` (frozen).
**Checked by hand:** the app on a scratch story, with real clicks and keys: the shortcuts, the View menu twice, the map desk (a coast and two rivers ended with a double-click, zoom, save), the scene board. That is how 21 to 24 were found.

"Proved" says how: a check that fails on the code before and passes now (its script is in `src/test/checks/scripts/`), or *read* where the code was followed but no check was written.

## Findings (all fixed)

### High
1. **Undoing a second deletion of the same item brought it back without its text.** The text kept aside for an undo was the one of the first deletion, and was not thrown away once the item was back. Delete, undo, save, wait until its text is let go, delete again, undo: the item is there, its text is empty, and the next save writes that. `saving/save.js:108`. Proved: `dec24_undo1.js`.
2. **On the map desk a double-click did not end a coast or a river as the guide says.** The two presses added the same point twice, and a coast double-clicked on its first point was not closed properly. `maps/page/wiring.js:119`. Proved: `dec24_maps1.js`.
3. **The shortcuts shown were the old Mac app's.** Buttons, hints and the whole shortcuts page of the guide named ⌘E, ⌘J, ⌘T, ⌘B, ⌘V and others that a browser keeps for itself; the keys that worked (⌥E, ⌥J…) were written nowhere. Now one table (`core/shortcuts.js`) is read by the key handler, the menus, the hover texts and the hints, so a shortcut shown is one that works; ⌥+ ⌥− ⌥0 zoom; away from a Mac it says Alt+. Proved: `dec24_keys1.js`.
4. **⌥E in a text box switched editing on instead of typing é.** (On a Mac keyboard ⌥E is how é is typed.) `core/shortcuts.js`. Proved: `dec24_keys1.js`.

### Medium
5. **A change made while a save failed could be saved later without Save being pressed.** The "save again afterwards" mark was left on after a failed save. This breaks "saving only when asked". `saving/save.js:26`. Proved: `dec24_unread1.js`.
6. **Removing a chapter left names and carried belongings pointing at it.** Arcs were shortened; the names of characters, belongings and locations, and who carries what, were not, so they vanished or reached too far. `chart/editing.js:221`. Proved: `dec24_removed1.js`.
7. **Moving a scene to another chapter lost the age given in it.** The age stayed behind in the old chapter. `details/appears.js:62`. Proved: `dec24_scenes1.js`.
8. **A filter by a storyline that was removed emptied the chart.** Nothing on screen said why. `core/story-order.js:54`. Proved: `dec24_scenes1.js`.
9. **The same for a character filter gone after an Undo:** it hid everyone. `core/derived-data.js:60`. Proved: `dec24_small1.js`.
10. **Removing a column of your own said fewer items had text in it than did.** Texts not read yet were not counted, so the question before a deletion was wrong. `details/custom-tabs.js`. Proved: `dec24_unread1.js`.
11. **A very long freehand line on a map was cut off.** Past 2000 points the rest was lost; now it keeps its whole way with fewer points. `maps/page/editing.js:75`. Proved: `dec24_maps1.js`.
12. **A picture to trace could land on another map** if you changed maps while it was read. `maps/page/wiring.js:132`. Proved: `dec24_maps1.js`.
13. **See-through pictures turned black** when made smaller. They are white now. `pictures/page/pictures.js:20`. Proved: `dec24_pictures1.js`.
14. **A very detailed PNG to trace was refused by the server** for its size after being made smaller; it is sent as a JPG now. `maps/page/wiring.js:132`. Checked by `dec24_maps1.js` (the old code stops before this check, so its failure there was not seen).
15. **A drag the system takes away was treated as finished** on the map desk and the Connections page: a half-drawn shape was kept, a card stayed where it was dropped. `maps/page/wiring.js:75`, `connections/page/connections.js:223`. Proved: `dec24_maps1.js`, `dec24_small1.js`.
16. **Trace a picture failed without a word when the pictures add-on is taken out.** `maps/page/wiring.js`. Proved: `noaddon_pictures.js`.
17. **A request that is too large got no answer** (the connection was cut), so the page said the server could not be reached. The server now answers 413. `http/Http.java:93`. Proved: server group `dec24`.
18. **`--port` with nothing or a word after it ended in a Java error.** It says what is wrong in one line now. `Main.java:98`. Proved: `dec24`.
19. **Renaming a story from the stories screen was shown as saved by whoever saved last.** `library/service/Renaming.java:53`. Proved: `dec24`.
20. **On a computer set to Turkish some file names were not recognised** (I and ı are different letters there). `PagePartCheck.java`, `PagesService.java`, `PicturesAddOn.java`. Proved: `dec24`.

21. **A new map opened larger than the window, so its side panel (Layers, Symbols, Places) was out of sight** to the right. Until you choose a zoom the map now shows whole, with its panel. `maps/page/shapes.js` (`mapFit`). Seen by hand; proved: `dec24_look1.js`.
22. **Pointing at a river or road filled it with grey, and the lines between menu entries were dots.** The map add-on's styles had the same names as the chart's (`mhit`) and the menus' (`msep`), so each changed the other. They have names of their own. Seen by hand; proved: `dec24_look1.js`.
23. **In a narrow window the View and Reading order buttons could not be reached.** The top bar now goes on to a second line. `css/topbar-saving.css`. Seen by hand; proved: `dec24_look1.js`.

### Low
24. The chart's *Editing* strip showed on the map, the scene board, the connections and the table too, where it means nothing. `views/panel-buttons.js`. Proved: `dec24_look1.js`.
25. The story bible printed a scene's inner code for an age given in a scene that is gone (`export/bible.js`, `export/search.js`). A check covers it, but it also passes on the old code in the case it builds; found by reading.
26. Typing a storyline's name twice added it to the scene twice (`storylines`). Proved: `dec24_scenes1.js`.
27. Closing a large picture with Escape lost the keyboard's place (`pictures/page/pictures.js`). Proved: `dec24_pictures1.js`.
28. A piece of your own with too many shapes was cut silently; the desk says so now (`maps/page/editing.js:40`, `checks/map-checks.js:101`). Read.
29. The merge window named an item by its file's code when its name is too long for a file name (`merging/conflict-window.js:15`, `merging/merge.js:114`). Read.
30. A chip under a text box could show the wrong note's text on hover (`text/serialize-popups.js`). Read.
31. The writing desk said nothing when a chapter's text could not be read (`writing-desk`). Read.
32. AI suggestions listed changes to maps in no fixed place (`ai-agents`). Read.
33. "an chapter" in two messages; hover texts that described the old Mac app.
34. Dead code: `openTabsDialog`, `placeName`, `setColor`, `setSceneSpeaker`, `gcol`, `FOCUS.places`; styles for classes nothing uses are listed under *left*.
35. `merging/agent-suggestions.js` held Review and Undo, not suggestions: now `merging/review-and-undo.js`. Comments that described code no longer there were corrected.
36. The guide described the Mac app in many places (a menu bar, Restore, Show in Finder, several stories folders). It now describes this app.

## Left as it is
- **Small lists are still cut without a word** when a story file holds more than the app ever writes: 400 card positions, 60 names per item, 60 ages per scene (`checks/story-checks.js`). Only a hand-made file reaches them.
- An animated GIF becomes a still picture when it is made smaller.
- Unused styles: `.gname(s)`, `.spill`, `.sdot(s)`, `.sq`, `.chip.cf`, `.mlabel`. Harmless.

## Bigger structure (observations, not urgent)
- **Windows.** The owner's rule since 2026-12-24 is that everything also works on Windows, with full capability. Scriptorium does not: it starts with `run.sh`, opens the browser with `open`, asks `id -F` for the user's name and moves deleted stories to `~/.Trash`. This is a feature-sized piece of work, not a fix. (Built the same day: [../architecture/windows.md](../architecture/windows.md).)
- **No Restore.** The server makes backups (the newest 60 folders and 60 files) but there is no command to go back to one, as the Mac app had. *Import a Copy…* takes a whole-story file; a folder copy has to be put into `user-data/` by hand. History brings back one item at a time.
- **Code for hosts that are gone.** The page still holds branches for the Mac app (`NATIVE`) and the website's own storage (`SERVER.web`). Taking them out would make the page smaller and easier to read; it touches many files, so it is best done alone, once it is certain that neither comes back.

## Done well
- Every write is checked against the file's stamp, and every replaced version is kept.
- Nothing is read or written through a shortcut folder, and the server answers only this computer, with a secret.
- Each add-on can be taken out, and a check proves it.
- The checks run on scratch copies, quickly, with one command, and a layout guard keeps files small.

## Checked and dropped
Three: belongings of a removed owner (already cleaned by `purgeArms`), *＋ Scene* on a chapter not read yet (loses nothing; now has a check), and a pin set right after an undo (kept; now has a check).
