# scriptorium

The server, a package per feature. A request goes: `web` → a feature's `api` → its `service` → `store/dao` → files on disk.

| Folder | What it does |
|---|---|
| `web/` | Which address does what; `web/stories/` the addresses under `/api/stories/` |
| `library/` | The stories and the stories screen's requests |
| `story/` | What is in a story, one thing at a time (reading) |
| `draft/` | Edits not saved yet, with Undo; one thing changed at a time; saving them |
| `saving/` | The steps of a save, file by file: the turn, stamps, versions; lost saves, who else is here |
| `turns/` | One save at a time for each story |
| `history/` | Kept versions, lost saves, backups |
| `restore/` | Settings ▸ Restore a previous version…: the backups list, the restore, the repair at start |
| `sharing/` | Who else has a story open, syncing services' copies |
| `pages/` | The story page and the stories screen |
| `website/` | The front page, privacy and import pages |
| `guide/` | The user's guide, the page `/guide` (docs/guide/) |
| `link/` | The secret in the link that opens the app, kept between starts |
| `flags/` | Feature flags: which add-ons are switched on |
| `addons/` | Loading add-ons; `plugin/` is what an add-on's Java uses |
| `store/` | Files on disk; `dao/` knows where everything lives |
| `config/`, `http/`, `util/` | Settings, one request, small helpers |

Here: `Main` (start), `App` (builds the parts and joins them), `CommandLine` (--list, --viewable), `Host` (what add-ons get).

The layout check (`src/test/run.sh java layout_guard`) keeps it this way: an `api` uses only `util` and `http`; only a DAO builds a path; only `web` knows addresses; no two packages use each other.
