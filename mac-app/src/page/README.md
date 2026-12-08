# The story page, in parts

The story page (the chart, the board, the writing desk… everything inside a story) is **one HTML file** in every version of Scriptorium: the Mac app, the local server and the website. To make it easy to work on, its source is split here:

| File | What |
|---|---|
| `page.html` | The page's frame: head, the HTML of the screen, and an `<!--#include …-->` line where each part goes, in order |
| `style.css` | The whole stylesheet |
| `ai-guide.md` | The guide for AI agents (shown under Legend and help, and written out as SKILL.md, AI-IMPORT-SKILL.md and the website's /import) |
| `js/NN-name.js` | The script, one part per area, in the order they run. Together they are one script (one function scope, opened in `00-opening.js` and closed in `39-start.js`), so a part can use anything defined in another |

`mac-app/src/build.py` joins them (`page_html()`) into the single page. (The web version, in `web/src/page/`, has its own copy of the page.) To add a part, make `js/NN-name.js` (ending with a line break) and add its include line to `page.html`; the build refuses a part that is not included.

Long lines: `node --expose-internals mac-app/src/tools/split-long-lines.js FILE` breaks long one-line statements apart and proves, by comparing syntax trees, that the code still does the same thing.
