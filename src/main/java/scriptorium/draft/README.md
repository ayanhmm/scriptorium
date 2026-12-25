# draft

Edits that are not saved yet, kept by the server: `/api/stories/<story>/drafts/…` (`web/stories/DraftsApi`). A page can be left for another and nothing is lost, Undo included; only a save changes the story.

- `api/`: `Drafts`.
- `service/`: `DraftService` (each request; a draft is a log, a line for every change, in `.drafts/<story>/<id>.log` beside the stories), `Draft` (what the lines add up to: each file touched, what it was built on, and every step), `DraftSave` (a save: read the story again, `Combined` merges in what others changed, check it, write only the files that changed through `saving/`), `DiskStory` (the story as it is on disk now), `Edits` and `Things` (one thing added, changed or taken away), `Plain` (a file as a draft keeps it: no counts, no "saved by").

Uses `story/check` and `story/pieces` for the rules and `saving/` for the turn, stamps, history and backups. Tests: server group `drafts`.
