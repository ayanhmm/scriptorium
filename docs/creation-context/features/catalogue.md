# Feature catalogue

Every feature, where its code is, and the test that covers it. The user's description of each is in `Scriptorium/README.md`; its history in `CHANGELOG.md` (F0–F66 for the first two days, dated entries after). Functions are in the story page (`app-src/page/js/`, one part per area) unless said otherwise; tests are `tests/scripts/<name>.js` (run with `python3 tests/run-tests.py -k <words>`).

## The story and its views
| Feature | Code | Test |
|---|---|---|
| **Timeline chart**: rows = locations, columns = chapters, one line per character / belonging; positions only change with Edit on; drag marks, drag places onto rows, ⌥-click deletes; pinch / ⌘+ zoom | `render`, `placeAt`, `setKey`, `moveKey`, `pinchTo`, `zoomBy` | topbar, rowsbtn, split |
| **Split scene wise** (a column per scene) | `SPLITV`, `buildCols` | split |
| **Reading vs chronological order** (every scene has a float time `t`; one order for chart, board, desk) | `orderedScenes`, `flatScenes`, `timeBetween`, `newSceneTime` | order |
| **Scene board** (cards by chapter or as one flow; drag to move; filters by status/storyline; zoom) | `buildBoard`, `buildBoardFlow`, `startBoardDrag`, `toggleBoardCard` | order, review1 (⌘J) |
| **Connections** (relationships page: characters and belongings as nodes, labelled links) | `buildRel`, `relAdd`, `relTidy` | — (by hand) |
| **Table view** (where everyone is per chapter; one column across everything) | `buildTable` | — |
| **Writing desk** (one scene, settings left, notes right, Jump to… by chapter sections, ◀ ▶, entire script with folds, zoom) | `enterWriting`, `bodyScriptAll`, `openWrJump`, `WRC` | writing, fold1 |
| **A page for each view** (`/story/<name>/<view>`; old `?view=` links go on to it) | `PAGE`, `goesTo`, `goPage`, `openOwnView`, `openFromAddress`; `web/StoryRoute`, `pages/` | pages1, shell1, shell3, server group `pages` |

## Story content
| Feature | Code | Test |
|---|---|---|
| Chapters, arcs and sub-arcs (drag edges, descriptions) | `cleanSpans`, `drawArcRows` | topbar |
| Characters, belongings, locations, groups (icons, colours, slots), aliases by chapter span, rename everywhere | `validateData`, `renameEntity`, `renameWeapon`, `remapRefs`, `dropRefs` | filters_cast |
| Filters, Cast list as dropdowns (3-state boxes, Close all) | `buildCast`, `buildFilters`, `UI.cfold` | filters_cast |
| Details panel: columns (tabs) per kind, premise, side notes with comments, pictures (captions first) | `openDetail`, `buildDetailBody`, `tabsFor`, `richEditor` | pictures, migration |
| Scenes: headings, status, location, storylines, time, snapshots, dialogue lines (`⟦dn⟧`), speaker picker | `sceneMeta`, `saveSnap`, `openSnapshots` | snaps1 |
| Appearances (mark from the text), callbacks (setup → payoff links), relationships | `markNow`, links, relations | — |
| Rich text markup (`⟦b⟧…`, colours, fonts, sizes, links to side notes) | `richEditor`, `serializeRich`, `inlineOut` | writing |
| Search everything; story bible / script export; compile to manuscript | `openSearch`, `openBible`, `compileManuscript` | review1 (own `<words>` kept) |
| Undo / redo that never act out of sight | `pushHistory`, `stepHistory`, `histDescribe` | merge4, lazy2 |

## Files, saving, sharing (see [saving-and-sharing.md](saving-and-sharing.md))
| Feature | Code | Test |
|---|---|---|
| Layout 4 small files; save only what changed | `toPieces`, `fromPieces`, `saveToApp` | pieces1, savebtn |
| Older layouts converted on first save | `FRESH` | layout2 |
| Merging (three-pane), paragraphs with ids, review | `mergePiece`, `openConflicts`, `paraList`, `openReview` | merge4, paras1 |
| Saves take turns; lost saves and conflicted copies merged back | hosts' `begin`/lock; `handleFound`, `mergeFound` | turns1, found1 |
| History, compare versions and snapshots | `openHistory`, `openVersionCompare`, `openSnapDiff` | compare1 |
| Who else has the story open | `presenceTick`, `showPresence` | presence1 |
| Autosave 2/5/10 min + failure warning | `AUTO`, `autosaveTick`, `showAutoWarn` | autosave1 |
| Restore a previous version (Settings menu) | `openRestore` (page), `restore/` (server), `RestoreDao` | restore_web1–3; server groups restore, restore_repair |
| Import and export window; copies, viewable copy | `views/import-export.js`, `exportCopy`, `exportViewable` | transfer1, viewcopy |
| The Save button says everything about saving; See changes | `saveLook` (`saving/undo.js`), `showSaveButton` | savebtn, savebtn2 |
| Landmarks under the map's Shape ▾ | `mapLandmarks`, `mapStampButton`, `mapDrawLine` (`maps/page/symbols.js`) | maps_landmarks |

## Memory (see [memory-and-loading.md](memory-and-loading.md))
| Feature | Code | Test |
|---|---|---|
| Lazy loading, whole-story copy, keep 12, 10-minute let-go | `loadPieces`, `withWhole`, `trimTexts`, `trimIdle` | lazy1, lazy2, idle1, snaps1 |

## AI (see [ai-and-suggestions.md](ai-and-suggestions.md))
| Feature | Code | Test |
|---|---|---|
| Guide for agents (Help tab, SKILL.md, /import), agent suggestions per story | `openHelp`, `openSuggestions`, `sugUnits`, `sugApply` | guide1, suggest1 |

## Stories screen and folders
| Feature | Code | Test |
|---|---|---|
| Stories screen (cards from `card.json`, New story with example names, rename, duplicate, delete to Trash / "Deleted stories", find) | `home.html`; hosts' Library | stories1–6, cards, newstory1–4 |
| Several stories folders (Mac app and website), Google Drive (website) | `Libraries` (Swift), `webstore.js`, `webdrive.js` | multi1–8, webstore-test |
| Import a story… link (the AI guide), the website's look (light/dark) | `home.html` `openImport`, `html.look` CSS | stories1 |

| On Windows: start, words, Recycle Bin, junctions, held files (2026-12-24) | `run.bat`, `util/Computer`, `store/Links`, `Busy`, `Trash`: [../architecture/windows.md](../architecture/windows.md) | Java `windows_*`, server `windows` |

## Addresses for programs (see [../plan-2026-12-25-pages-and-apis.md](../plan-2026-12-25-pages-and-apis.md))
| Feature | Code | Test |
|---|---|---|
| Unsaved edits of a closed window offered back (2026-12-25) | `js/saving/left-behind.js`, `draft/` (take) | page `left1`, server group drafts |
| Unsaved edits kept by the server, Undo, changing a story by its addresses, `/api/stories/<story>/drafts/…` (2026-12-25) | `draft/`, `web/stories/DraftsApi` | server group drafts |
| Reading a story thing by thing, `GET /api/stories/…` (2026-12-25) | `story/`, `web/stories/StoriesApi` | server group read_api; api_read1 |
| The story's rules in Java: checking, splitting, paragraph ids, merging (2026-12-25) | `story/check/`, `story/pieces/`, `util/Js` | Java group story_rules; server group rules |

## Look, menus, help (see [menus-and-ui.md](menus-and-ui.md))
| Feature | Code | Test |
|---|---|---|
| "?" buttons with every instruction; text box styles (2026-12-25) | `js/shell/help-button.js`, `views/view-help.js`, `css/text-boxes.css` | help1, help3 |
| Shortcuts that can be changed (2026-12-25) | `js/core/shortcuts.js`, `page/settings/shortcut-settings.js` | help1, dec24_keys1–3 |
| ⌘K: go to anything (2026-12-25) | `js/shell/quick-open.js` (all pages), `views/quick-open-story.js`, `SITE.quick/can/away/find`, `GET /api/guide` | quick1, quick2, quick_logic, server `guide` |
| Names on hover (2026-12-25) | `js/shell/hover-names.js`, `css/hover-names.css`, `SITE_SETTINGS` `hover`, shortcut `hovernames` | ui25 |
| Columns that fold: Cast, Scene settings, the chart's locations (2026-12-25) | `views/panel-buttons.js`, `placesFoldButton` in the timeline-chart add-on, `UI.placesFold` | ui25 |
| Feature flags (2026-12-25) | `flags/`, `web/FlagsRoute`, `page/settings/feature-flags.js` | Java `flags`, server `flags`, help1, help2 |
| Left menu, Site Settings, addresses for views, items, scenes and pop-ups (2026-12-24) | `js/shell/`, `views/story-menu.js`, `openFromAddress` | shell1, shell2 |
| Elements menu | `openToolsMenu`, `MENU_CMDS` | topbar |
| Light / dark / match system (Mac app and browser), remembered | `setTheme`, `scriptorium:theme` (one choice for every page) | theme1 |
| Folding sections start folded (details panel scenes and notes, entire script, Jump to…) | `allFolds`, `WRC.init` | fold1, writing |
| Side panels (Cast, Formatting, Scene settings) and every Cast group start folded; opened ones stay open; older saved choices fold once; what is added, moved, searched or opened opens its group (2026-12-26) | `loadPrefs`/`persistPrefs` (`FOLDS_V`), `openCastGroupOf`, `UI.cfold` | b2_folds1, b2_narrow1 |
| Legend and help (only on the chart) with For AI agents tab | `openHelp`, `buildCaption` | legend, guide1 |

## Website only
Front page (hero, feature sections, *Write it together*, *Import*, clips, privacy, feedback if configured), `/import`, `/privacy`, `/choose-story`, clean addresses, Cloudflare Pages deploy: `app-src/web-*.html`, `build.py` `build_web`, `deploy-web.sh`; checked by `web_checks` in `run-tests.py`.
