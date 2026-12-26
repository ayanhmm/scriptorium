# Scriptorium

A story-planning app (who is where, when: a timeline chart, scenes, cast, notes and a writing desk), in three separate versions. Each folder stands on its own: its own sources, its own copy of the page, its own build and its own checks. Neither needs anything from the other.

| Folder | What it is | Build | Check |
|---|---|---|---|
| [`mac-app/`](mac-app/README.md) | The Mac app (Swift, a window around the page). Your stories live in `mac-app/user-data/`. | `python3 mac-app/src/build.py` | `python3 mac-app/tests/run-tests.py --changed` |
| [`web/`](web/README.md) | The website (plain files in `web/site/`, stories in a folder on your computer or your Google Drive) and the local browser tool (`web/scriptorium.py`). | `python3 web/src/build.py` | `python3 web/tests/run-tests.py --changed` |
| [`web-java/`](web-java/README.md) | The same app with a **Java** server on this Mac (Java 21, no libraries): the stories screen, the story page and the website's pages, stories in `web-java/user-data/`; seven features are add-ons in `web-java/user-additional-features/`. | `./web-java/run.sh` (builds when the Java changed) | `python3 web-java/tests/api_test.py --changed` and `page_test.py --changed` |
| [`deprecated-python-based/`](deprecated-python-based/README.md) | The Scriptorium folder's server checks as they were in Python until 2026-12-26, kept when they became Java checks; not run by `src/test/run.sh` or GitHub, not kept up to date. | (none) | `python3 archive/deprecated-python-based/checks/api_test.py` |

All three read and write the same story format, so a story folder can be opened by any of them. A change to the page or the format that both should have is made in both folders (`mac-app/src/page/` and `web/src/page/`, `storage-rules.json` in each).

[CHANGELOG.md](CHANGELOG.md) lists every feature in the order it was built (paths before December 2026 refer to the old single `app-src/` folder).
