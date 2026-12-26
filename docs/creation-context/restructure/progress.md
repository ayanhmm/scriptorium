# Restructure: where it stands

The plan: [plan-2026-12-11.md](plan-2026-12-11.md). The owner approved it on 2026-12-11 ("Yes, start") with the recommended choices: server tests rewritten in Java (batch 12), one handover here, settings as JSON with his own values in `user-data/configs/` (batch 10).

**How each batch is done:** built and checked in a scratch copy, copied into the Scriptorium folder only when everything passes, committed only after the owner approves.

## Batches 1–4 (2026-12-11): the guard and the whole frontend

| Batch | What changed |
|---|---|
| 1 | `src/test/` with `run.sh` (the one command), a layout guard (`java/scriptorium/layout/`; today's breaks listed in `resources/layout-known-breaks.txt`, 31 at the start, 26 after batch 4) and a file-read check (`resources/read-counts.txt`). In the app: `ReadCounter`, and `/api/test/reads` which exists only with `SCRIPTORIUM_COUNT_READS=1`. |
| 2 | `static/page/style.css` → 13 files in `static/page/css/`. `Pages.java` now looks for unlisted parts in `css/` and in every folder of `js/`. |
| 3 | The 40 page scripts → 65 files in 13 folders under `static/page/js/` (see its README). Largest now 334 lines (`checks/story-checks.js`, one function). |
| 4 | Add-on scripts: maps → 9 files, timeline chart → 6, writing desk → 4, scene board → 3. |

**Checks (2026-12-11):** layout guard and read counts 14/14, server 257/257, page 612/612 (440 s; before 498 s). Copied into the Scriptorium folder and identical to the checked copy. Committed locally 2026-12-11 with the owner's yes.

**Proof that nothing changed:** the assembled story page was compared byte for byte with the old one, with every add-on and without each one (identical after batches 2 and 3; after batch 4 the only difference is two comments that name moved files).

## Batches 5–8 (2026-12-11): the Java in packages

| Batch | What changed |
|---|---|
| 5 | `util/`, `config/`, `http/`, `store/`. |
| 6 | `web/`: `RequestExecutor` (this Mac only, every error gets an answer), `Router`, one small `Route` class per group of addresses. |
| 7 | A package per feature (`library`, `saving`, `turns`, `history`, `sharing`, `pages`, `website`, `addons`), each `api/` + `service/`; every file path is built in `store/dao/` (the app's own files in `store/dao/app/`). `App` joins the parts. `Store` (549 lines), `Library`, `Versions`, `Pages`, `Site`, `AddOns` and the old `App` routes are gone. The largest Java file is now under 300 lines. |
| 8 | Add-on Java in packages `scriptorium.addon.<name>`, each with its own DAO. |

**Committed locally 2026-12-11** with the owner's yes.

**Checks:** layout, read counts and start-up 16/16; server 257/257; page 612/612 (the first full run had 2 timing failures on a busy Mac, both passed alone and in the second full run); 89 requests and `--list`/`--viewable` answered the same by the old and the new server (only random picture names and the key order of two-field replies differ).

**Speed:** old and new run side by side, every typical request within 4%. Memory within 1%. Startup 474 ms → 235 ms.

**One fix found on the way:** `run.sh` ran `shasum` once per source file at every start, which with 106 classes made starting take 1.6 s. Now once for all; `RunScriptTest` fails on the old script.

## File names that changed (for other sessions)

- Java: `scriptorium/Store.java` → `saving/`, `turns/`, `sharing/`; `Library` → `library/`; `Versions` → `history/`; `Pages` → `pages/`; `Site` → `website/` and `web/WebsiteRoute`, `web/AssetRoute`; `AddOns` → `addons/`; `Rules` → `config/StorageRules`; `Json` → `util/`; `Http` → `http/`; `Disk` → `store/`. The map: `src/main/java/scriptorium/README.md`.
- An add-on's server class now implements `scriptorium.addons.plugin.AddOnServer` (was `AddOns.Server`), is started with an `AddOnHost` (was `App`), and `addon.json` names it `scriptorium.addon.<name>.<Class>`.

- `static/page/js/NN-name.js` → `static/page/js/<folder>/<name>.js`; `style.css` → `css/*.css`.
- `user-additional-features/maps/page/maps.js` → `page/{shapes,view,side-panel,symbols,places-pins,journeys,export,editing,wiring}.js`.
- Timeline chart, writing desk and scene board scripts likewise (see each `addon.json`).

## Batches 9–13: done

| Batch | Where it was done |
|---|---|
| 9 | Field-name constants: `scriptorium.fields` (2026-12-26, five leftovers A3). Typed settings readers came with the JSON settings. |
| 10 | Configs as JSON, `settings.txt` retired (Pixel Studios item 14, 2026-12-25). |
| 11 | Rate limit (item 13, 2026-12-25) and the slow-request log (A2, 2026-12-26). |
| 12 | Tests into `src/test`: every server check in Java, the Python ones in `archive/deprecated-python-based/` (A1, 2026-12-26). |
| 13 | READMEs, this table (2026-12-26). |

## Before and after

Measured with [measure.py](measure.py), three runs of each copy one after the other on the same machine with nothing else running; the middle of the three is shown. The first column is the plan's, on the owner's Mac, and is not comparable with the other two: another machine, and the old addresses (`/api/call/<story>`) that are gone since the pages-and-apis plan. `measure.py` itself was fixed on 2026-12-26 for today's addresses (a save is now a draft, one step and a save) and to stop its last server when a request fails.

| What | Mac (2026-12-11, before) | Cloud Linux, 4 CPUs: `3d504cd` | Cloud Linux, 4 CPUs: this branch |
|---|---|---|---|
| Server checks | 257 of 257, 41 s (Python) | 731 of 731, 3 min 49 s (Python) | 732 of 732, 2 min 21 s (Java) |
| Page checks | 612 of 612, 498 s | 1162 of 1162, 13 min 44 s | 1190 of 1190 |
| Startup (median of 5) | 462 ms | 326 ms | 321 ms |
| Memory after startup / after typical requests | 61.3 / 73.7 MB | 60.4 / 69.3 MB | 60.4 / 69.4 MB |
| Compiled classes | 21 | 221 | 231 |
| Stories screen · open a story · front page | 0.81 · 9.04 · 0.28 ms | 2.08 · 0.99 · 1.36 ms | 2.11 · 0.93 · 1.43 ms |
| Read a file · file stamps · lost-save checks · presence | 0.34 · 0.25 · 2.22 · 0.53 ms | 1.21 · 1.02 · 1.69 · 1.40 ms | 1.18 · 1.02 · 1.68 · 1.43 ms |
| A whole save · history list | 2.38 · 0.29 ms | 13.02 · 1.35 ms | 12.94 · 1.38 ms |
| Map symbols · AI suggestions (add-ons) | 0.43 · 0.19 ms | 1.04 · 0.78 ms | 1.06 · 0.79 ms |
| Code files (not `archive/` or `docs/`) | | 582: 5 over 300 lines, none over 500 | 631: 4 over 300 lines, none over 500 |

Every request of this branch is within the spread of the three runs of `3d504cd` (a few hundredths of a millisecond). The ten more classes are `scriptorium.fields`. Over 300 lines still: `static/landing.html` (476), `src/test/checks/page_test.py` (424), `page_story_setups.py` (367), `static/page/js/checks/story-checks.js` (334, one function).

## Noticed, for later (not part of this)

- Two page checks are sensitive to timing and failed once on a busy Mac: "renaming by capitals only" (fourth review) and "a new story saved from two windows" (its other window writes after a fixed 6 seconds).
