# Scriptorium

[![Tests](https://github.com/ayanhmm/scriptorium/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/ayanhmm/scriptorium/actions/workflows/tests.yml)

An app for planning and writing a story, in one place, in your web browser: the cast, the locations, the chapters and scenes, the storylines and the notes together, shown in several views (a timeline chart, a writing desk, a scene board, connections, maps). It runs only on your own computer (a Mac or a Windows PC), with a small **Java server** (Java 21, no libraries), and your stories stay on it as small files in `user-data/`. Nothing is sent anywhere.

## Install and run

**Needs:** Java 21 or newer (a JDK). Nothing else: no libraries, no Maven.

**On a Mac** double-click **`start.command`** in Finder, or from Terminal in this folder:

```bash
./run.sh --open
```

**On Windows** double-click **`start.bat`**, or in a Command Prompt in this folder run `run.bat --open`. If Java is missing it says how to install it.

The first start builds the Java (a few seconds), then your browser opens on the stories screen at `http://scriptorium.localhost:7466/`. The link it prints carries a secret: only a browser that opened that link can use the app. The link stays the same from start to start; *Site Settings ▸ Storage ▸ Make a new link* changes it. The port is set in `user-data/.settings/configs/server.json` (if it is busy, any free one is used and printed). To stop it, close the window or press `Ctrl+C`.

On the command line: `./run.sh --list` lists the stories; `./run.sh --viewable DIR` writes a viewable copy of each story into `DIR` (`--story NAME` for one). On Windows write `run.bat` for `./run.sh`; the options are the same.

To go back to an earlier version of a story, use **Settings ▸ Restore a previous version…** in the story page: it lists the story's backups, and keeps the version you have now first.

## Guides

The user's guide is in [docs/guide/](docs/guide/README.md): opening it, the chart, chapters and locations, people and groups, the details panel, the scenes board and maps, search and export, saving and undo, all shortcuts, and what to do when something looks wrong.

Notes for whoever builds on it (where things stand, rules, how it fits together, why) are in [docs/creation-context/](docs/creation-context/README.md). [docs/](docs/README.md) says what is where.

## What is in this folder

| Item | What it is |
|---|---|
| `start.command`, `run.sh` | Start it (double-click), or build if needed and start (`./run.sh [--open] [--port N]`). |
| `start.bat`, `run.bat` | The same two on Windows (`src/main/windows/` holds what they use). |
| **`user-data/`** | **Your stories: one folder per story** (not in git). The same story format as the old Mac app's and web version's. |
| `user-data/.settings/configs/` | This computer's own settings, as JSON with only the values that differ from the built-in ones: `server.json` (the port, the request limits) and `addresses.json` (the website's outside addresses). The built-in files, each with an `about` line, are in `src/main/resources/configs/`. An older `settings.txt` in the Scriptorium folder is still read (the JSON comes first; `--port` comes before both); it is no longer made, and never changed. Not in git. |
| `src/main/java/scriptorium/` | The server, a folder per feature ([its map](src/main/java/scriptorium/README.md)). |
| `src/test/` | All the checks; `src/test/run.sh` runs the Java groups (`java`) and then the Python ones. GitHub runs them on Linux for every pull request and every push to `main` (the badge above): every fifth PR the whole suite, the others only what the test maps give their changed files. |
| `src/test/checks/` | The server and page checks: `src/test/run.sh --changed` (the Java checks, the server's and the page's, in Chrome); see [src/test/checks/README.md](src/test/checks/README.md). |
| `static/` | The pages: the story page in parts (`page/`), the stories screen, the website pages, icons, pictures and clips. |
| `src/main/resources/configs/` | The settings template, the story format's rules, the example story. |
| `user-additional-features/` | The add-ons (optional features, one folder each: timeline chart, writing desk, scene board, storylines, connections, AI agents, pictures, maps). |
| `docs/` | The guide and the creation notes. |
| `archive/` | The Mac app and the Python web version, frozen on 2026-12-09, and the old three-version README (its CHANGELOG is [docs/creation-context/archive-changelog.md](docs/creation-context/archive-changelog.md)). Not maintained. |
| `build/` | The compiled Java (made by `run.sh`; not in git). |

Everything the app has gained is listed in [docs/creation-context/changelog.md](docs/creation-context/changelog.md).

## Licence

Apache License 2.0: see [LICENSE](LICENSE) and [NOTICE](NOTICE).
