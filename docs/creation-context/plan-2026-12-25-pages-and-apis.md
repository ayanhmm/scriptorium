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
| 3 | Drafts, Undo, and the addresses that change things | Next |
| 4 | Split the pages, one at a time: Table, Connections, Scenes, Map, Writing, Chart | |
| 5 | Take out the old single page, `/api/call`, `/api/library`, `/api/versions/`, `/api/version/`, and what is left of the Mac app and website (`NATIVE`, `SERVER.web`) | |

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
- **Until step 5 a rule is in two places.** Change both and make the cases again (`src/test/checks/rules/README.md`); server group `rules` fails when the page's changed alone.
- **Different on purpose, only for nonsense no story has:** a symbol part called `__proto__` is dropped (the page keeps it), and an empty text where a character or chapter should be is refused with another reason.
- Left for step 3: which files a save writes and in what order, whose change it was (`_by`, `_at`, `_parent`, `_merged`), and merging into the Undo history. `Split` always has every text at hand: a caller must read a thing's texts before splitting it, or leave its `bodies/` and `snaps/` files alone.
