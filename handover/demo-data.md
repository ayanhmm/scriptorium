# What is in `Scriptorium/user-data/`

| Folder | What | Safe to delete? |
|---|---|---|
| `my-story/` | **the owner's real story** (layout 4). Never touched by tests; never described in these notes. | **No** |
| `suggestions-demo/` | Demo story (*Suggestions Demo*: the sample *Salt Road* with only chapters and scenes, no plan), made 2026-11-26 to try agent suggestions | Yes |
| `the-lantern-keeper/` | Empty demo story, the target of the import demo | Yes |
| `agent-suggestions/` | Demo suggestion sets: `suggestions-demo/build-the-plan/` (the full plan, one reworded line to show the warning, questions), `the-lantern-keeper/import-from-pdf/` (a short story to import), `my-story/demo-plan-1/` (12 demo changes to the owner's story, everything marked "(demo)") | Yes (the whole folder) |
| `.DS_Store` | macOS | — |

`user-data/` is gitignored: nothing here is in the git history. Scratch copies for tests live in Claude's scratchpad or temporary folders, never here.
