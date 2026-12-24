# Scriptorium: creation context (handover)

Everything about how Scriptorium was built, why, and how to keep working on it: a handover for future chats. **Don't read the whole folder.** Read this page, then [start-here.md](start-here.md), then only the files your task needs (table below).

**Scriptorium** is a story-planning and writing app: a timeline chart of who is where in every chapter, scenes, a writing desk, connections, a story bible, sharing one story safely among several writers, and AI help that only suggests. It runs as a **Mac app** (folder `mac-app/`), as a **website** and a **local server** in the browser (folder `web/`), and since 2026-12-09 as **Scriptorium in Java** (folder the Scriptorium folder: a Java 21 server with no libraries, serving the app and the website's pages, with seven features as add-ons). Since 2026-12-09 the two folders are separate, each with its own copy of the page, and neither needs the other. Built with Claude from 2026-11-16, for the owner's own story, but it knows nothing about any particular story.

**Paths:** files here written before 2026-12-09 say `app-src/…`, `src/test/checks/…`, `web/` (built site) and `user-data/`. Read them as `mac-app/src/…` or `web/src/…` (the file exists in each folder that uses it), `mac-app/tests/…` or `web/tests/…`, `web/site/`, and `mac-app/user-data/`.

## Where things are (2026-12-16)
- **The Java app is the Scriptorium folder itself** (`Scriptorium/`: `run.sh`, `src/`, `static/`, `user-additional-features/`, `src/test/checks/`). Before 2026-12-16 it was in `web-java/`. The Mac app and the Python website are in `archive/mac-app/` and `archive/web/` (frozen); the old three-version README and CHANGELOG are `archive/README.md` and `archive/CHANGELOG.md`. This handover is `docs/creation-context/` (it was `handover/`); the user's guide is `docs/guide/`.
- Older notes below and in the other files name `web-java/`, `handover/`, `docs/PLAN.md` (now [plan-2026-12-09-java-app.md](plan-2026-12-09-java-app.md)), `mac-app/` and `web/`: read them as the places above.

## Status (2026-12-09)
- **Only the Scriptorium folder is maintained from 2026-12-09 on.** `mac-app/` and `web/` (the Python website and local server) are frozen as they were that day; every later change goes to the Scriptorium folder only (see [web-java.md](web-java.md)). Both frozen READMEs say so at the top.
- Code: `<workspace>/Scriptorium/` (the Java app; the frozen `archive/mac-app/` and `archive/web/` build with their own `src/build.py`). This folder lives in `Scriptorium/docs/creation-context/` and is in git (moved out of the gitignored `mac-app/user-data/` on 2026-12-09, at the owner's word: "Move them into git").
- Last commit: `4005243` (2026-12-09: the web-java review's fixes ported to the website; `0c371ab` the same for the Mac app). Git is local only: **no git commands unless the owner asks; never push.**
- Tests (2026-12-09): `mac-app/tests/run-tests.py` → 575 of 575; `web/tests/run-tests.py` → 854/854 (the web page checks in headless Chrome plus the store, tool, server and site checks; see [process/tests.md](process/tests.md)); the Scriptorium folder → 238 server + 484 page checks. Each folder has its own `src/test/checks/prelude.js`.
- **Third review (2026-12-01):** 37 numbered findings in [log/code-review-2026-12-01.md](log/code-review-2026-12-01.md). 1–9 fixed 2026-12-02 (`6f1a584`); 10–37 fixed and committed (`c9db66a`).
- **Fourth review (2026-12-08), every review tool on the Mac:** 35 more findings (12 high: case-only rename deletes files, merge window wipes comments, symlinks in a shared folder, web tab locked after sign-in runs out…) in [log/code-review-2026-12-08.md](log/code-review-2026-12-08.md). **1–12 fixed and committed (`55cdfae`); 13–25 (medium) fixed and committed (`b1e2390`)**; 26–35 (low) fixed and committed (`dda64bc`), with a test for every recent fix.
- **web-java review (2026-12-09)** ([log/code-review-2026-12-09-web-java.md](log/code-review-2026-12-09-web-java.md)): all 35 handled in web-java (`beb05c3`, `8761abf`); the fixes that apply to the other two ported the same day: Mac app 1, 3, 4, 5, 21 (+ runner 11, 31) in `0c371ab`; website and local server 1, 3, 5 (server and folder/Drive store), 4, 17, 21 (server) (+ runner 11, 12, 31, 32) in `4005243`. The rest are Java- or add-on-only. 23 (local-time backup names) left as is in all three.
- **Mac app and web review (2026-12-09)**, after the ports: 43 findings (3 High: today's #1 port merges with no base so lines double; a merge window restores a stale copy; Mac Restore follows a planted shortcut) in [log/code-review-2026-12-09-mac-and-web.md](log/code-review-2026-12-09-mac-and-web.md); all 43 fixed and committed 2026-12-09 (1–21 in `4c2069d`, 22–43 next to it; each with a test that failed on the old code; Mac 575/575, web 854/854). web-java got these fixes the same day too: the page side in `989fe33`, the server side in Java after it.
- Pending: continuity checks (kept for later); a few suggestions not answered ([later-and-suggestions.md](later-and-suggestions.md)).

## Read only what you need
| If you need to… | Read |
|---|---|
| Pick the project up (first steps, rules, gotchas) | [start-here.md](start-here.md) — **always** |
| Lay out folders and code the way the owner likes (taken from Pixel Studios and the School Management App), and see how Scriptorium compares | [codebase-practices.md](codebase-practices.md) |
| See every feature with its date (the changelog; at the top of the folder until 2026-12-24) | [changelog.md](changelog.md) |
| Understand the shape of it (one page, three hosts, where files live, why this tech) | [architecture/overview.md](architecture/overview.md) |
| Change anything on screen (the page, the stories screen, website pages; map of functions; shared helpers) | [architecture/frontend.md](architecture/frontend.md) |
| Change how stories are stored, read or saved (Mac app, local server, web store; every request) | [architecture/backend.md](architecture/backend.md) |
| Touch the story files (layout 4, versions, locks, presence, suggestions folders) | [architecture/data-format.md](architecture/data-format.md) |
| Find a feature, its code and its test | [features/catalogue.md](features/catalogue.md) |
| Work on saving, merging, sharing, history, presence, autosave | [features/saving-and-sharing.md](features/saving-and-sharing.md) |
| Work on lazy loading and memory | [features/memory-and-loading.md](features/memory-and-loading.md) |
| Work on the AI guide or agent suggestions | [features/ai-and-suggestions.md](features/ai-and-suggestions.md) |
| Work on menus, folding, the look, wording, the website's pages | [features/menus-and-ui.md](features/menus-and-ui.md) |
| Build, check by hand, settings, deploy the website | [process/build-test-deploy.md](process/build-test-deploy.md) |
| Run, read or add tests | [process/tests.md](process/tests.md) |
| Know how the owner works on this project | [process/working-with-ayan.md](process/working-with-ayan.md) |
| Review a change before it's kept (a commit, a range, or work not committed: Scriptorium's "pull request"): what to read and check, how to run it, how to report | [pr-self-review.md](pr-self-review.md) |
| Know why something is the way it is (his decisions, dated) | [decisions.md](decisions.md) |
| Get the story of the build, day by day | [history.md](history.md) |
| See what's postponed, suggested or turned down | [later-and-suggestions.md](later-and-suggestions.md) |
| See the commits | [log/commits.md](log/commits.md) |
| See what each session asked and did | [log/session-log.md](log/session-log.md) |
| See the 2026-11-29 code review's changes | [log/code-review-2026-11-29.md](log/code-review-2026-11-29.md) |
| Know what's in `user-data/` (real story vs demo data) | [demo-data.md](demo-data.md) |
| Work on Scriptorium in Java (the Scriptorium folder): its plan, layout, add-ons, tests | [web-java.md](web-java.md) |
| Restructure the Scriptorium folder into layers and small files (approved 2026-12-11, in progress: see the plan and its [progress.md](restructure/progress.md)) | [restructure/plan-2026-12-11.md](restructure/plan-2026-12-11.md) |

## Elsewhere
- `mac-app/README.md` and `web/README.md`: the **user guides** (every feature as the user sees it). `Scriptorium/README.md`: a short map of the two folders. `Scriptorium/CHANGELOG.md`: every feature with its date.
- The owner's **preferences for any app** (rules, design, testing, pending ideas): `<workspace>/app creation via claude/README.md`. It also has a short summary of this project in `projects/scriptorium/`; this folder is the full version.

## Keep this folder alive
Update it in **every** task on Scriptorium: see [process/handover-upkeep.md](process/handover-upkeep.md). (This folder is in git: commit its changes with the code commits the owner asks for.)
