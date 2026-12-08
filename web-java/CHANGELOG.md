# Changelog: Scriptorium in Java (web-java/)

Every step of building it, dated, with what it gives you. The plan is [docs/PLAN.md](docs/PLAN.md).

## Step 1 · Skeleton: the Java server, the secret link, the stories screen
*2026-12-09*

- A new folder, `web-java/`, laid out like Pixel Studios: `src/main/java/scriptorium/` (the server), `static/` (the pages), `defaults/`, `user-additional-features/`, `user-data/` (your stories, not in git), `tests/`, `run.sh` and `start.command`.
- The page, the stories screen and the website pages are copied from `web/` **with their git history** (both copies trace back to the first commits; `web/` is unchanged).
- A Java 21 server with no libraries: it answers only this Mac (`127.0.0.1`, and only the names `scriptorium.localhost`, `localhost`, `127.0.0.1`; a page from another site is refused), and only a browser that opened the link it prints (a secret, kept as an HttpOnly cookie). It puts the story page together from its parts when it starts, and serves the stories screen (with the guide for AI agents) and the icons.
- `settings.txt` (made from the template the first time): the port and the website's addresses; lines it cannot use are named when it starts.
- Tests: `tests/api_test.py` (24 checks: the secret, host names, headers, icons, settings, the page's parts, the rules' limits, and that nothing points into `web/` or `mac-app/`), with `--changed` and `tests/test-map.json`.
