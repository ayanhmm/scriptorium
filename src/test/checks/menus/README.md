# The page menus' logic, outside a browser

`menu-logic.mjs` loads `static/page/js/shell/page-menus.js` in node (no browser, a storage of its own for each part) and checks what
the Sort, Contents and filter menus decide: the orders (a date that isn't known goes last, nothing is made up), what is remembered,
the address a page's filters and order are written into and read back from, and Site Settings ▸ Page menus. It prints its checks as
JSON; `src/test/run.sh server menus` runs it with the server's own checks of the same items (`scriptorium.pages.MenusTest`).
