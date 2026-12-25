# web/stories

The addresses of everything in a story, `/api/stories/…`. Each class only turns addresses into questions for a feature's `api`; `Address` takes an address apart.

- `StoriesApi`: reading a story thing by thing (GET). Asks `story`, `history`, `restore`.
- `DraftsApi`: unsaved edits, Undo, changing one thing, saving. Asks `draft`.
- `WindowApi`: what an open window asks about the files and about others: a file, stamps, lost saves, people, restoring a backup, an add-on's requests. Asks `saving`, `addons`.
- `ShelfApi`: a new story, renaming, copying, deleting. Asks `library`.

Every address with its answer: [the plan](../../../../../../docs/creation-context/plan-2026-12-25-pages-and-apis.md). Server groups `read_api`, `drafts`, `window`, `library`.
