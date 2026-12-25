# story

What is in a story, one thing at a time: the answers of the `/api/stories/…` addresses.
- `api/`: `StoryReading`.
- `service/`: `StoryReadingService` (each answer), `BookFiles` (puts a story's files together and checks it) and `Book` (what it makes), `Counts` (each scene's words, kept beside it), `Scenes` (how a scene is told).
- [check/](check/README.md): is it a story, brought up to date.
- [pieces/](pieces/README.md): a story as its small files: splitting, joining, paragraph ids, merging.

It reads what is on disk and changes nothing. The page still saves with its own copy of the rules; the two are held to the same answers (`src/test/checks/rules/`), until step 5 of the [plan](../../../../../docs/creation-context/plan-2026-12-25-pages-and-apis.md).
