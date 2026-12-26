# Checks (src/test/)

`src/test/run.sh` is the one command (Java unit groups, Java server groups, page checks); everything runs on scratch folders. `src/test/run.sh --files a b …` runs only the checks the test maps give those files (`--list --files` only says which), as GitHub does on most pull requests; `src/test/check-pages.sh` checks that the page's script parses. `src/test/run.sh --make-map` traces what each check runs into the test maps (`--partial`: only what is stale; `--check`: exit 2 when they need it). GitHub's runs: [docs/creation-context/process/tests.md](../../docs/creation-context/process/tests.md), "On GitHub".

| Where | What |
|---|---|
| `pictures/` | not checks: takes the pictures and clips of the guide and the intro page again ([its README](pictures/README.md)) |
| `java/scriptorium/` | the Java checks, mirroring `src/main`: `AllTests` (the unit groups: layout guard, read counts, rules…) and `ServerTests` (the server groups, which start the real server on a scratch folder; `src/test/run.sh server [group …]`, `--list`, `--changed`, `--files`) |
| `java/testsupport/` | the runners and helpers (`TestServer`, `RawHttp`, `StoryFixtures`, `Checks`, `ServerRunner`…); see [java/testsupport/README.md](java/testsupport/README.md) |
| `resources/` | the invented story the checks use, the saved read counts, the layout's known breaks |
| `checks/` | the page checks in Python (`page_test.py`, its set-ups, fixtures and page scripts), the test maps and their tools, and the Node scripts the Java groups start; see [checks/README.md](checks/README.md) |
