# testsupport

What the Java checks share.

- `Runner`, `Group`, `Checks`, `AppFolder`: the unit groups' runner (`scriptorium.AllTests`) and a group's checks. `Checks` can be keyed by sentence, as the Python checks were (`new Checks(true)`).
- `ServerRunner`: the server groups' runner (`scriptorium.ServerTests`, `src/test/run.sh server`): names, `--list`, `--changed` and `--files` (from `src/test/checks/test-map.json`), `--trace` for the maps, the records of what passed (`src/test/checks/.last-pass.json`, `.last-full.json`) and of what failed (`api-failed.txt` in `SCRIPTORIUM_TEST_RECORD`).
- `TestServer`: the real server on a scratch folder and a free port: any method, headers, raw bytes, extra settings and arguments, restart, what it printed, a clean stop. `RawHttp` sends requests as written, broken ones too; `Answer` is what came back.
- `StoryFixtures`, `Save`: the invented story and its layouts, writing the same bytes as `src/test/checks/storyfixtures.py`. `PyJson`, `Py`: JSON and values as Python's `json.dumps` and dicts gave them, so the checks compare the same text.
- `Kit`, `Sweep`, `Script`: starting the app's own scripts, the scratch folders (swept when old), and the Python and Node scripts some groups run.
