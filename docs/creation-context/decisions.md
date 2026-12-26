# Decisions (the owner's, in date order)

Why Scriptorium is the way it is. Newest last. Quotes are his words.

## 2026-11-16 / 17: an app of his own
- Obsidian with the StoryLine plugin was "too heavy" for the one thing he needed. He wanted a timeline where each character is a coloured line, lines meet when people meet, and you can see where everyone is at any moment; editable "via the UI itself"; then "make this like a separate app … where I can edit properly". → A native Mac app (Swift + WKWebView), no server, no network.
- Redesign ("not easy to use"): rows = places, columns = chapters, straight lines, small marks, the chart starts empty.
- Safety: positions change **only with Edit on**; clicking a mark only selects; the one explicit delete is ⌥-click.
- Many features the same day: groups, filters, aliases, details panel with columns, side notes, pictures, rich text, pinch zoom, arcs, appearances, dialogue, search, story bible, scene board.

## 2026-11-18: Scriptorium, for any story, in every form
- Words: "episode" → **chapter**, "weapon" → **belonging**, "place" → **location** (data keys kept).
- **The app is story-agnostic**: the story's name and content live in the user's data, nothing about the novel in the code. Renamed to **Scriptorium**.
- A stories screen with one folder per story; restore a previous version only from the menu bar (can't be pressed by accident).
- **A browser version** and **a website** (static, free host, stories in a folder on the device or in Google Drive).
- **"Make sure all changes you make are to both the website and the app."** (standing rule)
- **"On this device, never access git unless explicitly asked to."** Commits are local only, never pushed.

## 2026-11-19 / 21
- Outside addresses and IDs **"read from a separate .txt file and not hardcoded in the code"** → `settings.txt`.
- **Save only when asked** (Save button); board cards show a few lines.

## 2026-11-22 / 24: built for several writers
- **Layout 4**: a story as small files, so people sharing a folder rarely touch the same file. Lazy loading planned in steps.
- Asked for a git-like save: when files differ, show a diff to choose from. Liked IntelliJ's merge → **texts stored as lines with ids** and a **three-pane line merge**; "i want a git like line-wise choice".
- "this still doesn't save us from … multiple people saving the file at the exact same time" → **saves take turns** and **every version is kept**, lost saves merged back.
- The separate *Changes* button made the top bar overflow at 1024 px → removed; the status itself opens the review.
- "test the mac app window by hand too"; "test the window close and quit questions by hand" → checks by hand are expected.

## 2026-11-26: AI, compare, presence, look
- **AI guide** for agents in the app and on the website; agents must keep the author's words **exactly**.
- Agents may also **build the plan** (characters, places, positions…) from the story; on any dispute they **ask and never change the story**; they **write only to `agent-suggestions`**, and **File ▸ Import Agent Suggestions…** shows git-like diffs to tick. Then: **"make sure the agent-suggestions are also divided on basis of stories"** → per-story folders.
- **Compare any two versions** and snapshots; **who else has the story open**.
- The local address became **`scriptorium.localhost`**.
- "Import a story" as a **simple link** next to Add/remove folder, not a card; front-page buttons back to **"Start writing"**; `/choose-story` (and then the app's stories screen) given the front page's look.
- **Light/dark choice in the browser** too (View ▸ Appearance). A switch on the website's own pages: **"cool, not required"**.
- **Autosave**, then as a choice of **2, 5 or 10 minutes**, with **a small warning when it fails**; **let go of texts unused for 10 minutes**.
- File menu **grouped into submenus** (Export, Import, Compile, Autosave), **All Stories removed**, in the menu bar and the browser.

## 2026-11-27
- Writing desk **Jump to…** folds by chapter, **all sections closed by default**; then **"by default all collapsible sections should be collapsed"** (details panel scenes and notes, the entire script).
- **View ▸ Appearance** as its own submenu.
- The preferences folder `app creation via claude` (`<workspace>/app creation via claude/`) was created, with a summary of this project in `projects/scriptorium/`.

## 2026-11-29
- **Whole-codebase review** (asked: "go through the entire codebase … basic design principles like reusability … no regressions … list all the changes"). Fixed the real bugs found (several could lose work), removed dead code, added shared helpers for repeated code; no file formats changed; 693 checks pass. The list of changes is in `Scriptorium/CHANGELOG.md` (2026-11-29); what was left out is in [later-and-suggestions.md](later-and-suggestions.md).
- **This handover folder**, first `Scriptorium/user-data/creation-context/` (now `Scriptorium/handover/`, in git since 2026-12-09), was asked for: "add everything we did why we did etc etc, entire context to this folder as an handover for future uses … a main readme … so that new chat doesnt need to read the entire folder", and kept up to date for the rest of the session like the preferences folder.
- **App and website share their code "only for now"** (2026-11-30). Asked whether he had said the web version and app should be completely independent: no such instruction was found (only "make sure all changes … both"); explained they already run independently but share source (template.html, home.html). His answer: **"keep it shared - only for now tho okay?"** → a possible split later is in [later-and-suggestions.md](later-and-suggestions.md).
- Second review: **"go ahead and fix 1-24"** (2026-11-30), with no regressions on UI or backend and proper tests.
  - With it he took Claude's two recommendations: **backups are trimmed per kind** (folder copies and whole-story files each keep their newest 60; before, a folder copy could push out whole-story backups), and **accented story-folder names work in the local server and the website too**, as in the Mac app; the old one-request save path stays (the tests use it).
  - **Points 25–27 asked for** ("commit these changes, then do these next"). For 26 he chose **shared rules only**: one `storage-rules.json` the build writes into the three engines, which stay one per version (not one engine for all).
  - The website's shared pieces are now single files the build uses: `web-doc.css` (the /privacy and /import look), `web-site.js` → `/site.js` (the named-address router), the feedback check in the generated `config.js`, and the SHA-256 block (kept in template.html; the build copies it into webstore.js).
- **Never cut a writer's text; never leave without a real save** (2026-12-02, third review fixes). Text limits went up (400,000 characters per scene or text, 100,000 per side note) and now refuse a save with a message instead of cutting; they live in storage-rules.json. The Mac app no longer goes on after 20 s when quitting or closing with Save chosen: it waits for the page to say how the save ended and asks when it failed or is slow.
- **The Mac app and the website are now two separate folders with no dependency between them** (2026-12-09: "let us completely separate into 2 folders /mac-app and the /web with no dependancies between each other - make sure to carry the linkages over github for the moved files - also cross check them"). This ends the 2026-11-30 "share only for now". His choices: the **local browser tool goes into `web/`**; **a web page runner** is built so the web's copy of the page has its own page checks (headless Chrome); **both copies of shared files keep their git history** (two branches, one per side, merged); **his stories move into `mac-app/user-data/`** (moved intact, 544 files, same content hash). Every change still goes to both (now: to both folders).
- **Scriptorium in Java, with add-ons** (2026-12-09: "create a new folder /web-java and start creating a java based app for the same … follow the same folder structure … user-additional-features … stepwise plan … test … commit the step"). His choices: it serves the app and the website pages; the add-ons are the timeline chart, writing desk, scene board, storylines, connections page, AI agents and pictures. Built in 14 committed steps; see [web-java.md](web-java.md).

## 2026-12-09: only the Java website goes on
- "not being maintained after 9/12/2026 - all latest updates are only being applied to the java website". `mac-app/` and `web/` (Python) stay as they were that day, each README saying so at the top; every later change, fix and test goes to the Scriptorium folder only. This ends the 2026-11-18 rule of making every change in both the app and the web version.


## 2026-12-24: Windows
- Everything also works on Windows, with full capability. He said "Go ahead" to the plan: `start.bat`/`run.bat`, what differs in a few small classes, a deleted story to the Recycle Bin or else to `deleted-stories/` (never deleted for good), Windows' words on the pages with the story's own text untouched, and a GitHub check on a real Windows.
- **Scriptorium's port is 7466** ("can we change the port number it runs upon to prevent such future collision?"): Pixel Studios uses 8765 and 8766.

## 2026-12-24: the look of Pixel Studios
- "similar to pixel studios, i want the ui to be of form side menu bar + top menu bar": Home on top, the views in the middle as symbol and caption, Saved and Settings at the bottom, Site Settings, a link to the intro page from the Home page, and "all pages have their own url with popups/etc also reflecting there". One set of files (`static/page/js/shell/`) serves both pages.
- Light or dark became one choice for the whole site, because it is a site setting now (it was remembered per story).

## 2026-12-25: pages and APIs
- "earlier when I had created this website, I had wanted it to be a single page JavaScript only website, we no longer want that, we already have that sit in the archive, so make sure this Java website is properly divided into pages and APIs". Plan approved the same day ("start with the plan"): [plan-2026-12-25-pages-and-apis.md](plan-2026-12-25-pages-and-apis.md). It replaces the earlier rule of one page for everything.
- How step 2 was done: the rules are not rewritten from memory but held to the page's own answers, case by case, so nothing about an existing story changes when the saving moves to Java.

## 2026-12-25: after Pixel Studios, part two
- "wherever we have instructions written change them to a '?' symbol based pop-up … make sure the same question mark button is used throughout the website. Dispose of your current question mark button." → `helpButton` is the only one; words that tell how something is used never stand on a page. Warnings, errors and what state something is in do.
- "pick … multiple options to select text boxes in Pixel Studios", "the shortcuts … should also be editable", "add a feature flag thing as well" → all in Site Settings. The flags are per add-on, the parts the app already works without.
- "The elements option we have in the top bar, move it to the sidebar in text form above the save and settings button", like Pixel Studios' Connections and Workshop; "the search button and the file dropdown can be collapsed into a symbol button."
- "Improve the UI in whole of each page." → one palette, fewer lines and boxes, wider use of the window.

## 2026-12-25: names on hover, and less on each page
- "Add hover to name a button or wherever required explain its features … a shortcut and a way inside settings to enable and disable this hover feature." → `js/shell/hover-names.js`, fed by the buttons' own `title`.
- "The symbols which are not common are very hard to recognize … maybe change them into a name based button … easily understandable … clean UI." → a symbol stands alone only when everyone knows it (B, I, ✕, ＋, the magnifying glass). Others get a word.
- "different symbol for this rectangle and square. Maybe that can be combined." → tools of a kind share one named button with a menu; what works only on picked things shows only while something is picked.

## 2026-12-26: five leftovers
- The server checks are Java; the Python ones are kept, not kept up to date, in `archive/deprecated-python-based/`. `restore_repair`, which mostly waits, runs beside the other groups so the Java run is not slower than the Python one was.
- Stored field names are constants in `scriptorium.fields`, usable by every layer and the add-ons; the layout guard keeps them from being written as text again, with a short kept-list that says why for each.
- Side panels (Cast, Formatting, Scene settings) and every Cast group start folded; what someone opens stays open. Older saved choices fold them once (a version mark on the saved choices), and nothing else they chose is reset.
- Per-scene letting go of texts was measured and left out: at most 2% of the page's JavaScript memory (0.1% of the tab), because the saved copy of each text file holds the same words.

## 2026-12-26: the same link at every start
- "Why do I get a separate link each time we restart the app?" Offered: keep it, with a button for a new one. On "Do whatever remains", built.

## 2026-12-26: the intro page and the guide keep up with the app
- "Update the intro/homepage with all the new features and latest screenshots or screen recordings, and the guide pages as well." After a change one can see, take the pictures again with `src/test/pictures/make_pictures.py` and look at each. Only the invented story is ever shown.

## 2026-12-26: Save, Settings, no File button, landmarks
- The save status leaves the top bar: "merge its functioning" into the Save button at the bottom left. See changes stands above it while something is unsaved.
- Site Settings is a pop-up on the same page, not a page of its own (this reverses the last step of the 2026-12-25 plan).
- "The file button in the top menu, we don't need that": Import and export… in the Settings menu, a pop-up like Site Settings with lists to choose from; Restore a previous version… a line of its own; renaming a story only on Home; Shortcuts only in Site Settings.
- The map's Shape ▾ also has the landmarks, so that they can be added directly.
- Arcs stay as they are: two rows (Arc, Sub-arc) above the chapter names, shown when the story has one or while Edit is on; hidden in Chronological order and while Split scene wise is on.
