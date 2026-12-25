# page_logic

Parts of the pages' scripts checked under plain Node, without a browser (group `page_logic` of `api_test.py`, run by `page_logic_checks.py`).

- `fake-dom.mjs`: a small stand-in for a page (elements, listeners, a few selectors, timers moved on by hand) and `report(checks)`.
- `error-box.mjs`: the error box (`static/page/js/shell/error-box.js`).

Each script prints its checks as one line of JSON. The page checks in a real browser are `page_test.py`.
