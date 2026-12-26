# Building, testing and deploying Scriptorium

## The Java app (the one kept up)
- **Build and start:** `./run.sh` (compiles with javac when a source changed; `--build-only`, `--port <n>`, `--no-open`). Needs Java 21.
- **Checks:** `src/test/run.sh` (all), `src/test/run.sh java` (the Java groups), `src/test/run.sh server [group …]` (the server groups, in Java), `src/test/run.sh --changed`, `src/test/run.sh --files a b …` (what the test maps give those files; `--list --files` only names them), `src/test/run.sh --make-map [--partial | --check]`, `src/test/checks/page_test.py -k <words>`. The old Python server checks, kept as they were: `python3 archive/deprecated-python-based/checks/api_test.py`. Two runs at once need a `TMPDIR` each.
- **By hand:** a scratch stories folder and a free port, as in [../start-here.md](../start-here.md).

> **Since 2026-12-16 the Java app is the only version kept up** (see [../start-here.md](../start-here.md) for its layout and [../web-java.md](../web-java.md) for how it is made). What follows describes the frozen Mac app and website in `archive/`; what it says about the page and the story files still holds, with the page's parts now in `static/page/js/<folder>/`.

Two folders, each built and tested on its own (since 2026-12-09; rewritten for that layout by review 2026-12-09 mac/web #43). Use `/usr/local/bin/python3` (3.11 with Pillow).

## Build
- **Mac app:** `python3 mac-app/src/build.py` → `mac-app/Scriptorium.app` and `mac-app/AI-IMPORT-SKILL.md`. Steps: `sync_rules` (storage-rules.json into main.swift and the page), `check_css`, `write_ai_guide`, `build_app` (swiftc, codesign ad hoc, icon via `icons.py`; the joined page as Resources/template.html, `home.html`, `demo-story.json`).
- **Website and local tool:** `python3 web/src/build.py` → `web/site/` (the static website: front page, `choose-story.html`, `story-page.html`, `home-page.html`, `import.html`, privacy, 404, `/homepage/<route>` copies, `webstore.js`, `webdrive.js`, `config.js` from `web/settings.txt`) and `web/scriptorium.py` (the local tool, built from `src/scriptorium.src.py` with the page, the stories screen, the demo story and the icon inside), plus `web/AI-IMPORT-SKILL.md`.
- Needs: swiftc (Xcode tools), codesign, iconutil (Mac app); Node 22 and Google Chrome for the website's page tests.

## Tests
- **After a change, run only what changed** (the owner's rule): `python3 mac-app/tests/run-tests.py --changed` and `python3 web/tests/run-tests.py --changed`. Each folder's `src/test/checks/test-map.json` says which tests a file needs; a shared or unmapped file runs everything; every 10 such runs or 7 days a full run comes by itself.
- **Everything:** `python3 mac-app/tests/run-tests.py` (page tests in the built Mac app, plus source checks) and `python3 web/tests/run-tests.py` (page tests in headless Chrome against the built website, `webstore-test.js` for the folder and Drive store, the local tool and its server, the website's files). `-k <words>` runs matching tests; `--keep` keeps scratch folders.
- Counts and what each test covers: [tests.md](tests.md).

## Checking by hand
- **Mac app, offscreen:** `mac-app/Scriptorium.app/Contents/MacOS/Scriptorium --library <scratch stories folder> --test-script <script.js> --size 1200x780 --snapshot <prefix>` writes `<prefix>-final.png`; `--data-dir <scratch story>` opens one story.
- **Local server:** `TIMELINE_DATA_DIR=<scratch> python3 web/scriptorium.py --serve --port <n> --no-open`, then open the printed link (its secret is a cookie named after the port).
- **Website:** `python3 web/src/serve-web.py <port>` serves `web/site/` with clean addresses at `http://scriptorium.localhost:<port>/` (port 0: any free one, printed); add `?store=test` for the browser's test storage.

## Settings
`web/settings.txt` (gitignored; template `web/src/web-settings.txt`, keys in `SETTING_KEYS` in `web/src/build.py`): Google client ID and Google's addresses, feedback form link, contact. A missing value switches its feature off (no Drive without a client ID).

## Deploying the website
`web/deploy-web.sh [project-name]` builds `web/site/` and uploads it to Cloudflare Pages with `npx wrangler` (one-time `npx wrangler login`). Only when the owner asks.

## The build's in-step checks
- `page_html()` joins `src/page/` (refuses a script part that `page.html` doesn't include); `check_css` refuses unbalanced CSS.
- `sync_rules()` writes `storage-rules.json` into each folder's own copies (main.swift and the page in mac-app; scriptorium.src.py, webstore.js and the page in web); the fingerprint block is copied from the page into webstore.js.
- `src/tools/split-long-lines.js` (run with `node --expose-internals`) splits long one-line statements and proves the syntax tree is unchanged.
