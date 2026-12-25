# Checks (src/test/)

`src/test/run.sh` is the one command; everything runs on scratch folders. `src/test/run.sh --files a b …` runs only the checks the test maps give those files (`--list --files` only says which), as GitHub does on most pull requests; `src/test/check-pages.sh` checks that the page's script parses. `src/test/run.sh --make-map` traces what each check runs into the test maps (`--partial`: only what is stale; `--check`: exit 2 when they need it). GitHub's runs: [docs/creation-context/process/tests.md](../../docs/creation-context/process/tests.md), "On GitHub".

| Where | What |
|---|---|
| `java/scriptorium/` | the Java checks, mirroring `src/main`: the layout guard and the file-read counts so far |
| `java/testsupport/` | the runner and helpers |
| `resources/` | the invented story the checks use, the saved read counts, the layout's known breaks |
| `checks/` | the server and page checks in Python (`api_test.py`, `page_test.py`, their test maps, fixtures and page scripts); see [checks/README.md](checks/README.md) |
