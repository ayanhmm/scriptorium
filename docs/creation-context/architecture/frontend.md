# Scriptorium frontend

Plain HTML, CSS and JavaScript, no framework, no bundler. **One page source is used by all three versions** (Mac app, local server, website); the host it runs in is detected at start. Line numbers below are approximate (2026-11-29) and drift; search for the function names.

## The files (all in `Scriptorium/app-src/`)
| File | What it is |
|---|---|
| `page/` (`page.html`, `style.css`, `ai-guide.md`, `js/00-opening.js` … `js/39-start.js`) | **The story page**, in parts the build joins into one page (`build.py` `page_html()`): CSS, markup and the JS, one script part per area (each `js/` part is one of the areas below). `__DATA__` and `__SERVER__` are filled in by the host. Also holds the AI guide (`<script id="aiGuide" type="text/plain">`). |
| `home.html` | **The stories screen** (cards, New story, folders dialog, Import a story… window). `<!--__BOOT__-->`, `<!--__AIGUIDE__-->` filled in by the host / build. Wears the website's "look" (`html.look`): glow, coloured threads, icon, glassy cards, light and dark. |
| `web-landing.html` → `web/index.html` | The website's front page (hero, feature sections, *Write it together*, *Import*, privacy, feedback). Sections have `data-route` and get their own addresses `/homepage/<route>`. |
| `web-import.html` → `web/import.html` | `/import`: how to import a story with an AI assistant; the guide rendered from Markdown at build time. |
| `web-privacy.html`, `web-404.html` | Privacy page, not-found page. |
| `web-shell.html` → `web/choose-story.html` | The website's bootstrap: waits for the web store, shows the stories screen or a story (it fetches `home-page.html` / `story-page.html` and fills them in), or a reconnect / choose-a-folder screen. `?store=test` uses the browser's private test storage. |

## How the page asks the server (Java app)
- `SERVER` = what the server said about this page (`{ story, img, view, views, … }`); `null` in a read-only copy opened from a file. `APP = !!SERVER` = can edit and save.
- **`askStory(path, body, method)`** (`core/opening.js`) asks anything about the story (`/api/stories/<story>` + path) and always answers, `{ok: false, error}` when the server can't be reached; `readFileOf(path)` reads one of its files; `serverPost` is for pictures and the read-only copy. Files to keep are `download` and `saveText`.
- (Before 2026-12-25 one page ran in three hosts and asked through `toApp` and `hostCall`: `archive/`.)

## State (top of the script)
- `EMBEDDED` (the story as the host sent it) and `PIECES_IN` (layout-4 pieces as sent), then the state line with `BODY_LOADED, SNAPS_LOADED, SCACHE, PATHKEY, PARAS, FP, MERGED, WROTE, FORCE, DROPS` (~line 876). **Anything used at load must be declared here.**
- `D`: the whole story in memory (the shape `validateData` returns). `S`: view state (board, relationships, table, edit mode, filters…). `UI`: panel folds and sizes (`UI.collapsed`, `UI.cfold`). `PREFS`: remembered view choices (`localStorage['scriptorium:prefs:<story>']`).
- `DT`: the details panel (`kind`, `id`, `tab`, `closed` = folded scenes and notes, starting with all of them via `allFolds()`). `WR`: the writing desk (`mid`, `sid`, `all`), `WRC`: the entire script's folds (start folded the first time).
- `hist`, `future`: undo/redo as snapshots of the pieces (shared text between steps; `HIST_BUDGET` 24M characters, 100 steps). `dirty`, `saving`, `editSeq`/`sentSeq`.

## The edit → draw → save loop
1. A change edits `D`, then calls **`touch(o)`**: cleans spans and references, `derive()` (rebuilds lookups: chapters `CH`, `CIDX`, characters `ENT`, belongings `WEP`, places, groups `GBY`), schedules `renderAll()`, schedules `pushHistory()` (600 ms) and `scheduleSave()` (which only marks *Unsaved changes*; nothing is written).
2. **`renderAll()`** redraws the top bar, the chart (`render()`, SVG), the Cast, filters, the open view (table, board, relationships) and the details panel header.
3. **Save** (button, ⌘S, or autosave) → **`saveToApp()`** (`saving/save.js`): `draftUpToDate()` (the server has every edit) → `draftSave()`: one request, the server writes → `keepWritten()` (what is on disk now) → `savedDone(time)`. What someone else changed comes back as `conflicts`: `mergeConflicts()` (three-way merge per piece, asks only about lines both changed via `openConflicts()`), then the save starts again. After saving, `verifyWrites` re-checks the files at 1.5 s and 6 s.

## Areas of the page (one `page/js/NN-name.js` part each, or a few; search the section comments `/* ---------- `)
| Area | Key functions |
|---|---|
| Validation, arcs | `validateData` (the data rules; also upgrades old files), `cleanSpans`, `cleanAliases` |
| Derived data, story order | `derive`, `orderedScenes`, `flatScenes` (reading vs chronological order; every scene has a float time `t`) |
| The chart | `render`, marks, `drawArcRows`, pointer handling (cells, drag marks, drag places, pinch zoom `pinchTo`), `placeAt`, `setKey`, `moveKey` |
| Saving and files | `toPieces`, `fromPieces`, `saveToApp`, `savedDone`, `setStatus`, `verifyWrites`, `handleFound` / `mergeFound` (lost saves, conflicted copies), `fingerprint` (SHA-256 in JS) |
| Presence | `presenceTick`, `showPresence`, `openPresence` (faces, chart dots, panel warning) |
| Lazy loading, memory | `loadPieces`, `loadAll`, `withWhole` (temporary whole copy), `trimTexts` (keep 12), `trimIdle` (10 minutes), `letGoOf`, `entryClean`, `inUse`, `touchUse`. A file that reads but is not JSON stays unread (`loadOne`). Anything that moves or replaces entries reads them first: `afterReading` (renames), `importCopy` (Import a Copy) (2026-12-02) |
| Limits and failed saves | `textCuts` / `roomForScene` (02-arcs.js; limits `MAX_SCENES/TEXT/NOTES/NOTE` written by the build from storage-rules.json; a save past one is refused, never cut); `saveFailed(msg)` tells the Mac app (`saveEnded`), `__tlFlush` answers `'failed:<why>'` when a save cannot start; `goneUnread` lists unread files a save removes (shared with Review Unsaved Changes) |
| Autosave | `AUTO`, `setAutosave`, `autosaveTick` (every 15 s), `showAutoWarn` (`#autoWarn`) |
| History and compare | `openHistory`, `askVersions`, `openVersionCompare`, `openCompareBodies`, `openSnapDiff` |
| Paragraphs | `paraList` (text → lines with ids, keeping old ids), `paraStr`, `bodyUp`, `alignBody`, `recordParas`, `wordDiff`, `lineDiff`, `diffEl`, `paraDiffEl` |
| Merging | `itemId`, `merge3`, `mergeList`, `mergePiece`, `blindBase`, `openConflicts` (three panes: yours, result, theirs) |
| Review | `unsavedChanges`, `openReview` (per-line undo) |
| Agent suggestions | `openSuggestions`, `openSuggestionSet`, `sugAgentStory`, `sugUnits`, `sugDescribe`, `sugApply` |
| Editing, Cast, dialogs | `buildCast` (groups fold via `UI.cfold`), filters, legend `buildCaption`, table `buildTable`, Groups / Columns / Storylines dialogs |
| Details panel | `openDetail`, `buildDetailBody`, tabs (`tabsFor`, `selectTab`), scenes with `sceneMeta`, side notes, pictures, `richEditor` (contenteditable with ⟦b⟧… markup) |
| Callbacks, statuses, snapshots | foreshadowing links, `STATUSES`, `saveSnap`, `openSnapshots` |
| Writing desk | `enterWriting`, `leaveWriting`, `buildSceneBar`, `openWrJump` (chapter sections, folded), `bodyScriptAll` (entire script, `WRC` folds), `wrApplyFolds`, `scriptCard` |
| The "?" button (both pages) | `js/shell/help-button.js`: `helpButton`, `withHelp`; `dlgShell(dlg, title, help)`; `VIEW_HELP` in `views/view-help.js` (an add-on's view sets its own) |
| Names on hover (every page) | `js/shell/hover-names.js`: reads `title`, SVG `<title>`, or a symbol button's `aria-label`; takes the title off while the pointer is there |
| Pop-up menus | `openPop`, `closePop`, `placePop` (beside its anchor again after a move) in `js/cast/colour-popups.js`; `data-undo` on one lets Undo work while it is open |
| Shortcuts (both pages) | `js/core/shortcuts.js`: `SHORTCUTS`, `wireShortcuts`, `keyHint`, `undoKey`; an element's `data-key` puts the key in its hover text |
| Left menu, Site Settings, pop-ups in the address (both pages) | `static/page/js/shell/`: `buildSideMenu`, `sideMenuAt`, `showSaveButton`, `openRailMenu`, `SITE_SETTINGS`, `openSettings`, `POPUPS`, `popupNow`, `openPopup`; the story's own part in `views/story-menu.js` (`STORY_VIEWS`, `SITE`) |
| Addresses | `PAGE`, `viewHref`, `goesTo`, `syncViewUrl`, `openOwnView`, `openFromAddress`, `goView` |
| Appearances, copies, bible, search | `markNow`, export / import a copy, `openBible`, `compileManuscript`, `openSearch` |
| Import and export, Elements | `views/import-export.js`: `TRANSFER` (the two lists), `openTransfer`, `transferCommands` (for ⌘K); `openToolsMenu` (Elements), `setTheme` |
| Board, relationships | `buildBoard`, `buildBoardFlow`, `buildRel` |
| Help | `openHelp` (Legend and help; For AI agents tab with Copy / Save as SKILL.md) |
| Hooks | `window.__tlMenu(cmd)` → the `MENU_CMDS` table (plus the prefixed `theme:`, `compile:`, `autosave:` commands), `viewZoom(f)`, `undoOrRedo(cmd)`; `window.__tlTest` (test helpers) |

## Text markup (stored as plain strings)
`⟦b⟧ ⟦i⟧ ⟦u⟧ ⟦s⟧`, `⟦c:#hex⟧`, `⟦h:#hex⟧`, `⟦f:serif|sans|mono|hand|display|rounded⟧`, `⟦z:N⟧`; script dialogue `⟦dn⟧Name⟦/dn⟧speech`; links `[words](#n:noteId)` (side note) and `[words](#f:linkId)` (callback). `stripLinks` removes them for plain uses.

## Styling
CSS variables for colours, redefined for dark (`prefers-color-scheme` unless `data-theme` is set; `setTheme` sets `data-theme` and remembers it). The top bar must fit at 1024 px.

## Shared helpers (use these instead of copying code; added in the 2026-11-29 review)
| Helper | Does |
|---|---|
| `useStory(pcs)`, `overlayPieces(now, merged)` | Make the story these pieces and refresh every view (merges, History's Bring back and Compare) |
| `remapRefs(old, new)`, `dropRefs(id)`, `removeWeapon(id)` | Rename or remove a character or belonging everywhere it is named (relationships, Connections, filters, view settings) |
| `wordCount(t)`, `placeTip(el)`, `showDlg(sel)`, `swallowClick()` | Word count; place the hover card; show a page dialog once; ignore the click a drag makes |
| `knownWriter()`, `writerName()`, `presName()` | The writer's name: known (never asking), for saving (may ask on the website), for presence |
| `applySnaps(e, o)`, `applyBody(e, o, k)` | Put a snaps/ or bodies/ file into its entry |
| `freeTabId(list, base)`, `HEXRE`, `ID_RE`, `ARC_COLORS` | A free column id; colour and id checks; the arc/storyline palette |
| `setStatus(text, cls)`, `saveLook()` | What the Save button says: its words, hover text, the time under it, and whether See changes is above it |
| `toggleBoardCard(mid, sid)`, `readOnlyCardClick(card, mid, sid)` | Open or close a scene-board card |
| `readFailed(key)` / `READ_FAIL` | A text whose read failed is shown as such (Try again), never taken for empty |

### Added in the second review (2026-11-30)
| Helper | Does |
|---|---|
| `chapTitle(i, m)` | "3. The harbour": a chapter's number and title (all chapter labels use it; `chapLabel`, `chapName` call it) |
| `tableHead(tbl, cols)` | A table's header row from its column titles (every dialog table) |
| `removeBtn(fn)`, `crossBtn(label, fn)` | The red Remove button of a list row, and its small ✕ form |
| `addRow(input, btn, fn)` | A type-a-name-and-add row: the button adds, so does Enter |
| `entryScenes(e, fn)`, `eachScene(fn)` | Every scene of one entry; every scene in memory of every entry |
| `plotlineUses(id)`, `placeOf(id)` | How many scenes are on a storyline; a location's record |
| `piecesOfEntry(k, e)` | The small files of one entry as the page would write them (not `entryPieces(kind, id)`, which lists an entry's file paths) |
| `blurActive()`, `cleanSpeaker(nm)`, `DLRE`, `byTime` | Let go of the typing focus; a speaker's name as stored; the dialogue-line pattern; chronological order of flat scenes |
| `tempDialog(id, label)`, `dropDlg(d)`, `footShell(d, title, help)` | A one-use dialog; closing and removing it; a dialog shell whose Close is in its footer |
| `tick(on)` | The tick column of a menu line (same width ticked or not) |
| `serverPost(url, body)` | A request to the local server (its answer as it came); `serverApi` reads it as JSON |
| `FIELD_CSS`, the `--mine` / `--theirs` / `--clash` colour tokens | The look of a small text box made in code; merge and compare colours (`rgba(var(--mine), .1)`) |
| `bySpan`, `spanPicker(a, redo)`, `newSpan()`, `spanAddForm(body, label, fields)` | Stretches of chapters (Aliases, Belongings, Owners): order, the from/to pickers, the "＋ Add … ▾" form |
| `pinchZoom(host, o)`, `zoomBtn(txt, title, fn)` | Pinch and ctrl-scroll zoom of the board, Connections and the writing desk (the chart keeps its own); a − / + button |
| `cardDrag(ev, card, mid, sid, o)` | Dragging a scene-board card (chapter columns and the flow share it: ghost, edge scrolling, a press opens the card) |
| `panelResizer(bar, key, cssVar, dflt, widthAt)` | The Cast column's and the details panel's draggable edges |
| fingerprint block | `fingerprint()` lives once, between `/* fingerprint: begin` and `/* fingerprint: end */`; the build copies it into webstore.js |
