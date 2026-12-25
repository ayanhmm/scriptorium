# If something looks wrong, and how it is built

## 21. If something looks wrong

- **Nothing happens when I click the chart:** turn Edit on (✎ Edit on the chart) and pick a person first (Cast list or their line). The chip at the top shows who is picked.
- **I clicked a mark and nothing moved:** by design. Drag the mark to move it; ⌥-click removes it.
- **"NOT SAVED" in the top bar:** read the message. Usually the Desktop-folder permission was refused: allow it in System Settings → Privacy & Security → Files and Folders.
- **A red box under the top bar:** something failed (a save, a request, a file that could not be read). It goes by itself after about 8 seconds, or with ×; the pointer on it keeps it. **Copy full error** copies what failed, the request, its status and answer, the time and the page (never the secret link or your story's words), to paste into a message. **"Scriptorium isn't answering"** stays until it answers again: start it again; your edits stay on the page meanwhile.
- **On Windows, "another program is using …":** a virus scanner or a syncing service (OneDrive, Google Drive) is holding one of the story's files. Scriptorium has already tried for two seconds; press Save again in a moment. If it keeps happening, tell that program to leave `user-data/` alone.
- **On Windows, the window closes or says Java is missing:** install Java 21 with `winget install EclipseAdoptium.Temurin.21.JDK`, open a new window, and start it again.
- **I cannot tell two people apart:** click a name to select them, rest the pointer on a shared mark to fan the names out, or give one a custom colour (section 10).
- **Someone vanished:** look at their box in the Cast list. Empty means hidden: click it. A dashed ＋ means a filter, their group or the chapter focus is keeping them off the chart: click it to add them, or press *Show everyone* in Filters.
- **The old chart from before the redesign:** it is kept for reference in `user-data/backups/` as `data-before-reset-*.json`. It uses an older format that the app cannot import.

## 22. For the curious: how it is built, and its checks

Scriptorium in Java is a small Java 21 server with no libraries (`src/main/java/scriptorium/`: a package per feature) around the story page, which it puts together from its parts in `static/page/` when it starts, the stories screen (`static/home.html`) and the website's pages (`static/`). Seven features are add-ons (`user-additional-features/`); Maps, Connections, the scene board and the writing desk can also run on their own with the `start.sh` (or `start.bat`) in their folder, keeping their stories in that folder's `user-data/`. `./run.sh` compiles the Java (and each add-on's) whenever it changed, then starts the server; it never touches your stories.

**Checks.** From the Scriptorium folder: `python3 src/test/checks/api_test.py --changed` runs the server's checks for what changed, and `python3 src/test/checks/page_test.py --changed` the page's checks in a headless Chrome (each runs everything once in a while; see `src/test/checks/README.md`).

**Your stories are data, not code.** Nothing in the app is specific to one story. A story's name (rename it with **File ▸ Rename Story…** or **Rename** on its card), its characters, locations, belongings, groups, storylines, chapters, scenes, relationships and every setting live in its own folder, `user-data/<story>/data.json`; the name appears in the heading, the window title and the exports (story bible, manuscript, copies). A new copy of the app starts with no stories, and shows only the **New story** card.

**Paths are relative.** The server finds its stories in the `user-data/` folder in the Scriptorium folder (or `--data-dir`), never at a path fixed at build time, so you can move or copy the whole folder anywhere. It keeps one stories folder.

**History and git.** [CHANGELOG.md](CHANGELOG.md) lists every step of building web-java; the Scriptorium folder's [changelog](../creation-context/changelog.md) lists every feature of the app in the order it was built. [COMMIT-PLAN.md](../COMMIT-PLAN.md) says what goes into each commit when the project is put on GitHub (private repository, `timeline/` as its root; `.gitignore` keeps your `user-data/` out). The saved states it uses are in `history/`.
