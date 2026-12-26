# page_logic

Parts of the pages' scripts checked under plain Node, without a browser (server group `page_logic`, run by `src/test/java/scriptorium/pages/PageLogicTest.java`).

- `fake-dom.mjs`: a small stand-in for a page (elements, listeners, a few selectors, timers moved on by hand) and `report(checks)`.
- `error-box.mjs`: the error box (`static/page/js/shell/error-box.js`).
- `dev-tools.mjs`: Developer tools (`static/page/js/shell/dev-tools.js`): the flag, the switches, no listener while off, page state.

Each script prints its checks as one line of JSON. The page checks in a real browser are `page_test.py`.
