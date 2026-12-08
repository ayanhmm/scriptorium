# Changelog: Scriptorium in Java (web-java/)

Every step of building it, dated, with what it gives you. The plan is [docs/PLAN.md](docs/PLAN.md).

## Step 1 · Skeleton: the Java server, the secret link, the stories screen
*2026-12-09*

- A new folder, `web-java/`, laid out like Pixel Studios: `src/main/java/scriptorium/` (the server), `static/` (the pages), `defaults/`, `user-additional-features/`, `user-data/` (your stories, not in git), `tests/`, `run.sh` and `start.command`.
- The page, the stories screen and the website pages are copied from `web/` **with their git history** (both copies trace back to the first commits; `web/` is unchanged).
- A Java 21 server with no libraries: it answers only this Mac (`127.0.0.1`, and only the names `scriptorium.localhost`, `localhost`, `127.0.0.1`; a page from another site is refused), and only a browser that opened the link it prints (a secret, kept as an HttpOnly cookie). It puts the story page together from its parts when it starts, and serves the stories screen (with the guide for AI agents) and the icons.
- `settings.txt` (made from the template the first time): the port and the website's addresses; lines it cannot use are named when it starts.
- Tests: `tests/api_test.py` (24 checks: the secret, host names, headers, icons, settings, the page's parts, the rules' limits, and that nothing points into `web/` or `mac-app/`), with `--changed` and `tests/test-map.json`.

## Step 2 · The stories library
*2026-12-09*

- The stories screen lists your stories from `user-data/` (one folder each, any letters in the name; a folder starting with a dot is left alone), the one changed last first. Each card comes from the story's small `card.json` (title and number of chapters), so the screen never opens a story to list it; a missing, damaged or copied-in card is made again.
- **New story** (empty, or with the example's names), **Rename** (the folder keeps its name; the old title is kept as a version and the new one logged as built on it, so it is never found as a lost save; an older single-file story is kept whole first), **Duplicate** ("… copy", with every piece and picture; refused while the story's folder holds a shortcut), **Delete** (to the Mac's Trash, never gone for good).
- An older single story kept directly in `user-data/` gets a folder of its own when the server starts.
- In Java: `Library` (the stories), `Versions` (every saved version kept, lost saves found), `Disk` (writes that are whole or nothing and never follow a shortcut).
- Tests: 30 new checks (`library` group), on a scratch folder with a stand-in Trash; 54 in all.
