# Plan: pages and APIs (approved 2026-12-25)

The owner: "earlier when I had created this website, I had wanted it to be a single page JavaScript only website, we no longer want that … make sure this Java website is properly divided into pages and APIs". Then: "start with the plan".

## Where it goes
- **Pages:** `/` Home; `/story/<name>/chart`, `scenes`, `writing`, `connections`, `table`, `map`; `/settings`. Each is its own HTML and loads only its own code; the menu, top bar and styles are shared. Old links forward.
- **APIs:** an address per thing under `/api/stories/<name>/…`, in place of the one `/api/call` with an `op`.
- **Java** does the checking, splitting, merging and saving, which the page does today. The story's files on disk stay exactly as they are.
- **Unsaved edits** are kept by the server as a draft, so edits and Undo carry over from page to page. Save is still the only thing that changes the story.

## Steps (each leaves a working app with every test passing)
| # | Step | State |
|---|---|---|
| 1 | Reading: `GET /api/stories/…` (`story/`, `web/stories/StoriesApi`) | **Done 2026-12-25** |
| 2 | The saving rules in Java (`validateData`, `toPieces`, paragraph ids, merging), compared with the page's results on the same stories | **Done 2026-12-25** (`story/check`, `story/pieces`) |
| 3 | Drafts, Undo, and the addresses that change things | **Done 2026-12-25** (`draft/`, `web/stories/DraftsApi`) |
| 4 | Split the pages, one at a time: Table, Connections, Scenes, Map, Writing, Chart | **Done 2026-12-25** (`goesTo` in `views/addresses-menus.js`, `pages/`, `web/StoryRoute`) |
| 5 | Take out the old single page, `/api/call`, `/api/library`, `/api/versions/`, `/api/version/`, and what is left of the Mac app and website (`NATIVE`, `SERVER.web`) | **Done 2026-12-25** (`web/stories/WindowApi`, `ShelfApi`) |
| 6 | Site Settings, `/settings?part=<category>&back=<where it was opened>` | **Done 2026-12-25** (`static/settings.html`, `page/settings/`, `web/SettingsRoute`) |

## The reading addresses (step 1)
All `GET`, all under `/api/stories`, all need the secret (401 in JSON without it). Not there: 404 `{error}`. Damaged or too old: 500 `{error}` saying which file. Ids are percent-encoded, a character's or belonging's id is its name.

| Address | Answer |
|---|---|
| (itself) | `stories`: every story, as Home's cards |
| `/<story>` | `title` and how many chapters, scenes, words, characters, belongings, locations, storylines, maps; `leftOut` (in words) when something is past a limit |
| `/<story>/chapters`, `/chapters/<id>` | `chapters` (with `number`, `scenes`, `words`), `arcs`, `subarcs`; one: also `details`, `positions`, `belongingPositions` |
| `/<story>/scenes`, `/scenes/<chapter>/<id>` | `scenes` in reading order, with `words` and `preview`; one: with `text` and `snaps` |
| `/<story>/characters`, `belongings`, `locations`, and `/<id>` | `items`, `groups`; one: with `details` |
| `/<story>/positions`, `connections`, `storylines`, `maps`, `settings` | as they are in the story |
| `/<story>/history/<file>`, `/history/<file>/<version>` | `versions`; one: `text` |
| `/<story>/backups` | `backups` |

Since step 2 what is read is checked and brought up to date as the page does when it opens a story (the usual columns and groups, scene times, "Not born" and "Dead"), without writing anything. A story that can't be opened answers 500 with the reason.

## The rules in Java (step 2)
- `story/check` (`validateData`), `story/pieces` (`toPieces`, `fromPieces`, `paraList`, `mergePiece`, `setAt`), `util/Js` (text, numbers and JSON as JavaScript writes them, so files come out the same to the byte).
- **How they were compared:** `src/test/checks/rules/` runs the page's own functions in Node on invented stories (good, old, spoiled, past every limit) and Java must answer the same to the letter. About 85,000 cases were the same on 2026-12-25; 106 are kept in `src/test/resources/rules/cases.jsonl` for every run.
- **A rule is in two places, and stays so:** the page draws, splits its Undo steps and merges by them while you type, the server checks and saves by them. Change both and make the cases again (`src/test/checks/rules/README.md`); server group `rules` fails when the page's changed alone.
- **Different on purpose, only for nonsense no story has:** a symbol part called `__proto__` is dropped (the page keeps it), and an empty text where a character or chapter should be is refused with another reason.
- Done in step 3: which files a save writes and in what order, whose change it was (`_by`, `_at`, `_parent`, `_merged`), and merging into the Undo history. `Split` always has every text at hand: a caller must read a thing's texts before splitting it, or leave its `bodies/` and `snaps/` files alone.

## The changing addresses (step 3)
All under `/api/stories/<story>/drafts`, with the secret and the page's `X-TL: 1` header. Every answer of a draft has `unsaved` (files), `undo` and `redo` (steps).

| Request | What it does |
|---|---|
| `GET` (itself) | `drafts` with something unsaved: `id`, `by`, `at`, `files` |
| `POST` (itself) `{by}` | A new draft: `id` |
| `GET /<id>` | `files` that differ from the disk's (`null`: taken away) and `bases`, what each was built on; for a page that opens also `steps` (every step), `built` and `stale` (files changed on disk since) |
| `POST /<id>/step` `{files, bases}` | One Undo step of changed files, as the page splits them |
| `POST /<id>/all` `{steps, now, bases}` | The whole draft as the page has it, after a save or a merge (its log begins again) |
| `POST /<id>/undo`, `redo` | `files` that are different now |
| `POST /<id>/save` `{by, merge?, merged?, force?, backup?, fresh?}` | `files` written, `changed` (files the page must take over: merged or tidied), `from` (whose changes), `lost`; or `conflicts`, `busy`, `error` |
| `POST /<id>/discard` | Throws it away |
| `POST /<id>/take` | The same draft under a new id, for a window that takes over a closed one's; the old id is gone |
| `POST /<id>/chapters`, `PUT` or `DELETE /<id>/chapters/<id>` | Adds, changes (only the fields given; `null` takes one away; `after`: where in the order) or takes away. The same for `scenes/<chapter>[/<scene>]`, `characters`, `belongings`, `locations`, `storylines`, `relationships`, `callbacks`, `arcs`, `subarcs` |
| `PUT /<id>/chapters/<id>/texts/<column>` `{text}` | One text of a chapter, character, belonging or location |
| `POST`, `DELETE /<id>/positions` `{character or belonging, chapter, scene?, place or holder}` | Who is where from there on |
| `PUT /<id>/title` `{title}` | The story's title |

- A draft is a log in `.drafts/<story>/<id>.log` beside the stories, one line per change. One with nothing unsaved is tidied away after a day; one from before a restore, or of another story that had the folder's name, is not offered.
- To settle a conflict: a `step` with the merged file and `bases` = the other writer's file as `conflicts` gave it, then `save` again.

## Saving and the rest (step 5)
**A save of the page is one request**, `POST …/drafts/<id>/save`: the server has the edits already, writes the files that changed and answers their stamps. With `merge: false` (the page) it never merges by itself: it answers `conflicts` with what is on disk (a chapter's text always with its list of scenes), the page merges as it always did, asks about what both changed, and saves again. `force` `{file: stamp}` are files to write even if they didn't change; `fresh`: the page opened the story while it was still one file. A draft remembers which restore its window was opened after (`restored`), so one opened before a restore can't save over it.

| Request, under `/api/stories` | Answer |
|---|---|
| `POST` (itself) `{title, demo}` | A new story: `open` (its folder) |
| `PUT /<story>` `{title}`, `POST /<story>/copy`, `DELETE /<story>` | Renames, copies, moves to the Trash |
| `GET /<story>/files/<file>` | One of the story's files as it is on disk: `text` (`null`: not there), `stamp`, `fp` |
| `POST /<story>/stamps` `{paths}` | `stamps` of these files |
| `GET /<story>/lost`; `GET` or `DELETE /<story>/lost/<copy>` | Saves and synced copies nobody merged; one such copy |
| `POST /<story>/people` `{me, leave?}` | `people` who have the story open |
| `POST /<story>/backups/<backup>/restore` `{writer}` | Goes back to it |
| `POST /<story>/addons/<request>` | What an add-on answers (AI agents: `suggestions`, `suggestion {name}`) |

Pictures (`/api/image/<story>`, `/img/…`) and the read-only copy (`/api/viewable/<story>`) stayed as they were. `POST /api/test/call/<story>` `{op, …}` is one step of a save by itself (another computer's), only on a server started with `SCRIPTORIUM_CHECKS=1`.

## How the pages are split (step 4)
- Each view but the table is already an add-on the rest of the page can do without, so the server makes one page per view by leaving the other views' add-ons out. The copy a reader opens without the app stays one file with every view.
- `/story/<name>/<view>`; old links (`/story/<name>`, `?view=…`) forward. Going to another view is `goPage(href)`: it waits until the server has the draft, then opens the page without asking.
- Page checks that change view are in parts, one for each page.
- Known: with unsaved edits the browser asks before Back or Reload, though nothing would be lost. It cannot tell them from closing the tab, where the edits would only be on the server.
