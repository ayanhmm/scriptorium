# Scriptorium

A story-planning app (who is where, when: a timeline chart, scenes, cast, notes and a writing desk), in two separate versions. Each folder stands on its own: its own sources, its own copy of the page, its own build and its own checks. Neither needs anything from the other.

| Folder | What it is | Build | Check |
|---|---|---|---|
| [`mac-app/`](mac-app/README.md) | The Mac app (Swift, a window around the page). Your stories live in `mac-app/user-data/`. | `python3 mac-app/src/build.py` | `python3 mac-app/tests/run-tests.py --changed` |
| [`web/`](web/README.md) | The website (plain files in `web/site/`, stories in a folder on your computer or your Google Drive) and the local browser tool (`web/scriptorium.py`). | `python3 web/src/build.py` | `python3 web/tests/run-tests.py --changed` |

Both read and write the same story format, so a story folder can be opened by either. A change to the page or the format that both should have is made in both folders (`mac-app/src/page/` and `web/src/page/`, `storage-rules.json` in each).

[CHANGELOG.md](CHANGELOG.md) lists every feature in the order it was built (paths before December 2026 refer to the old single `app-src/` folder).
