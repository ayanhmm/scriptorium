# Checks (src/test/)

`src/test/run.sh` is the one command; everything runs on scratch folders.

| Where | What |
|---|---|
| `java/scriptorium/` | the Java checks, mirroring `src/main`: the layout guard and the file-read counts so far |
| `java/testsupport/` | the runner and helpers |
| `resources/` | the invented story the checks use, the saved read counts, the layout's known breaks |
| `../../tests/` | the server and page checks in Python (they move here in a later step of the restructure) |
