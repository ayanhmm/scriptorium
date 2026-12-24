# How the owner likes a codebase laid out

Notes taken on 2026-12-24 from two of his repos, so that Scriptorium (and the next app) starts the way he likes. Sources: Pixel Studios' `docs/creation-context/` (`rules.md`, `architecture.md`, `layers-plan-2026-12-11.md`, `pr-self-review.md`, `testing-and-running.md`) and its code, and the Java code of `ayanhmm/School-Management-App` (public). Where the two disagree, Pixel Studios is newer and wins.

## The folders (Pixel Studios)
- Top level is short: `run.sh`, `start.command`, `README.md` (a short front page), `LICENSE`/`NOTICE`, `src/`, `static/`, `user-additional-features/`, `docs/`, `archive/`.
- `src/main/java/<app>/` the server, `src/main/resources/` its built-in data (`configs/` one small JSON per thing, `templates/`, `seed/`), `src/test/` every test (Java code, `resources/`, `frontend/`, `test-map/`, `run.sh`).
- `docs/guide/` is the user's guide, one file per part. `docs/creation-context/` is everything else: rules, status, plans, reviews, history, changelog. Notes live there, not at the top of the repo.
- All user data in folders named `user-data/` (an add-on's too), ignored by git. Nothing personal in a public repo: no names, accounts, keys or `/Users/…` paths.
- Optional features are add-ons in `user-additional-features/<name>/` (`addon.json`, `server/`, `page/`, `resources/configs/`, tests next to `server/`). They stay independent: no add-on needs or names another; the app starts with any folder taken away.

## The code (Pixel Studios and the School app agree)
- **Layers, one way:** `web` (thin routes) → `<feature>.api` (interfaces + DTO records) → `<feature>.service` (interface + implementation) → `store.dao` (one DAO per saved thing; only DAOs know folder layouts) → `store`. `util`, `config` and `http` import nothing above them. The School app has the same idea as `api` → `models/MS` (interface + `impl`) → `models/DAO` → `databaseConnectivity`, with `models/DTO` and `models/validation` beside them.
- **Feature first:** a package per feature, each with its own `api/`, `service/`, `validation/`. A feature owns its data; others ask through its `api`. No two features use each other. No public static state that changes.
- **Settings are data, not code:** queries and settings in small JSON files under `resources/configs/`, read by a typed reader with defaults (the School app's `configs/reader` with `Config`, `ConfigLoader`, `ConfigRegistry`). Field names are constants.
- **No libraries** beyond the JDK (Pixel Studios, Scriptorium); the School app uses Maven.
- Package = folder; a README in every code folder (what it does, main classes, what it depends on and what uses it, where its tests are); no file over 500 lines. A `layout_guard` test enforces all of it.
- Generic backend (roles, kinds, formats; never a particular site or model in code). New big features opt-in. No hidden automatic behaviour. One name for a thing everywhere (screen, API, stored field, folder).

## How work is kept (Pixel Studios)
- Every fix has a test that fails on the old code; new test files go in the test map; run the tests that cover what changed, the full suite once in a while.
- Every change updates: the user guide, the agents' guide, and this folder (status, history, the topic file). He reviews before commits.
- PRs are reviewed by the recipe in [pr-self-review.md](pr-self-review.md): a numbered list, each finding checked in the code.
- Tests run on GitHub for every PR (`.github/workflows/tests.yml`); anything that needs the Mac is skipped and listed.

## Scriptorium against this (2026-12-24)
| Practice | Scriptorium |
|---|---|
| Layers web → api → service → dao → store, README per package, 500-line limit, guard test | Yes (`layout_guard`) |
| Add-ons in `user-additional-features/`, independent | Yes |
| `user-data/` ignored, no `/Users/` paths | Yes |
| Built-in data in `src/main/resources/configs/` | **Done in this change** (was `defaults/`) |
| Notes in `docs/creation-context/` | **Done in this change** (the changelog was at the top) |
| Tests under `src/test/` | Not yet: the active checks are `tests/api_test.py` and `tests/page_test.py` (36 files name `tests/`); only the Java groups are in `src/test/`. A separate step. |
| `LICENSE` and `NOTICE` | Missing. Pixel Studios uses Apache 2.0; his call for Scriptorium, so not added. |
| Typed settings readers, field-name constants | Partly (`Config`, `StorageRules`); not checked file by file. |
| Request rate limit per caller | No (the server answers this computer only). |

Not moved into this folder, on purpose: each code folder's own `README.md` (the guard needs them where they are), `tests/README.md`, `user-additional-features/README.md`, and everything under `archive/` (frozen with its own notes).
