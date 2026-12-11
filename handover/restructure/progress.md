# Restructure: where it stands

The plan: [plan-2026-12-11.md](plan-2026-12-11.md). The owner approved it on 2026-12-11 ("Yes, start") with the recommended choices: server tests rewritten in Java (batch 12), one handover here, settings as JSON with his own values in `user-data/configs/` (batch 10).

**How each batch is done:** built and checked in a scratch copy, copied into `web-java/` only when everything passes, committed only after the owner approves.

## Batches 1–4 (2026-12-11): the guard and the whole frontend

| Batch | What changed |
|---|---|
| 1 | `src/test/` with `run.sh` (the one command), a layout guard (`java/scriptorium/layout/`; today's breaks listed in `resources/layout-known-breaks.txt`, 31 at the start, 26 after batch 4) and a file-read check (`resources/read-counts.txt`). In the app: `ReadCounter`, and `/api/test/reads` which exists only with `SCRIPTORIUM_COUNT_READS=1`. |
| 2 | `static/page/style.css` → 13 files in `static/page/css/`. `Pages.java` now looks for unlisted parts in `css/` and in every folder of `js/`. |
| 3 | The 40 page scripts → 65 files in 13 folders under `static/page/js/` (see its README). Largest now 334 lines (`checks/story-checks.js`, one function). |
| 4 | Add-on scripts: maps → 9 files, timeline chart → 6, writing desk → 4, scene board → 3. |

**Checks (2026-12-11):** layout guard and read counts 14/14, server 257/257, page 612/612 (440 s; before 498 s). Copied into `web-java/` and identical to the checked copy. Committed locally 2026-12-11 with the owner's yes.

Over 500 lines now: only `tests/api_test.py`, `tests/page_test.py` (batch 12) and `Store.java` (batch 7).

**Proof that nothing changed:** the assembled story page was compared byte for byte with the old one, with every add-on and without each one (identical after batches 2 and 3; after batch 4 the only difference is two comments that name moved files).

## File names that changed (for other sessions)

- `static/page/js/NN-name.js` → `static/page/js/<folder>/<name>.js`; `style.css` → `css/*.css`.
- `user-additional-features/maps/page/maps.js` → `page/{shapes,view,side-panel,symbols,places-pins,journeys,export,editing,wiring}.js`.
- Timeline chart, writing desk and scene board scripts likewise (see each `addon.json`).

## Next

Batches 5–8 (the Java into packages), then 9–13. See the plan.

## Noticed, for later (not part of this)

(none yet)
