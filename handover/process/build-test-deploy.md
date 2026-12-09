# Building, testing and deploying Scriptorium

> **Since 2026-12-09:** two builds. `python3 mac-app/src/build.py` → `mac-app/Scriptorium.app` and `mac-app/AI-IMPORT-SKILL.md` (steps `sync_rules`, `check_css`, `write_ai_guide`, `build_app`). `python3 web/src/build.py` → `web/site/` (the website, was `web/`), `web/scriptorium.py`, `web/AI-IMPORT-SKILL.md` (`--web`: only the site). Settings: `web/settings.txt`. Deploy: `web/deploy-web.sh` uploads `web/site`. Local website: `python3 web/src/serve-web.py`. The table below names the old single build's steps; each now lives in the build of the folder it serves.


## Build
`python3 app-src/build.py` (from `Scriptorium/`) builds everything; `--web` builds only the website.
| Step (function) | Produces |
|---|---|
| `check_css` | refuses CSS mistakes |
| `embed_script` | `scriptorium.py` from `scriptorium.src.py` with the page, the stories screen (`home_html(inline_icon=True)`), the demo story and the icon inside |
| `build_web` | `web/`: `index.html` (front page), `choose-story.html`, `story-page.html`, `home-page.html`, `import.html` (guide rendered by `md_html`), `privacy.html`, `404.html`, `/homepage/<route>` copies, `img/` (WebP screenshots), `video/` clips, icons, `config.js` (from `settings.txt` via `read_settings` / `config_js`), `AI-IMPORT-SKILL.md` |
| `write_ai_guide` | `AI-IMPORT-SKILL.md` next to the app and in `web/`, from `page/ai-guide.md` |
| `build_app` | `Scriptorium.app` (swiftc, codesign ad hoc, icon via `icons.py`), with the joined page (`page_html()`, as Resources/template.html), `home.html`, `demo-story.json` in Resources |

Needs: swiftc (Xcode tools), codesign, iconutil, Python 3.11 with Pillow.

## Tests
- **After a change, run `python3 tests/run-tests.py --changed`** (the owner's rule, 2026-12-08): only the tests of the files changed since the tests last passed (`tests/test-map.json` says which; a shared or unmapped file runs everything; the record is `tests/.last-pass.json`, not in git). Everything runs by itself once in a while: after 10 such runs or 7 days (`tests/.last-full.json`). No tests on commit.
- `python3 tests/run-tests.py` (all, ~800 checks; `-k <words>` runs matching tests; `--keep` keeps temp folders):
  - **Page tests in the real Mac app engine**: each entry of `TESTS` = (name, kind `story|lib|multi`, setup function writing scratch data, JS scripts in `tests/scripts/`, optional verify function reading the files afterwards). The app runs offscreen with `--test-script`; scripts use `window.__tlTest` and report with `postMessage({type:'testNote', text: JSON})`.
  - `python_tool_checks`: the local server end to end (HTTP requests: token, host names, saves, ops, versions, presence, suggestions).
  - `web_checks`: the built website files.
- `node tests/webstore-test.js` (~196 checks): the web store against an in-memory folder and against `fake-drive.js` (Google Drive).
- Fixtures: `tests/fixtures/salt-road.json` (the sample story *The Salt Road*). Screenshot and clip makers: `tests/make-screenshots.py`, `tests/make-videos.py`.
- Adding a test: write `tests/scripts/<name>.js`, add a `TESTS` entry (setup on scratch data, never `user-data/`).

## Checking by hand
- **Mac app, offscreen:** `./Scriptorium.app/Contents/MacOS/Scriptorium --library <scratch stories folder> --test-script <script.js> --size 1200x780 --snapshot <prefix>` writes `<prefix>-final.png`. `--data-dir <scratch story>` opens one story.
- **Local server:** `TIMELINE_DATA_DIR=<scratch> python3 scriptorium.py --serve --port <n> --no-open`, open the printed link in the browser pane.
- **Website:** `python3 app-src/serve-web.py <port>` serves `web/` with clean addresses at `http://scriptorium.localhost:<port>/`; add `?store=test` to use the browser's test storage.

## Settings
`settings.txt` (gitignored; template `app-src/web-settings.txt`, keys in `SETTING_KEYS` in build.py): Google client ID and Google's addresses, feedback form link, contact. Missing values switch the feature off (for example no Drive without a client ID). New outside addresses go here, never into code.

## Deploying the website
`./deploy-web.sh [project-name]`: builds `web/` and uploads it to **Cloudflare Pages** by direct upload with `npx wrangler` (one-time `npx wrangler login`). No git involved. Only when the owner asks. Google sign-in needs the site's address added to the Google client's allowed origins.

## The build's in-step checks (2026-11-30)
- `page_html()` joins `app-src/page/` (refuses a script part that `page.html` doesn't include).
- `sync_rules()` writes `storage-rules.json` into main.swift, scriptorium.src.py and webstore.js (between `rules: begin` / `rules: end`); `sync_fingerprint()` copies the SHA-256 block from the page into webstore.js. Both run first in every build; `tests/run-tests.py` fails if either is out of step.
- `app-src/tools/split-long-lines.js` (run with `node --expose-internals`) splits long one-line statements and proves the syntax tree is unchanged.
