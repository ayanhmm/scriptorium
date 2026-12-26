# deprecated-python-based

The server checks as they were in Python until 2026-12-26 (`api_test.py`, `server_kit.py` and the `*_checks.py` files), moved here with `git mv` when they became Java checks (`src/test/java/`, run by `src/test/run.sh server`). They are **not** part of `src/test/run.sh` or GitHub's runs any more, and are not kept up to date: a check that fails here may only mean the app moved on. `checks/` has its own copy of the invented story (`storyfixtures.py`, `testkit.py`, `fixtures/salt-road.json`); the Node scripts some groups start, and the page checks the `runner` group looks at, stay in `src/test/checks/`.

From the Scriptorium folder, with Java 21 and Python 3.9+ (Node 22 for the groups that run Node scripts):

```bash
python3 archive/deprecated-python-based/checks/api_test.py            # every group;   … api_test.py basics   one group;   --list   the names
```

Its records of what passed are kept beside it (`.last-pass.json`, `.last-full.json`, not in git). What each check became in Java: `docs/creation-context/restructure/server-tests-in-java.md`.
