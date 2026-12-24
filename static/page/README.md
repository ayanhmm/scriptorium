# The story page, in parts

The story page (the chart, the board, the writing desk… everything inside a story) is **one HTML file** in every version of Scriptorium: the Mac app, the local server and the website. To make it easy to work on, its source is split here:

| File | What |
|---|---|
| `page.html` | The page's frame: head, the HTML of the screen, and an `<!--#include …-->` line where each part goes, in order |
| `css/` | The stylesheet, one file per screen or part, in the order `page.html` includes them (the order matters) |
| `ai-guide.md` | The guide for AI agents (shown under Legend and help, and written out as SKILL.md, AI-IMPORT-SKILL.md and the website's /import) |
| `js/` | The script, in folders by job (see [js/README.md](js/README.md)). Together they are one script (one function scope, opened in `js/core/opening.js` and closed in `js/start.js`), so a part can use anything defined in another |

The server joins them into the single page when it starts. To add a part, make the file under `js/` or `css/` (ending with a line break) and add its include line to `page.html` where it must run; the server refuses to start with a part that is not included. The stories screen (`../home.html`) includes `js/shell/` and two of the styles the same way, so both pages have one left menu and one Site Settings.
