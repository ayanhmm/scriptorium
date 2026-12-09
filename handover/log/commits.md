# Commits

The git history of `Scriptorium/` (local only, never pushed), oldest first, grouped by phase. 89 commits up to 2026-11-27. Details of each feature: `Scriptorium/CHANGELOG.md`.

To see a commit's changes (only when the owner asks for git work): `git -C Scriptorium show <hash>`.

## The timeline app (first day) (2026-11-17)

| Commit | Date | Message |
|---|---|---|
| `8cfa2e2` | 2026-11-17 | feat: initial timeline app (chart, cast, edit mode, native shell) |
| `5e6fc4a` | 2026-11-17 | feat: groups, filters, aliases and theme (data v4) |
| `27cec6f` | 2026-11-17 | feat: details panel with tabs, side notes and pictures |
| `77c2355` | 2026-11-17 | feat: mini icons and plot scenes |
| `1f7fe0a` | 2026-11-17 | feat: shared columns and one-column table |
| `b4117b7` | 2026-11-17 | feat: rich text editing |
| `e0f9550` | 2026-11-17 | feat: pinch zoom on the chart |
| `82522b1` | 2026-11-17 | feat: arcs and sub-arcs |
| `a49a6b3` | 2026-11-17 | feat: appearances per chapter |
| `27203c0` | 2026-11-17 | feat: premise column and chapter tooltips |
| `d801fca` | 2026-11-17 | feat: drag arc edges |
| `ffa8fe7` | 2026-11-17 | feat: alias spans and shared formatting toolbar |
| `b368568` | 2026-11-17 | feat: smoother pinch, rename in place, formatting panel |
| `0933aaf` | 2026-11-17 | feat: belongings carried and resizable panels |
| `56e6eeb` | 2026-11-17 | feat: owners column and one-press marking |
| `bcfa792` | 2026-11-17 | feat: keep old names as aliases, note tooltips |
| `5b3241d` | 2026-11-17 | feat: note comments and resizable details panel |
| `b6d6926` | 2026-11-17 | feat: chapter focus |
| `40b4054` | 2026-11-17 | feat: dialogue lines in scenes |
| `9b8c837` | 2026-11-17 | feat: dialogue polish and double-click to edit |
| `434116f` | 2026-11-17 | feat: click outside closes editing |
| `278fc64` | 2026-11-17 | feat: speaker picker |
| `407c205` | 2026-11-17 | feat: foldable side notes |
| `336836c` | 2026-11-17 | feat: search, story bible export and scene reordering |
| `57a72c6` | 2026-11-17 | feat: scenes board |
| `c7cf81e` | 2026-11-17 | feat: board zoom and additive filters |
| `dd10150` | 2026-11-17 | docs: rewrite the guide with screenshots; fix: cast boxes follow filters |

## Scriptorium: any story, stories screen, browser and website (2026-11-18)

| Commit | Date | Message |
|---|---|---|
| `e6416d7` | 2026-11-18 | feat: reorder chapters from chart and board |
| `807f55b` | 2026-11-18 | feat: scene status, storylines and foreshadowing links |
| `5f7c679` | 2026-11-18 | feat: chronological order for scenes |
| `51f1bfa` | 2026-11-18 | feat: anchored foreshadowing, scene positions, ages, relationships, manuscript compile |
| `57e8e34` | 2026-11-18 | feat: belongings on relationships page; rename weapons to belongings |
| `5e500d3` | 2026-11-18 | feat: safe undo/redo with explanations |
| `6753b43` | 2026-11-18 | feat: scene snapshots, writing mode, richer bible and search |
| `5ac01cb` | 2026-11-18 | feat: view menu and writing-mode scene settings |
| `88f4a17` | 2026-11-18 | feat: writing mode layout with side tab |
| `de5d119` | 2026-11-18 | feat: storyline descriptions and writing-mode side tab navigation |
| `2823e78` | 2026-11-18 | feat: typewriter default, numeric font sizes, back button, view names |
| `856fc67` | 2026-11-18 | feat: jump menu, edit tools menu, forward buttons |
| `aee40e8` | 2026-11-18 | feat: arc descriptions, grouped dialogs, columns dialog |
| `e951b43` | 2026-11-18 | chore: rename places to locations in the UI; tidy the details panel |
| `647dac6` | 2026-11-18 | refactor: make the app story-agnostic (story name and content live in user data) |
| `d572f17` | 2026-11-18 | fix: resolve the data folder relative to the app instead of a baked absolute path |
| `2bddeaa` | 2026-11-18 | docs: retake the screenshots from a fictional demo story |
| `e99491c` | 2026-11-18 | chore: rename the app to Scriptorium |
| `baaf4f8` | 2026-11-18 | feat: writing desk can show the entire script |
| `08e74e7` | 2026-11-18 | feat: Elements menu, writing-desk zoom, entire script reads first and folds |
| `33b9527` | 2026-11-18 | feat: callbacks, one set of toolbar icons, scene location in the entire script |
| `8bc6025` | 2026-11-18 | feat: stories screen, one folder per story, optional example elements |
| `ad456aa` | 2026-11-18 | refactor: story name in the back button; filters, cast and legend as dropdowns |
| `a963755` | 2026-11-18 | feat: restore a previous version (menu bar only); rename the helper files |
| `419c8aa` | 2026-11-18 | test: keep the app's checks and the screenshot script in the project |
| `77c4c7e` | 2026-11-18 | docs: refresh the guide and its screenshots |
| `e857447` | 2026-11-18 | feat: run Scriptorium in a web browser |
| `ee1633a` | 2026-11-18 | feat: split the chart scene wise in reading order, chapters kept together |
| `08e5ed0` | 2026-11-18 | feat: front page and privacy page for the browser version |
| `ccc2255` | 2026-11-18 | feat(web): keep stories in folders on the device, several at once |
| `b8e0d33` | 2026-11-18 | feat(web): Google Drive as a place to keep stories |
| `95f2344` | 2026-11-18 | feat(pages): stories screen and story page for several folders and the web host |
| `6eedbde` | 2026-11-18 | feat(app): the Mac app keeps stories in several folders |
| `f8ceb73` | 2026-11-18 | feat: new app icon, drawn in code (scroll and quill) |
| `1587733` | 2026-11-18 | feat(browser): the local server version shows the app icon in the tab |
| `a391d0c` | 2026-11-18 | docs: retake the guide's screenshots; add whole-chart and split-scene pictures |
| `e6b8c68` | 2026-11-18 | build, tests and docs for the new browser version, folders, Drive and icon |
| `832b8fb` | 2026-11-18 | feat(web): short feature clips on the front page, recorded from the app |
| `02778a5` | 2026-11-18 | build, tests and docs: hosting on Cloudflare Pages and the front-page clips |
| `9d52b9d` | 2026-11-18 | docs: the individual icon design pictures |

## Settings outside the code, speed, save only when asked (2026-11-19 to 2026-11-21)

| Commit | Date | Message |
|---|---|---|
| `d3bd057` | 2026-11-19 | feat(web): optional feedback form, set by feedbackUrl in config.js |
| `f001761` | 2026-11-19 | refactor(web): outside addresses and ids come from settings.txt, not the code |
| `629cd35` | 2026-11-20 | feat: lazy pictures, on-request viewable copy, legend on chart only, clean web addresses |
| `f65f780` | 2026-11-20 | perf: stories screen reads a small card.json per story, not every story in full |
| `6cd60ad` | 2026-11-20 | refactor: remove the save stamp; slim the story card; each view has an address |
| `79dff29` | 2026-11-20 | feat: chronological order on the scenes board, one order shared by every view |
| `beef6f9` | 2026-11-21 | feat: save only when asked (Save button), board cards show a few lines, no stale pages |

## Several writers: small files, merges, save turns, lazy loading (2026-11-22 to 2026-11-24)

| Commit | Date | Message |
|---|---|---|
| `235d8b2` | 2026-11-22 | feat: keep a story in small files built for several writers (layout 4) |
| `a338d33` | 2026-11-23 | feat: ask before losing unsaved changes, save file by file, Sort places button, lazy loading step 2 |
| `6ffa7a5` | 2026-11-23 | feat: texts as lines with ids, three-pane line merge, review unsaved changes |
| `eff7deb` | 2026-11-24 | feat: saves take turns; every version kept with its parent; lost saves and conflicted copies merged back |
| `0ab4364` | 2026-11-24 | feat: lazy loading step 3 (whole-story features read a temporary copy) |
| `58a37a6` | 2026-11-24 | feat: lazy loading step 4 (let go of texts not used lately; undo history size limit) |
| `5e1a5b4` | 2026-11-24 | fix: merge and status UI found in end-to-end testing |
| `ca0873b` | 2026-11-24 | fix: lost-save card button names its column (All in use now) |

## AI, compare, presence, look, menus, autosave, folding (2026-11-26 to 2026-11-27)

| Commit | Date | Message |
|---|---|---|
| `afd94fc` | 2026-11-26 | fix: panel's last-saved line updates once its text is read |
| `a2eea3a` | 2026-11-26 | feat: AI import guide, compare versions, presence, scriptorium.localhost |
| `5c197d2` | 2026-11-26 | feat: agent suggestions, kept per story; guide builds the plan and asks on disputes |
| `77ea797` | 2026-11-26 | feat: appearance in the browser, together section, help, /choose-story look |
| `53feac5` | 2026-11-26 | feat: stories screen wears the website's look in the app and local server |
| `9aa42ff` | 2026-11-26 | feat: grouped File menu, autosave every 2/5/10 minutes with a failure warning, idle let-go |
| `461ce6d` | 2026-11-27 | feat: folding starts folded, Jump to... folds by chapter, Appearance submenu |
| `a6bc51d` | 2026-11-29 | refactor: whole-codebase review: data-safety fixes, dead code, shared helpers |
| `363be86` | 2026-11-30 | refactor: second design review (shared helpers, one copy of SHA-256 and the website's styles and router, backups trimmed per kind) |
| `0cf4064` | 2026-12-01 | refactor: the page in parts, long lines split, one storage rules file for all three engines |
| `6f1a584` | 2026-12-04 | fix: third review, findings 1-9: nothing you write is lost without a word |
| `55cdfae` | 2026-12-08 | fix: fourth review, the 12 high findings: nothing written is lost, shortcuts never followed |
| `b1e2390` | 2026-12-08 | fix: fourth review, the 13 medium findings |
| `dda64bc` | 2026-12-08 | fix: fourth review's low findings, tests for every recent fix, run only changed tests |
| `c9db66a` | 2026-12-09 | fix: the 2026-12-01 review's findings 10-37, each with a test |

## Two separate folders (2026-12-09)

| Commit | Date | Message |
|---|---|---|
| `e65c2e3` | 2026-12-09 | split: ignore rules for the mac-app/ and web/ folders |
| `42c9496` | 2026-12-09 | split: move the Mac app's files, and its copy of the shared ones, into mac-app/ |
| `52e3070` | 2026-12-09 | split: move the website's files, and its copy of the shared ones, into web/ |
| `3fe3b69` | 2026-12-09 | split: merge both sides, so the shared files are in mac-app/ and web/ and each copy keeps its history |
| `63e668c` | 2026-12-09 | refactor: split into mac-app/ and web/, each standing alone, with history kept for both copies |
| `75857f3` | 2026-12-09 | merge: the split into mac-app/ and web/ (into main; the side branches deleted) |

## web-java: the Java version (2026-12-09)
| Commit | Date | What |
|---|---|---|
| `528c52c`…`0232c9b` | 2026-12-09 | web-java copied from web/ with history |
| `4c50f2d`…`5f1748e` | 2026-12-09 | steps 1–15: Java server, page tests in Chrome, website pages, add-on loader, seven add-ons |
| `beb05c3` | 2026-12-09 | fix: web-java review, High and Medium 1–14 |
| `8761abf` | 2026-12-09 | fix: web-java review, Low 15–35 (23 left as is) |
| `0c371ab` | 2026-12-09 | fix(mac-app): the web-java review's fixes 1, 3, 4, 5, 21, each with a test |
| `4005243` | 2026-12-09 | fix(web): the web-java review's fixes 1, 3, 4, 5, 17, 21 and the runner's, each with a test |
| `d0deee3` | 2026-12-09 | docs: the handover notes into git, as Scriptorium/handover/ |
| `4c2069d` | 2026-12-09 | fix(mac-app, web): review 2026-12-09 findings 1–21, each with a test |
| `3479494` | 2026-12-09 | fix(mac-app, web): review 2026-12-09 findings 22–43, each with a test |
| `989fe33` | 2026-12-09 | fix(web-java): the Mac app and web review's page fixes, with the website's 10 page tests |
| `6d8dde8` | 2026-12-09 | fix(web-java): the Mac app and web review's server fixes, in Java, each with a check |
| `d342548` | 2026-12-09 | docs: mac-app and web (Python) not maintained after 9/12/2026; updates go only to web-java |
| `5f199af` | 2026-12-09 | feat(web-java): maps add-on, View ▸ Map: draw, pin, stamp, link, journeys, export |

When new commits are made on this project, add them here (newest at the bottom of the last phase, or a new phase).
