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
| 2 | The saving rules in Java (`validateData`, `toPieces`, paragraph ids, merging), compared with the page's results on the same stories | Next |
| 3 | Drafts, Undo, and the addresses that change things | |
| 4 | Split the pages, one at a time: Table, Connections, Scenes, Map, Writing, Chart | |
| 5 | Take out the old single page, `/api/call`, `/api/library`, `/api/versions/`, `/api/version/`, and what is left of the Mac app and website (`NATIVE`, `SERVER.web`) | |

## The reading addresses (step 1)
All `GET`, all under `/api/stories`, all need the secret (401 in JSON without it). Not there: 404 `{error}`. Damaged or too old: 500 `{error}` saying which file. Ids are percent-encoded, a character's or belonging's id is its name.

| Address | Answer |
|---|---|
| (itself) | `stories`: every story, as Home's cards |
| `/<story>` | `title` and how many chapters, scenes, words, characters, belongings, locations, storylines, maps |
| `/<story>/chapters`, `/chapters/<id>` | `chapters` (with `number`, `scenes`, `words`), `arcs`, `subarcs`; one: also `details`, `positions`, `belongingPositions` |
| `/<story>/scenes`, `/scenes/<chapter>/<id>` | `scenes` in reading order, with `words` and `preview`; one: with `text` and `snaps` |
| `/<story>/characters`, `belongings`, `locations`, and `/<id>` | `items`, `groups`; one: with `details` |
| `/<story>/positions`, `connections`, `storylines`, `maps`, `settings` | as they are in the story |
| `/<story>/history/<file>`, `/history/<file>/<version>` | `versions`; one: `text` |
| `/<story>/backups` | `backups` |

Known until step 2: what is read is not checked or upgraded as the page does when it opens a story, so a story written by hand or by an agent may lack what the page fills in (scene times, the usual columns and groups, "Not born" and "Dead"). A chapter whose plot is still one plain text, with no scenes, counts as having none.
