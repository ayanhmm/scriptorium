# configs

The app's built-in settings and data, one small file each, read once when the server starts by `scriptorium.config` (`Config`, `StorageRules`). Nothing here is a user's: stories live in `user-data/`, and this computer's own settings in `settings.txt` (made from the template the first time, not in git).

| File | What it holds |
|---|---|
| `settings-template.txt` | The template `settings.txt` is made from: the port, and the website's outside addresses. |
| `storage-rules.json` | The story format's rules: which files make up a story, how kept versions are named, the limits. The page's own limits must agree (a test checks). |
| `features/feature-flags.json` | The add-ons and whether each is allowed on this copy (Site Settings ▸ Feature flags; `scriptorium.flags`). |
| `demo-story.json` | The example story a new story can start from. |

Moved here from `defaults/` on 2026-12-24, as Pixel Studios keeps its configs (`src/main/resources/configs/`). Tests: `src/test/checks/api_test.py` (groups `settings`, `basics`, `library`).
