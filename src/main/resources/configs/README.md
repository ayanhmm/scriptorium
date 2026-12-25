# configs

The app's built-in settings and data, one small file each, read once when the server starts by `scriptorium.config` (`Config`, `JsonSettings`, `StorageRules`). Nothing here is a user's: stories live in `user-data/`, and this computer's own settings in `user-data/.settings/configs/` (JSON files of the same names as below, holding only the values that differ; not in git). An older `settings.txt` is still read, between the built-in values and the owner's JSON; it is no longer made. `--port` at start comes before all of them.

| File | What it holds |
|---|---|
| `server.json` | How the server runs: the port, and the request limits per caller per minute (0 = no limit). |
| `addresses.json` | Every address outside this computer that the pages use (Google Drive, the feedback form, the contact email). |
| `storage-rules.json` | The story format's rules: which files make up a story, how kept versions are named, the limits. The page's own limits must agree (a test checks). |
| `features/feature-flags.json` | The add-ons and whether each is allowed on this copy, and the app's own parts it allows (`builtin`: Developer tools) (Site Settings ▸ Feature flags; `scriptorium.flags`). |
| `demo-story.json` | The example story a new story can start from. |

Moved here from `defaults/` on 2026-12-24, as Pixel Studios keeps its configs (`src/main/resources/configs/`). Tests: `src/test/checks/api_test.py` (groups `settings`, `basics`, `library`).
