# pages (tests)

The server groups about the pages, run outside a browser.

- `MenusTest` (group `menus`): the page menus' logic in node (`src/test/checks/menus/menu-logic.mjs`), and the "created" time each story's card keeps for Home's Sort.
- `PagesTest` (group `pages`): each view of a story is a page of its own with only its own code, old links go on to them, Site Settings is a page of its own, the read-only copy keeps every view.
- `PageLogicTest` (group `page_logic`): parts of the pages' scripts run under plain Node with a stand-in page (`src/test/checks/page_logic/`).
