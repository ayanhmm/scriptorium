# Changelog: Scriptorium in Java

Every step of building it, dated, with what it gives you. The plan is [docs/creation-context/plan-2026-12-09-java-app.md](docs/creation-context/plan-2026-12-09-java-app.md). The changelog moved here from the Scriptorium folder's top on 2026-12-24 (as Pixel Studios keeps its notes in `docs/creation-context/`). Entries before 2026-12-16 say `web-java/` for the folder that is now the Scriptorium folder itself.

## 2026-12-26 · The same link at every start
- **The link that opens Scriptorium no longer changes at every start**, so a bookmark works and a page left open goes on after a restart. Its secret is in `user-data/.settings/secret-link.json`, which only this computer's user can read (else it is replaced); never in a backup, the log or an answer to the page.
- **Site Settings ▸ Storage ▸ Your link: Make a new link.** The old one stops working at once; the browser that asked goes on, and the new link is printed in the start window. `POST /api/link/new`; the code is in `link/`, `web/link/`, `page/settings/link.js`.
- *Search settings* finds the parts that are only buttons too (the backups, Your link).
- Checks: server group `link`, page check `link_page1`.

## 2026-12-26 · The intro page and the guide show the app as it is now
- **New pictures and clips everywhere**, of an invented story: 35 pictures in the guide (it had one; the others pointed at a folder the app has not), 9 pictures and 8 clips on the intro page, sharper than before. `python3 src/test/pictures/make_pictures.py` takes them all again (see its README).
- **The intro page tells of what came since:** maps, saving with See changes, going back and backing up, ⌘K, Import and export, a page for every view, help and the guide inside the app, shortcuts one can change, parts to switch off, the example story, Windows.
- **The intro and privacy pages told of the old website** (a Google Drive sign-in, choosing a folder, no cookies). They now say what is true: stories are in `user-data/` on this computer, and there is one cookie, holding the secret.
- **On the map, labels and pin names have their own size and colour.** They were drawn small and pale: the chart's style for writing beat theirs.
- **The guide:** points inside a point are a list of their own (they ran together as one block of text), a picture opens at its full size when clicked, and *Relationships page* is *Connections* (in See changes too).
- The intro page's style is in `static/landing.css`, put in at the start.
- Checks: every picture the guide names is sent; the pages say nothing of the old website; the front page's sections, pictures and clips; a label's size and colour (`maps_landmarks`); lists in lists and pictures in the guide's reader.

## 2026-12-26 · One Save button, no File menu, Site Settings as a pop-up, landmarks on the map
- **The Save button says everything about saving**: the top bar's *Saved* / *Unsaved changes* is gone. The button at the bottom left shows the time of the last save, says why on hover when a save fails, and has **See changes** (the review) above it while something is not saved.
- **Site Settings opens over the page you are on**, on a story, Home and the guide, with every part in it. `/settings` leads to Home with it open. The error box shows over it.
- **No File button.** Settings has **Import and export…** (a small window: a list of what to export and one of what to import, a line on each, a button each) and **Restore a previous version…**. *Shortcuts…* left the menu (they are in Site Settings) and *Rename Story…* left the story's page (it is on Home).
- **Map, Shape ▾**: under the shapes, rivers, roads, paths, borders and walls to draw, and every symbol of the packs (mountains, trees, towns, castles, ships, a compass…) to click onto the map.
- A menu of a list's Contents left open closes when Site Settings changes what it offers.
- The guide's first part said the same paragraph about Home five times; once now.
- Checks: `savebtn2`, `transfer1`, `maps_landmarks`; the Site Settings, menu and restore checks follow the new places; `PagesTest` checks that every page has all of Site Settings and where the old address leads.

## 2026-12-26 · The test maps are good in every folder
- `--make-map --check` said every check needed a new trace when the maps had been made in another folder (a scratch copy, GitHub): the folder's full path was part of each fingerprint. Now only the files' names and contents are (`map_trace.code_hash`). One more check in the group `test_map`.

## 2026-12-26 · Two faults in the test tools
- The five leftovers were run on the owner's Mac after they were merged: Java 203 of 203, server 733 of 733, page 1190 of 1190, and the folded panels and the slow log by hand. Nothing wrong in the app; two small faults in the test tools, both mended:
- **`src/test/run.sh server` starts when the temporary folder's path has a space** (the path was cut at the space, so Java looked for a class of that name).
- **A group that dies of one of Java's own errors (out of memory, say) is a failure.** `restore_repair`, which runs beside the others, was then reported as passed with 0 checks; any other group stopped the whole run (`testsupport/ServerRunner`: `one`, `ended`).
- Checks: three more in the group `runner`; a change to `src/test/run.sh` now runs that group.

## 2026-12-26 · Side panels and Cast groups start folded (B2)
- **Cast, Formatting and Scene settings start folded**, as Filters did, and so does **every Cast group**: a story opens with the chart at its widest. Editing and the chart's cap are as they were. Open a panel or a group and it stays open, after a reload too; *Open all* and *Close all* are kept the same way.
- **What is shown opens by itself**: adding a character or belonging, moving one into another group, opening one's details, following one, or a search opens the group that holds them.
- **Older saved choices** (from before this) fold these panels and the Cast groups once; nothing else is reset (the zoom, the panel widths, who is hidden). Saved choices now carry a mark (`foldsV`) so this happens only once. Phones no longer need a rule of their own for these panels.
- The folded strip is a button the keyboard reaches, with `aria-expanded`.
- Checks: page tests `b2_folds1` (first visit, keyboard, reload, Open all and Close all reloaded, older saved choices, a new character, dragging into a folded group, search, arriving on a character) and `b2_narrow1` (a phone, 375 wide). Older page tests open Cast as a person would (`openCast()` in `prelude.js`).

## 2026-12-26 · Per-scene letting go measured, and left out (B5)
- Measured on a story of 60 chapters × 20 scenes × about 1,500 words: letting go of each scene's text on its own would save at most 0.2 MB of the page's 9.9 MB of JavaScript memory (2%), and 0.2 of about 181 MB for the whole tab, because the saved copy of each chapter's text file holds the same words. Not worth the risk to the words, so the per-chapter letting go stays as it is. Numbers in `features/memory-and-loading.md`.

## 2026-12-26 · Stored field names in one place (A3)
- The names of the stored story's fields are constants in `scriptorium.fields` (`StoryFields`, `MetaFields`, `ChapterFields`, `DetailFields`, `SceneFields`, `CharacterFields`, `PositionFields`, `SaveMarks`, `CardFields`), for every layer and the add-ons. The layout guard fails when one is written as plain text elsewhere; the few kept as text are in `src/test/resources/field-names-kept.txt`, each with its reason.
- Proof that nothing changed: the old and the new server answered the same 985 requests of the server checks with the same answers and wrote the same files (the only differences were also there between two runs of the old code: random ids, lists ordered by time, key order).
- `restructure/measure.py` finds the invented story in `src/test/checks/` (it looked in `tests/`). The before/after table is in `restructure/progress.md`.

## 2026-12-26 · The server checks in Java (A1)
- The 34 server groups are Java now (`src/test/java/scriptorium/ServerTests.java`, run by `src/test/run.sh server`), 732 checks where Python had 731. The Python ones are in `archive/deprecated-python-based/`, not kept up to date (run once from there: 730 of 731, the one failure being a check that looks for the README's old command).
- `src/test/run.sh server` takes 2 min 20 s where Python took 3 min 49 s on the same machine: the group that mostly waits (`restore_repair`) runs beside the others. Table and details in `restructure/server-tests-in-java.md`.
- `src/test/run.sh` forms: everything, `java`, `server [group …]`, `--changed`, `--files a b …`, `--list --files a b …`, `--make-map [--partial | --check]`. GitHub's runs still keep `api-failed.txt` and name the failed groups.

## 2026-12-26 · Slow requests in the log (A2)
- **A request that takes longer than `slowRequestMs`** (server.json, 1000 milliseconds unless the owner changes it in `user-data/.settings/configs/server.json`; `0` switches it off) writes one line to the log file, as `Slow: GET /api/stories 1532 ms (200)`. It is timed from its arrival to the end of its answer, refused and failed requests too. The terminal stays as it was; the line never holds the query, a body or the secret link. A wrong value is named and 1000 used (`web/RequestExecutor.SlowRequests`, `config/Config`).
- Checks: Java group `slow_requests` (a clock of its own, no waits).

## 2026-12-25 · Edits a closed window left
- **Close a window with unsaved edits, and the story offers them back** the next time it opens: *Bring them back* (with every Undo step), *Not now* (asked again in the next window) or *Throw away…*. They were always on the server; no page showed them. Not offered: what a window still open holds, someone else's in a shared folder, or edits from before a restore. Nothing is deleted without being asked (`js/saving/left-behind.js`).
- `POST /api/stories/<story>/drafts/<id>/take` gives the draft a new id; a window that still had the old one is told it is gone and sends its edits again as its own, so two windows never write into one draft.
- Checks: server group `drafts`, page check `left1` (six pages), page logic `left_logic`.

## 2026-12-25 · A story on a phone
- In a window 640 or less wide, the **details panel, Cast, Scene settings and the writing desk's notes lie over the view** instead of squeezing it, and Cast, Formatting and Scene settings start folded. The chart's buttons, the error box and the details panel no longer run out of the window; the writing desk showed one letter to a line and can now be read and written in (`css/narrow.css`, `core/state.js`, the writing desk's own CSS).
- The **table** slides sideways instead of breaking its words letter by letter, and the **map**'s panel (layers, places, journeys) sits under the map instead of out of sight beside it.
- **Windows on GitHub:** a failed Java check is now named on the run's page, as failed server checks were. One run failed there and the next passed with the same Java code; the likely cause, a scratch file Windows still held when the check deleted it, is now tried again for up to 5 seconds (`AppFolder.delete`). Not proved: that run named no check.
- **The test maps were traced whole** for the first time on a Mac (`--make-map`), so `--changed` knows from a real run which checks use a file.
- A **passing notice** has the width of the window instead of half of it.
- Checks: `narrow1` runs in a window of 375 by 812 (`SIZE` in `page_test.py`).

## 2026-12-25 · Fourteen more things from Pixel Studios
- **⌘K goes to anything** (Ctrl+K on Windows), on every page: pages, stories, chapters, scenes, characters, belongings, locations, settings, the guide's parts and commands, with their keys. It reads the same lists as the menus and leaves out what can't be done now (`js/shell/quick-open.js`, `views/quick-open-story.js`).
- **Sort** on Home, in the cast list and in the table; **Contents** menus say which parts a card shows; **Site Settings ▸ Page menus** turns each of their options on or off.
- **Filters and order are in the address**, so a copied link or a reload shows the same.
- **Long lists show 10 rows** and scroll; **drop-downs with more than 12 choices have a search box**.
- **The error box**: a red box for failures, with *Copy full error*, and a notice while Scriptorium isn't answering.
- **The guide is in the app**, at `/guide`. **Skip to the page** is the first stop of Tab; windows and tabs are named.
- **Back up everything** and read a backup back, in Site Settings ▸ Storage.
- **Developer tools** in Site Settings: name an element, copy the page's state, show errors on screen.
- **Maps, Connections, the scene board and the writing desk start on their own** (`start.sh` in each add-on's folder). The **test maps** are traced by running the checks.
- Fixed while testing them on a Mac: a page opened before a restart says so instead of "forbidden"; the writing desk on its own no longer reloads without end in a story with no scenes; a repeated error keeps its request in *Copy full error*; a story card without its cover is really shorter; a page closed before its answer is no longer logged as an error; a long drop-down half out of sight stays open; a list that shrinks to 10 rows is no longer cut.
- Checks: `quick1`, `quick2`, `alone2`, page logic `quick_logic`; the page runner gives the page the keyboard's focus and always collects a script's checks (`alone1` handed none over).

## 2026-12-25 · Fixes after testing items 11 to 15 on a Mac
- **The request limit never costs unsaved edits.** Over the limit, a reloaded story opened without them; a page is now always given its draft back.
- Requests without the secret link have a number of their own, so they can't use up the owner's.
- Home, the feature flags and the map's symbols wait and ask again too when the limit is reached (`js/shell/ask-again.js`).
- `logLevel` in `server.json` works (debug, info, warn, error).
- Pictures, clips and icons are asked for each time (304 when unchanged), so an update shows at once, not after up to an hour. Part of a clip is only sent when the browser holds the current one (`If-Range`).
- Settings JSON that a Windows editor saved with a mark in front is read.
- Checks: server group `limit`; more in `etag`, `ratelimit` and `configs`.

## 2026-12-25 · Fixes for the checks on GitHub
- **Windows:** `find-java.bat` never learned javac's version (its question to javac was written wrongly), so a Java that is too old would have been taken. The start check reads the chart's page (the bare story address now only leads on to it), looks for keys the server writes, and fails if javac could not be asked. Not seen on a real Windows until GitHub's next run.
- `shell1`: Search gets the time it needs on a slow computer.

## 2026-12-25 · Names on hover, a freeze fixed, and calmer tool bars
- **Point at a button or a symbol and it says its name and what it does**, in the site's own label, as in Pixel Studios. On or off in Site Settings ▸ Appearance ▸ *Names on hover*, or with ⇧⌘L.
- **Fixed: dragging scenes on the board could seem to freeze it.** When the board was drawn again during a drag (a text that finished loading, Undo, a merge), the held card was thrown away and its copy, the line and the closed hand stayed on the screen. The board now waits until you let go, wherever the pointer is by then; Esc gives a drag up; held at an edge, the board goes on scrolling.
- **Fixed: on Connections a card's menu stayed behind** when the card was dragged. Every menu now stays with what it belongs to, also when the page scrolls.
- **Cast and Scene settings have a symbol to fold them** to a strip; the chart's **Locations** column has one too, and then shows initials.
- **The map desk has one bar.** *Shape ▾* holds rectangle, rounded box, ellipse and coast; *Line ▾* straight, freehand, river or road; *Colours ▾* the fill, terrains, line, width and kind; *This map ▾* its name, pictures of it and removing it. What can be done to picked shapes comes up under the board only while something is picked. Undo works with Colours open.
- **Connections:** one *＋ Add ▾* with a box to find someone, in place of three lists. Filters is hidden where it changes nothing (there, and on the map outside Journeys).
- **The formatting tools say their names** (Highlight, Clear, Dialogue, Side note, Callback, Remove link, Mark appearances); only B, I, U and S stand alone. *Pin* and *Move* are words on the map's Places.
- Search is the last button of the top bar.
- Checks: `ui25`; `maps1`, `maps5`, `maps7`, `dec24_maps1` follow the new bar.

## 2026-12-25 · Site Settings is a page of its own (pages and APIs, the last step)
- **`/settings`**, with the open category in its address, in place of a window over every page. *← Back to your story* (or the browser's Back) returns to the same place, with your unsaved edits and Undo; closing the tab there while a story has unsaved edits asks first.
- What you choose counts the moment you are back. A feature flag needs no "Reload now" any more: the story's page is made anew.
- Old links with `?popup=settings.…` go on to it. The read-only copy, which has no server, still opens it as a window.
- A story's pages no longer hold the code of the shortcuts' keys and the feature flags.
- Checks: `shell1`, `shell2`, `help1`–`help3`, `theme1`, `autosave1`, server group `pages`.

## 2026-12-25 · "?" buttons, text boxes, your own shortcuts, feature flags, and a new look for every page
- **Instructions are behind a "?"**, one button for the whole site, as in Pixel Studios: point at it, or click it to keep it open. Every view, window and empty page has one; the old ? buttons are gone. They can be hidden (Site Settings ▸ Appearance, or ⇧⌘K). Warnings and errors still stand on the page.
- **Text boxes in four styles** (Site Settings ▸ Appearance): Quiet mix, Classic, Plain until hover, Side bar.
- **Shortcuts can be changed** (Site Settings ▸ Shortcuts): add keys, take them away, go back to the first ones. A key that is taken says by what. Hover texts and hints follow.
- **Feature flags** (Site Settings ▸ Feature flags): a switch for each add-on. Off means gone from the page and not answered by the server; the story keeps what was written with it. Kept in `.settings/feature-flags.json` in the stories folder.
- **The look:** one set of colours for Home and the stories; story cards with a cover of their own; a top bar with Search and File as symbols, Filters (with how many are on) and the order of the scenes; the chart fills the window and writes chapter names straight when there is room; calmer scene cards; coloured links and labels on Connections; the table shows people as chips by location, and a click opens the chapter; the writing desk is a sheet of paper; clearer windows and empty pages.
- **Moved:** *Elements* is a small caption in the left menu, above Saved and Settings, and its menu opens beside it (so it is there on the writing desk too). Filters is a button in the top bar (it was a strip under it). The order button is there for the scene board too, which no longer has its own.
- Checks: Java group `flags`, server group `flags`, page checks `help1`–`help3`.

## 2026-12-25 · A save is one request, an address for everything, and the old code gone (pages and APIs, step 5)
- **Save sends one small request**: the server has your edits already, so it writes the files that changed and nothing else (it was one request for each file). Merging with someone else's save is as it was.
- **`/api/call`, `/api/library`, `/api/versions/` and `/api/version/` are gone.** Files, lost saves, who else is here, backups, new, rename, copy and delete have addresses of their own under `/api/stories/…`: the [plan](plan-2026-12-25-pages-and-apis.md) has them all.
- **Safer:** a window opened before a restore can't save over the restored story, even with edits it made afterwards. The words of a scene someone else added to a chapter you were editing can't be dropped by your save.
- **Taken out:** what was left of the Mac app and the website in the pages (their folders and Google Drive window on Home, sign-ins, messages to the Mac app), and the 24 page scripts that only the Mac app could run.
- Checks: server group `window`; the page checks for merging now have a real second writer.

## 2026-12-25 · Each view of a story is a page of its own (pages and APIs, step 4)
- `/story/<name>/chart`, `scenes`, `connections`, `table`, `writing`, `map`: each page loads only its own view's code. `/story/<name>` goes on to the view chosen in Site Settings, and old `?view=` links to that view's page.
- The open details panel, filters, zoom and order go along, as unsaved edits and Undo do. Undoing something another page shows goes there first and says so; the next press undoes it.
- The writing desk with nothing to write (no scenes, a text that can't be read) goes to the chart, which says why. With "Show entire script" on and one text damaged, it opens the scene on its own instead of nothing.
- An add-on says which view it is about in `addon.json` (`view`). The read-only copy stays one file with every view.
- Checks: `pages1.js` (12 pages in a row) and server group `pages`; 16 page scripts are now in parts, one for each page (`// ==== next page`, see `src/test/checks/README.md`).

## 2026-12-25 · Unsaved edits and Undo go from page to page (pages and APIs, step 4, first part)
- **Reload a story, or open another page of it in the same tab, and your unsaved edits are still there**, with every Undo and Redo step, past the last save too. Each step is sent to the server a moment after you make it (`static/page/js/saving/draft.js`).
- Save is as it was. If someone else saved the same part meanwhile, the save merges it, as before. *Don't Save* throws the draft away. A copied tab gets a draft of its own.
- The first save no longer adds an empty Undo step (it gives the story its hidden id), nor does a file whose fields are only in another order.
- Checks: `draft_page1.js` (seven pages in a row), `draft_page2.js` (a story still in one file), 4 more in server group `drafts`.

## 2026-12-25 · Drafts, Undo and changing a story by its addresses (pages and APIs, step 3)
- **The server can now keep what is not saved yet**, with every Undo step, under `/api/stories/<story>/drafts/…`. It outlives a restart and going from page to page. Nothing on screen has changed: the pages start using it as they are split.
- **Save is still the only thing that changes the story.** It reads the story again, merges in what others changed, checks it, and writes only the files that changed, with the turn, history and backups there were. What two writers both changed is asked, and nothing is written until it is settled.
- **An address changes each thing:** add, change or take away a chapter, scene, character, belonging, location, position, storyline, relationship, callback or arc. A new name is changed everywhere; a chapter that goes takes its positions and callbacks along and its arcs shrink. What a story can't keep is refused, never dropped in silence.
- Checks: server group `drafts`.

## 2026-12-25 · The saving rules in Java (pages and APIs, step 2)
- **Java can now check a story, split it into its small files, keep its paragraphs' ids and merge two writers' changes**, exactly as the page does. The page still does the saving; the next step moves it to the server.
- **The reading addresses use the checking:** a story written by hand, by an agent or by an older version is told with everything the page fills in, one that can't be opened says why, and what is past a limit is listed (`leftOut`).
- Checks: Java group `story_rules` (106 kept cases of what the page's rules answer), server group `rules` (the kept cases are still what the page answers), 6 more in `read_api`.

## 2026-12-25 · Reading a story by its addresses (pages and APIs, step 1)
- **An address for each thing in a story**, under `/api/stories/<story>/`: chapters, scenes, characters, belongings, locations, positions, connections, storylines, maps, settings, history and backups. Nothing on screen has changed: the page starts using them as it is split into pages. The [plan](plan-2026-12-25-pages-and-apis.md) has the steps and every address.
- Reading only, whichever layout the story is kept in, and nothing on disk changes. A damaged file is said to be damaged, never told as empty.
- Without the secret, an `/api/` address now answers 401 in JSON (it answered with a web page).
- Checks: server group `read_api`, page check `api_read1` (each answer compared with what the page itself has, before and after a save).

## 2026-12-24 · A left menu, Site Settings, and an address for every place
Laid out like Pixel Studios, on the Home page and in every story.
- **Left menu:** Home (your stories), then the views as a picture above a name: Chart, Scenes, Connections, Table, Writing, Map. **Saved** and **Settings** are at the bottom; Saved is a small cloud that turns into the word *Save* while something is not saved. The View menu, the ‹ Stories button and the *Legend and help* strip are gone (**?** in the top bar and Settings open the help).
- **Site Settings** (Settings, or ⌥,): light or dark (moved from View), Autosave (moved from File), and new: the view a story opens on, the threads behind the cards, where stories are kept, the add-ons installed, every shortcut, and a search box. Light or dark is now one choice for every page, no longer one per story.
- **Addresses:** the view, the open character, chapter or location and its column, the scene on the writing desk and any open window are in the address, so a reload, a bookmark or a copied link comes back to them.
- **Home page:** *Take the tour →* opens the intro page.
- Small ones: the question about unsaved changes has its margins; the details panel gives way in a narrow window.

## 2026-12-24 · The failing GitHub runs, mended
- **Java on Windows:** `run.sh` needed `shasum`, which Git's bash there does not have; it now uses `sha256sum` when there is none (some Linuxes too). New check in `run_script`.
- **Starting on Windows:** GitHub's start check stopped when it looked before the app had said anything; it now waits. The app itself was not at fault.
- **Page checks on Linux:** the shortcuts check expected a Mac's ⌥ on every computer, while the page rightly says Alt elsewhere. It now runs as a Mac, and two new ones run as Linux and as Windows (`PLATFORM` in `page_test.py`).

## 2026-12-24 · Restore a previous version, in the browser
- **File ▸ Restore a Previous Version…** in the page on the local server (before, only the Mac app had it). The list shows each backup's date, chapters, characters and words, newest first, for both kinds (folder copies and whole-story files).
- **Safe:** the restore takes the story's save turn, copies the backup into `.restoring` and checks it, keeps the current story as `-before-restore`, then swaps the files with a list of what moved (`.restoring-old`). Any failure puts the story back byte for byte. Renaming to `.restoring-done` is the point of no return; the next start finishes it or puts it back, whichever applies.
- **No lost saves:** the restored files are recorded as new versions, so the History and lost-save checks don't bring the replaced saves back.
- **A second window can't save over it:** each restore leaves a mark (`.restored`); a save from a page opened before it is refused with the reason.
- **Found in the review before merging:** when the swap and the putting back both fail, the message now says so and where the files are (it said the story was put back).
- Checks: server groups `restore` and `restore_repair` (they fail on the old code: the ops don't exist), browser checks `restore_web1–3`.

## 2026-12-24 · Tests on GitHub as in Pixel Studios
- **Every fifth pull request** (#5, #10, #15, …) runs the whole suite on GitHub. Every other one runs the Java groups and only the server and page checks the test maps give its changed files; a file the maps don't know still runs everything.
- **Later pushes** to a pull request rerun what failed last time plus what changed since, from the record the last run kept.
- **New checks on GitHub:** the page's script must parse (`src/test/check-pages.sh`), and files the test maps don't know are listed as warnings (`src/test/checks/map_check.py`). Failed groups and tests show on the run's page, on Linux and on Windows. The README has the tests badge.
- **On your computer:** `src/test/run.sh --list --files a b …` says what those files would run, and `--files` runs it.

## 2026-12-24 · A port of its own
- Scriptorium listens on **7466** (was 8766, which Pixel Studios also uses; whichever started second got a random port). It is still `port` in `settings.txt`, and any free port is used if it is busy. A browser keeps the light or dark choice, autosave and each story's view settings per address, so they are chosen again once.

## 2026-12-24 · Scriptorium on Windows
- **Start it** with `start.bat` (a double-click) or `run.bat` with run.sh's options. They find a Java 21 or newer, or say how to install it, and build only when the code changed.
- **The same app:** the browser opens by itself, saves carry your Windows name, and the pages say Ctrl, Alt, Recycle Bin and File Explorer. What you wrote is never changed.
- **Deleting** goes to the Recycle Bin. If the bin can't take a story, it is kept in `deleted-stories/` beside the stories.
- **Safe files:** Windows' folder shortcuts (junctions) are refused as symbolic links are; before, clearing old copies there could have emptied a folder outside the story. A file held for a moment by a virus scanner or OneDrive is tried again for two seconds, and then the message says so.
- **Names:** a story titled Con, Aux or Com1 gets a folder Windows takes (`con-story`), on a Mac too, so it can move there later.
- Built on a Mac and checked there; a GitHub check runs it on a real Windows at the next push. **Not yet seen on a real Windows.** Java 45 of 45, server 281 of 281, page 672 of 672.

## 2026-12-24 · The whole app reviewed, and what was found fixed
- **Shortcuts that work:** the buttons, menus and the guide showed the old Mac app's keys. They now show the ones that work in a browser: ⌥E Edit, ⌥J Scene Board, ⌥T Table, ⌥W Writing Desk, ⌥F Focus, ⌥B black out, ⌥H hide, and new, ⌥+ ⌥− ⌥0 to zoom (Alt on other keyboards). In a text box ⌥E types é again.
- **Nothing lost:** undoing a second deletion of an item brings back its text too; removing a chapter keeps names and carried belongings right; a scene moved to another chapter keeps the ages given in it.
- **Maps:** a double-click ends a coast or a river; a long freehand line keeps its whole way; a picture to trace stays with its map, and its see-through parts are white; a new map shows whole, with its side panel; pointing at a river no longer fills it with grey.
- **Filters:** a filter for a storyline or a group that is gone no longer empties the chart.
- **Look:** the top bar goes on to a second line in a narrow window, so View is always there; the chart's Editing strip shows only on the chart; the lines in the menus are lines again.
- **Saving:** a change made after a failed save waits for Save.
- **Server:** a request too large gets an answer; a wrong `--port` is explained in a line; a rename is no longer shown as someone's save.
- The full list, with what was left: [log/code-review-2026-12-24.md](log/code-review-2026-12-24.md). Java 16 of 16, server 268 of 268, page 672 of 672.

## 2026-12-23 · Platform-wide bug fixes, and a test for each
- Fixed (PR #2): an add-on page part that mentions `__DATA__` or `__SERVER__` no longer stops the app starting (it is left out with a note); reads through a shortcut folder are refused; History sorts versions by their UTC name, not the page's zoneless local time; a too-big byte range answers 416; Rename/Duplicate refused by the server now says so; the guide's table converter no longer crashes on a lone `|`; the page-check runner no longer hides a script's real error when the page also moved; CI also runs the Java groups.
- Following Pixel Studios' rule that every fix has a test that fails on the old code: new checks for the placeholder add-on (a `bad-marker` fixture; on the old code the server did not start) and for the oversized range. Not yet covered by a test: the History ordering and the guide's table converter.

## 2026-12-16 · The Java app is the main app
- The app moved out of `web-java/` into the Scriptorium folder itself, as in Pixel Studios: `./run.sh` is run from there. The Mac app and the Python website are in `archive/` (frozen).
- `docs/` holds the guide (`docs/guide/`, split out of the README, which is now a short front page) and the creation notes (`docs/creation-context/`, was `handover/`).
- No behaviour changed (Java 16/16, server 257/257, page 612/612).

## Step 1 · Skeleton: the Java server, the secret link, the stories screen
*2026-12-09*

- A new folder, `web-java/`, laid out like Pixel Studios: `src/main/java/scriptorium/` (the server), `static/` (the pages), `defaults/`, `user-additional-features/`, `user-data/` (your stories, not in git), `tests/`, `run.sh` and `start.command`.
- The page, the stories screen and the website pages are copied from `web/` **with their git history** (both copies trace back to the first commits; `web/` is unchanged).
- A Java 21 server with no libraries: it answers only this Mac (`127.0.0.1`, and only the names `scriptorium.localhost`, `localhost`, `127.0.0.1`; a page from another site is refused), and only a browser that opened the link it prints (a secret, kept as an HttpOnly cookie). It puts the story page together from its parts when it starts, and serves the stories screen (with the guide for AI agents) and the icons.
- `settings.txt` (made from the template the first time): the port and the website's addresses; lines it cannot use are named when it starts.
- Tests: `tests/api_test.py` (24 checks: the secret, host names, headers, icons, settings, the page's parts, the rules' limits, and that nothing points into `web/` or `mac-app/`), with `--changed` and `tests/test-map.json`.

## Step 2 · The stories library
*2026-12-09*

- The stories screen lists your stories from `user-data/` (one folder each, any letters in the name; a folder starting with a dot is left alone), the one changed last first. Each card comes from the story's small `card.json` (title and number of chapters), so the screen never opens a story to list it; a missing, damaged or copied-in card is made again.
- **New story** (empty, or with the example's names), **Rename** (the folder keeps its name; the old title is kept as a version and the new one logged as built on it, so it is never found as a lost save; an older single-file story is kept whole first), **Duplicate** ("… copy", with every piece and picture; refused while the story's folder holds a shortcut), **Delete** (to the Mac's Trash, never gone for good).
- An older single story kept directly in `user-data/` gets a folder of its own when the server starts.
- In Java: `Library` (the stories), `Versions` (every saved version kept, lost saves found), `Disk` (writes that are whole or nothing and never follow a shortcut).
- Tests: 30 new checks (`library` group), on a scratch folder with a stand-in Trash; 54 in all.

## Steps 3–4 · The story page and saving
*2026-12-09*

- A story opens in the page (`/story/<folder>`): a story kept in pieces (layout 4) comes as its files and their stamps, its texts read when they are needed; an older layout comes whole, and the page upgrades it and splits it into pieces at its first save (keeping the old file as a `before-split` backup). The page checks the story itself, as in the Mac app.
- **Saving, file by file** (`/api/call`): a save takes the story's turn (the `.saving` lock: one at a time; one that lapses is taken over, and its owner learns it lost its turn), each file is checked against the stamp and fingerprint it was read with (a change made elsewhere comes back to be merged), every saved version is kept with the versions it was built on, and the card is updated. Also the older one-request save (`/api/save`).
- **Nothing is lost:** lost saves (two at the same moment) and syncing services' conflicted copies are found and offered back; History lists every kept version (`/api/versions`, `/api/version`); folder backups (newest 60; one that fails part way is taken away).
- Presence (who else has the story open), agent suggestions (listed and read), pictures (`/api/image`, `/img/…`), and the viewable copy (`/api/viewable`).
- Never through a shortcut: a save, a copy and presence refuse or skip one in a story's folder; a temporary file is made afresh.
- The writer's name saved with each change is the Mac user's (as the Mac shows it).
- Tests: the local server's own scenario (**86 checks**, the same the Python server passes) runs against the Java server, plus 13 edge cases (shortcuts, "<" in a story, sizes in bytes, damaged versions, a failing backup, the lock): **153 in all**. One bug found and fixed on the way: a folder that couldn't be read was copied as empty into a backup.

## Step 5 · The page checks in Chrome, and the command line
*2026-12-09*

- The page's own checks (the Mac app's 56 tests, with their scripts) now run against the Java server: each starts the server on a scratch copy of the test story, opens the page in a headless Chrome (`tests/browser-run.js`, the secret link first), runs its scripts and checks what they report and what is on disk. **41 tests run here**; the 15 that test the Mac app's own window, menus and folders are left to the Mac app's checks. Two needed a copy that knows this host: the read counter watches the page's requests to `/api/call`, and pictures come from `/img/…`. The rest pass unchanged. (`tests/page_test.py`, with `--changed` and `tests/page-map.json`.)
- The command line: `./run.sh --list` and `./run.sh --viewable DIR [--story NAME]` (a story kept in pieces goes into its copy whole). Checked by a new `cli` group.
- The checks can name the writer (`SCRIPTORIUM_WRITER=Tester`, as the Mac app's test mode does); otherwise it is the Mac user's name.

## Step 6 · The website's pages
*2026-12-09*

- The Java server also serves the website's pages, at the same clean addresses as the web version: the front page (`/homepage`, and `/homepage/<section>`: the same page, kept out of search, scrolled to that section), the privacy page (`/privacy`, `/privacy/<section>`), the import guide (`/import`, with the guide for AI agents shown as a page, and `/AI-IMPORT-SKILL.md` as a file), the 404 page, the front page's pictures and clips. An address with `.html` or a closing slash goes to the clean one; *Open Scriptorium* (`/choose-story`) goes to the stories screen.
- They need no secret (nothing private is in them); everything else still does. `/` stays the stories screen, and without the secret it says how to get in, with a link to the front page.
- `/config.js` is written from `settings.txt` when the server starts (the feedback form, the contact address, Google's addresses), as the web build writes it.
- In Java: `Site` (the pages put together once at start, the little Markdown of the guide turned into HTML).
- Tests: a `website` group (18 checks, the web version's own checks of its pages, asked over HTTP).

## Step 7 · The add-on loader
*2026-12-09*

- Add-ons, as in Pixel Studios: one folder each, directly in `user-additional-features/`, read when the server starts (take one out or put it back, then restart). Everything of an add-on is in its folder: `addon.json`, its page parts, its Java (built with the app by `run.sh`), its README. See `user-additional-features/README.md`.
- The page is one script, so the server puts each installed add-on's parts into it where the page marks their place (`<!--#addon <id> js|css|html-->`; one place of each kind for the seven planned add-ons), and tells the page which are here (`ADDONS`). A place that needs a missing add-on says **"… cannot connect. Contact the app administrator to get it."** (`needAddon(id)`).
- An add-on's Java answers its own addresses and its own save-time requests, and is started with the app.
- `tools/addon-uses.js` (Node's own parser, nothing to install): before a feature moves into an add-on, lists the names its parts declare and every place the rest of the page uses them, so none is missed.
- Tests: an `addons` group (10 checks) with a small test add-on (`tests/fixtures/addons/`): present, absent, too deep, a bad `addon.json`. 187 server checks and 375 page checks pass.

## Step 8 · The scene board becomes an add-on
*2026-12-09*

- The scene board (View ▸ Scene Board, ⌥J, the Scenes button) is now the add-on `user-additional-features/scene-board/`: its script (moved with its git history) and its look (37 style rules). The scene helpers every view uses (`planTab`, `sceneSnippet`, `openChapterScene`) stay in the core (`static/page/js/37-scene-helpers.js`); the connections page's zoom keeps its shared styles.
- Without it: View ▸ Scene Board, ⌥J and the Scenes button say *"The scene board cannot connect. Contact the app administrator to get it."*, the chart stays, and saving and everything else work; the stories are unchanged.
- Every place the core used the board now asks first (`tools/addon-uses.js` listed them: 6).
- Tests: a page test with the board taken out (6 checks, shown to fail with it installed), and a server check that the real add-on is in the page.

## Step 9 · The connections page becomes an add-on
*2026-12-09*

- The Relationships page (View ▸ Connections, the Relationships button) is now the add-on `user-additional-features/connections/`: its script and its look. The core keeps `relEnt` / `relHas` (search uses them) and the view switch `setRel`, which asks first; the rest of that part (the views, the table, zoom, theme, the menus) is now `static/page/js/38-views-and-menus.js` (renamed with its history).
- Without it: the Relationships button and View ▸ Connections say *"The connections page cannot connect. Contact the app administrator to get it."*; the links stay in the story.
- Tests: a page test with it taken out (7 checks, shown to fail with it installed) and a server check that it is in the page.

## Step 10 · The writing desk becomes an add-on
*2026-12-09*

- The writing desk (View ▸ Writing Desk, ⌥W, ✎ Write, the entire script) is now the add-on `user-additional-features/writing-desk/`: its code (364 lines from the view-addresses part, `wrUpdate`, and the wiring of its own buttons and keys) and its look (57 style lines). The core keeps `WR` (null when the desk is closed), the views' addresses, the menus, the shared `pinchZoom`, and the desk's markup, hidden.
- Without it: View ▸ Writing Desk, ⌥W, ✎ Write and `?view=writing` say *"The writing desk cannot connect. Contact the app administrator to get it."*; scenes are still written in the details panel.
- Found on the way: the desk's button wiring read its functions when the page loads, so without the add-on the page would not have opened at all; that wiring now lives in the add-on.
- Tests: a page test with it taken out (7 checks, shown to fail with it installed) and a server check that it is in the page.

## Step 11 · Storylines become an add-on
*2026-12-09*

- Storylines (Elements ▸ Storylines…, a scene's storyline chips and ＋, Filters ▸ Storylines) are now the add-on `user-additional-features/storylines/`: the Storylines window and the scene's storyline picker. The core keeps showing a scene's storylines (read-only) and keeps them in the story: saving, merging, exports and search are unchanged.
- Without it: the menu entry and the chips say *"Storylines cannot connect. Contact the app administrator to get it."*, Filters has no storyline section, and a storyline filter set earlier is not used (it could not be switched off).
- Tests: a page test with it taken out (7 checks, 4 shown to fail with it installed; the other 3 check that the story keeps its storylines either way), the storylines still on disk after a save, and a server check that it is in the page.

## Step 12 · Pictures become an add-on, with a server part
*2026-12-09*

- Pictures are now the add-on `user-additional-features/pictures/`: the Pictures tab, adding pictures and the lightbox (page), and the first add-on **server part**, `server/PicturesAddOn.java` (built with the app): `GET /img/<story>/<file>` and `POST /api/image/<story>` moved out of the core's `App` and `Store`.
- Without it: an item's Pictures tab says *"Pictures cannot connect. Contact the app administrator to get it."*, and the server answers no picture address; the pictures stay in each story's `images/` folder and their captions in the story.
- Tests: a page test with it taken out (6 checks, 5 shown to fail with it installed), and server checks with it (takes and sends a picture) and without it (neither, nothing deleted).

## Step 13 · AI agents become an add-on
*2026-12-09*

- The AI agents features are now the add-on `user-additional-features/ai-agents/`: the agent suggestions inbox (File ▸ Import ▸ Import Agent Suggestions…, from the suggestions part; reviewing changes, History, undo and redo stay in the core), and `server/AiAgentsAddOn.java`, the `suggestions` and `suggestion` requests moved out of `Store`. Legend and help ▸ For AI agents and the stories screen's Import a story… are its places too.
- The stories screen is now told which add-ons are installed (`window.__ADDONS`), so its places can ask too.
- Without it: those places say *"AI agents cannot connect. Contact the app administrator to get it."*, and the server answers no suggestion request; `agent-suggestions/` and the stories are untouched. The website's `/import` page stays (it is the website's).
- Tests: a page test with it taken out (6 checks, 5 shown to fail with it installed), one on the stories screen (Import a story…), and server checks.

## Step 14 · The timeline chart becomes an add-on
*2026-12-09*

- The chart itself is now the add-on `user-additional-features/timeline-chart/`: drawing it (`renderChart`, stickiness, the empty-chart messages) and everything the pointer does on it (placing people, marks, fanned-out cells, dragging chapters, scene columns and edges, tooltips): 766 lines, and its arcs' and dimming styles.
- The core keeps the chart's place (its elements, tools and layout), its geometry and "who is where" data (the Table view uses it), the icons, and small fronts the rest of the page calls (`render`, `applySticky`, `applyFocus`, `moveGhost`, `moveHighlights`), which pass to the add-on when it is installed.
- Without it: the chart's place says *"The timeline chart cannot connect. Contact the app administrator to get it."*, with where to look instead (the Table view, the details panel); the page opens and everything else works.
- Tests: a page test with it taken out (9 checks; the 4 about the chart shown to fail with it installed, the other 5 check the rest works either way), and a server check that it is in the page. **All seven planned add-ons are now in.**

## Step 15 · Wrap-up
*2026-12-09*

- The guide, the add-ons table, the plan's status and the top-level `Scriptorium/README.md` say what is in; the handover notes have a `web-java.md` (choices, how it is made, tests, bugs found, commits, what is open); the owner's preferences folder has the Java-without-libraries note and how to turn a feature into an add-on.
- Checked by hand on the final build: the stories screen, a story on the chart and on the writing desk (both add-ons), the website pages; no console errors.
- Final counts: **196 server checks** and **434 page checks** pass.

## Review fixes 1–14 (High and Medium)
*2026-12-09, from the review in the handover's `log/code-review-2026-12-09-web-java.md`*

- **1. Two windows' first saves keep both windows' work.** A save that says it is the page's first into pieces ("fresh"), on a story another window has split since, is refused with every file to merge (begin and the older one-request save); the page then merges theirs and saves file by file. Before, it cleared the other window's pieces.
- **2. A half-installed add-on is left out.** An add-on whose page part is missing, or whose Java isn't built, no longer counts as installed (its places say "cannot connect", and the server says why when it starts). Before, the page could fail to open.
- **3. The first save into pieces keeps the story whole first** (`-before-split` backup), for every older layout, not only the oldest.
- **4. Nothing is written through a shortcut folder:** rename, dropping a conflicted copy, and both picture addresses refuse a story whose folder holds a shortcut; making a folder refuses one that is a shortcut.
- **5. Rename, Duplicate and Delete take the story's turn**: while someone is saving they say who and wait; rename changes the title in exactly the bytes it read.
- **6. A story too large for the memory is answered, never left hanging** (507, and the server goes on); the memory ceiling is 768 MB (it was 192 MB, which ran out at about 20 MB of story).
- **7–13. The test runners:** both maps are looked up the same way (a file's own entry first, then the longest folder; `tests/testkit.py`), so a website page selects the website checks and an empty entry no longer crashes `page_test --changed`; each runner builds into its own folder, outside what the clean-up sweeps; a pass records the files as they were when the run began; a script error is reported whatever its words (only the browser's own words mean "the page changed"); a change to the test story or `run.sh` re-runs the page checks.
- **14. The guide** gives web-java's own commands and paths.
- Tests: a `review` group (12 checks) and a `runner` group (7) in `api_test.py`, a page test of two windows' first saves, and a runner check in `page_test.py`; each new check was run against the code before its fix, and failed there.

## Review fixes 15–35 (Low)
*2026-12-09, from the same review*

- **15. The checks never run git**: they read `.gitignore` to know what is kept out of it.
- **16. The JSON reader** takes only the digits 0–9 and `\u` with four hex digits (as the other versions do), answers "not JSON" instead of failing on a damaged number, and writes half of an emoji as an escape instead of "?".
- **17. A folder or writer named with `__DATA__`** no longer breaks the story page: the page is filled in one pass.
- **18–20. A broken add-on is left out, never the whole app:** a script part holding `</script` or `<!--`, a style part holding `</style` or with unbalanced braces, Java that doesn't build (each add-on is built on its own) or a server part that fails to start. Each is said when the server starts. A part listed twice goes in once.
- **21. Reading never follows a shortcut**: a story's file, a story folder or a set of suggestions that is a shortcut is not read.
- **22. "Who else has it open"** skips a file it can't read or remove, instead of failing for everyone.
- **24. Folder names are the same whatever the Mac's language** (with Turkish, "Istanbul" was spelled with a dotless i).
- **25. Titles cut at 120 characters keep whole characters** (an emoji was turned into "?").
- **26. The front page's clips play in Safari** (the server answers part requests).
- **27. A viewable copy made without an add-on** says so, instead of telling its reader to contact an administrator.
- **28–33. The test runners:** the five page tests that mentioned the Mac host run here too (54 of 65 page tests run on web-java); both maps cover what they missed; `run.sh` rebuilds when a source's content changes (not by file dates); clean-up happens whatever fails, and old scratch folders are removed even when a test left part of one unreadable; the checks use the port the server prints; `page_test.py` takes the story helpers from `storyfixtures.py` instead of a copy.
- **34–35. Tidying:** one rule for "has it changed", one for "a list or an empty one", Store's `ok()`/`no()` shared with the AI agents add-on, two unused functions removed; comments corrected; the writing desk's four menu rules moved into its add-on.
- **23 left as it is:** backups keep local-time names, as the Mac app and the Python server name theirs; people find them in Finder by the time on their clock. The three versions should change together if this ever changes.
- Tests: a `review2` group (20 checks) in `api_test.py`; each new check failed on the code before its fix (the test-runner fixes were checked against the old runners).

## The Mac app and web review's page fixes (2026-12-09 mac/web, all 43)
*2026-12-09*

- The story page here is an older, smaller copy of the website's, with some parts moved into add-ons. Every page change from the 43 fixes (91 of them) is carried over, into the add-on where that part now lives: a late first save merges against what the page opened with (#1), merge windows and undo keep the story as it is now (#2, #7), Apply refuses after the story changed (#5), moving a chapter keeps its arcs (#6), names like "constructor" save (#8), colours are checked (#10), a link and a scene move from the keyboard (#19), the suggestions list read aloud (#21), long links refused, Esc in Search, the desk closing without its chapter, long messages (#30, #33, #34, #36), names for screen readers (#37), and the rest.
- After a merge, open editing windows are drawn again; the Storylines window only when the Storylines add-on is in.
- `home.html`: messages read aloud, the import sentence.
- Tests: the website's 10 page tests for these fixes (28 checks), each failing on the page before (16 of its 23 checks failed there; where a fix was missing a script stopped early, so fewer checks ran). Page 484 + 28, server 238, all pass.
- Not here yet: the server-side fixes (the card's save time, shortcut checks in versions and backups, reserved folder names, the frame header and length checks, `--adopt` taking the turn); the Java server needs them written in Java.

## The Mac app and web review's server fixes, in Java (2026-12-09 mac/web)
*2026-12-09*

- **#16** The secret's cookie is named after the port (`tl<port>`), so a second server on another port no longer logs the first one's tabs out.
- **#22** A first save into pieces is refused while `data.json` can't be read for a moment beside the pieces' folders, instead of clearing them.
- **#23** History never lists or reads versions through a folder that is a shortcut; suggestions are never listed or read through a shortcut above their set.
- **#25** Starting a save no longer walks every old backup for shortcuts (a shortcut deep in a backup no longer stops saving); version folders are still checked.
- **#26** The whole-story backup before a first save into pieces, and the one before a rename, are named apart and trimmed to the newest 60.
- **#27** The older one-request save (`/api/save`) the page never used is gone.
- **#28** Pages may not be shown inside another site's frame (`X-Frame-Options`); a story this version can't read no longer stops the stories screen listing the others. (Bad request lengths and odd cookies were already answered here.)
- **#38** A story titled "Agent suggestions" gets a folder of its own, never the suggestions folder.
- **#39** The story's card keeps when it was last saved (`saved`); the stories screen shows that time and sorts by it.
- **#40** A set of suggestions over 60 MB is refused with a message, never handed back cut short.
- Not needed here: **#29** (`--adopt` is the Python server's), **#13** (History already lists an unreadable version).
- Tests: a `mac_web` group (9 checks) in `api_test.py`, and the `server` scenario brought in line with the Python server's (it saves file by file now); each new check failed on the code before (with only the cookie fix put back, so the others could be seen one by one). Server 250, page 512, all pass.

## Maps, step 1: the map desk (add-on)
*2026-12-09*

- **View ▸ Map**, a new add-on in `user-additional-features/maps/`, laid out like Pixel Studios' drawing desk.
  - The tools run along the top: Select, Fill, Ellipse, Rectangle, Rounded box, Freehand and Line, plus **Coast or region** (click point after point; close it on the first point, by double-clicking or with Enter), **River or road** (plain, river, road, path, border or wall, each with its usual colour and width) and **Label**.
  - Beside them: fill, line and width, quick terrain fills (sea, lake, grass, forest, desert, sand, snow, rock), undo and redo, and the picked shape's buttons (smaller, bigger, duplicate, back, forward, front, delete).
  - At the side: the layer you draw on (Water, Land, Terrain, Rivers and roads, Borders, Symbols, Labels, Pins), "Edit only this layer", and **Layers** (closed at first), where each layer is shown, dimmed or hidden and moved forward or back.
  - Drag a shape to move it, drag a picked line's points to reshape it (⌥-click removes one), double-click a label to change its words. The arrow keys nudge, Delete removes. ＋ New map…, ✎ rename and 🗑 remove (⌘Z brings it back). A **?** explains it.
- **Trace a picture**: a map drawn elsewhere lies faintly under the board, to draw over. Show it, set its strength, or take it away. A picture over 4000 pixels is made smaller when it is added (the owner's choice). It's kept in the story's `images/` (through the Pictures add-on), and a new map takes its shape.
- **How it's kept:** a map is shapes, not paint. Each shape's kind, points and colours go in a new story file, `index/maps.json` (allowed in `defaults/storage-rules.json`). It's saved, merged shape by shape, kept in History, and undone one change at a time. The core checks every map before drawing it (`validMaps` in `02-arcs.js`): colours must be `#rrggbb`, unknown shapes and repeated ids are left out, and a label's words stay words. So the maps stay in the story even with the add-on taken out.
- A story with no maps gets no `index/maps.json`, so opening and saving an older story changes nothing it didn't before. (The full run caught this: three older checks of which files a save writes.)
- **A general hook for views an add-on brings:** `addOnView({ key, name, addon, el, build, zoom, describe })` in `38-views-and-menus.js`. With it, the View menu, the address (`?view=map`), view switching, redrawing after undo or a merge, zoom, and undo's "show it first" know the add-on's view, without the core naming it (the owner's rule: everything of an add-on lives in the add-on).
- The owner's choices: **one pin per map** (for step 2), and **very large pictures made smaller**.
- Tests:
  - page: `maps1` (31 checks: every tool, layers, undo and redo, the address, the save on disk), `maps2` (a hand-written `index/maps.json` is checked), `maps3` (Trace a picture, 5000 × 2000 made 4000 × 1600), `noaddon_maps` (taken out: the maps stay);
  - server: a `maps` group (4 checks: the file is saved, sent to the page and kept in History; another `index/` name is still refused).
  - On the code before, every new check failed, except those that say what is true without the add-on.
  - Page 565 of 565 and server 254 of 254 pass.

## Maps, steps 2–6: places and pins, symbols, linked maps, journeys, export
*2026-12-09 (The owner: "do all steps first", before any commit)*

- **Places (step 2):** a Places tab lists the story's locations in folding groups (closed at first, with a count pinned), with a search box.
  - Drag a location onto the map to pin it, or press 📍 and click the map.
  - A location has **one pin on each map** (the owner's choice), kept as fractions of the map's size.
  - A pin carries its location's name, so renaming the location renames the pin.
  - Drag a pin to move it; click it to open the location's details. ✕ takes it off (⌘Z puts it back).
- **Symbols (step 3):** Symbols in the Map tab (closed at first) stamps symbols from packs in the add-on's `user-map-symbols/` folder. There's one `.json` file per pack, read each time the desk opens (`GET /api/maps/symbols`, the add-on's new server part `MapsAddOn.java`, never through a shortcut, 4 MB each at most).
  - The desk's own pack has 27 symbols: mountains, hills, volcano, cave, dunes, marsh, trees, forest, palm, village, town, city, temple, fort, castle, tower, well, waves, ship, bridge, lighthouse, compass, scale bar, battle, star.
  - Only plain shapes are taken from a pack, each attribute checked. Scripts, pictures, links, text, event handlers and `url(…)` are left out, and the core checks them again when the story is read (`mapSymEls`).
  - A pack that can't be read is named. Fill recolours a symbol's main colour.
  - **★ Your pieces:** pick shapes (⇧-click for several, which now also move, resize, duplicate and delete together), press ★, and stamp them on any map. They're kept in the story beside the maps (`mapPieces`).
- **Several maps (step 4):** a pin can open another map, such as a city on the world map opening the city's own. The pin is marked ▸, the map picker says which map a map is in, and **‹** goes back. Removing a map lets go of the pins that opened it.
- **Journeys (step 5):** a Journeys tab adds a chapter slider under the map (◀, ▶ play, ▶▏), following the chart's columns.
  - Every character the chart shows (its Filters, and who is shown or hidden in Cast) is a dot in their colour at their location's pin. Several at one place are spread round it.
  - Stepping on, they travel along a road or river drawn from one pin to the other (either way round), or straight when there is none.
- **Export (step 6):** **⬇ SVG** and **⬇ PNG** save the map as a picture: the layers shown now (a hidden one stays out) and the pins with their names, without the traced picture or anything of the desk. The PNG is twice the map's size, 8000 pixels at most.
- Undo says what it undoes for pins and pieces too ("Pinned “Wren harbour” on the map “World”", "Kept the piece “Gate” for maps").
- Tests:
  - page: `maps4` (Places, pins, a pin that opens a map), `maps5` (Symbols from the packs and a pack that tries a script, a link, an event and `url(…)`; your own pieces), `maps6` (Journeys: a dot travels along the bent road, Cast's hiding takes a dot away, play), `maps7` (export);
  - server: the `maps` group gains the packs (sent as they are; a pack that is a shortcut, or a file that is not a pack, left out; only with the secret).
  - On the code before, every new check failed, except those that say what is already true there.
  - Page 612 of 612 and server 257 of 257 pass.

## 2026-12-11: tidier code, first part (nothing looks or works differently)
- The page's script is now in folders by job (`static/page/js/`), its styles in `static/page/css/`, and the large add-on scripts are split too. The assembled page is the same as before, byte for byte but for two comments.
- New: `src/test/run.sh` runs every check; a layout check stops files growing too long again, and a read check fails if a request starts reading more files.

## 2026-12-11: tidier code, second part (the Java; nothing works differently)
- The server's code is in a folder per job (stories, saving, history, sharing, pages, website, add-ons), in small files; the add-ons' server code the same way.
- Starting is quicker: about a quarter of a second, from about half a second.

