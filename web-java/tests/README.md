# web-java/tests/

Checks for Scriptorium in Java, run against the real server on a **scratch** stories folder and port. Nothing in `web-java/user-data/` is touched.

```bash
python3 web-java/tests/api_test.py --changed     # the server's checks for what changed (everything once in a while)
python3 web-java/tests/page_test.py --changed    # the page's checks for what changed, in a headless Chrome (everything once in a while)
python3 web-java/tests/api_test.py               # every server check;   api_test.py basics   one group (see --list)
python3 web-java/tests/page_test.py              # every page check;     page_test.py -k stories   by name;   --keep   keep the scratch folders
```

Needs Python 3.9+ (standard library only), Java 21, and for the page checks Node 22 and Google Chrome (nothing to install). The tests build into their own classes folder, so a server you are running is never disturbed, and they sweep scratch folders older runs left behind.

- `api_test.py`: the server, from outside. Each group starts the server (`Server()`), talks to it as the page does, and checks the answers and the files. The `server` group is the local Python server's own 86-check scenario, unchanged, now passed by the Java server; `edges` adds its edge cases (shortcuts, sizes, the lock…). A group that stops part way is a failure, never a stop of the run.
- `page_test.py`: the page. Each test lays out a scratch folder, starts the Java server on it (the writer named Tester), opens the page in Chrome with `browser-run.js` (the secret link first), runs its scripts from `scripts/` (with `prelude.js` in front) when each page is ready, and checks what they reported and what is on disk; downloads (exports, copies) are kept in the story's folder. Tests of the Mac app's own window, menus and folders (named "(Mac app)", or talking to `window.webkit`) are left out, and the run says how many.
- `storyfixtures.py` and `fixtures/salt-road.json`: the invented story every test starts from, and its layouts as the page makes them.
- `test-map.json` (server checks) and `page-map.json` (page checks): which checks cover which file, for `--changed` (a file a map doesn't know runs everything). The runners' own records (`.last-*.json`, `.page-last-*.json`) are not in git.
