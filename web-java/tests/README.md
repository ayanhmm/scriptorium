# web-java/tests/

Checks for Scriptorium in Java, run against the real server on a **scratch** stories folder and port. Nothing in `web-java/user-data/` is touched.

```bash
python3 web-java/tests/api_test.py --changed    # only the groups of the files changed since the tests last passed; everything once in a while
python3 web-java/tests/api_test.py              # everything
python3 web-java/tests/api_test.py basics       # one group (see --list)
```

Needs Python 3.9+ (standard library only) and Java 21. The tests build into their own classes folder, so a server you are running is never disturbed, and they sweep scratch folders older runs left behind.

- `api_test.py`: each group starts the server (`Server()`), talks to it as the page does, and checks the answers and the files. A group that stops part way is a failure, never a stop of the run.
- `test-map.json`: which groups cover which file, for `--changed` (a file it doesn't know runs everything). `.last-pass.json` and `.last-full.json` are the runner's own records (not in git).
