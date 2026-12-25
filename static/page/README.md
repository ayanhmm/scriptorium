# The story page, in parts

The story page (the chart, the board, the writing desk… everything inside a story) is **one page for each view**: `/story/<name>/chart`, `scenes`, `connections`, `table`, `writing`, `map`. The server makes them all from the parts here: what every page needs, and of the add-ons only those that are not about another view (`"view"` in their `addon.json`). The read-only copy is one file with every view. The parts:

| File | What |
|---|---|
| `page.html` | The page's frame: head, the HTML of the screen, and an `<!--#include …-->` line where each part goes, in order |
| `open-story.html` | What `/story/<name>` answers: it goes on to the view chosen in Site Settings |
| `css/` | The stylesheet, one file per screen or part, in the order `page.html` includes them (the order matters) |
| `ai-guide.md` | The guide for AI agents (shown under Legend and help, and written out as SKILL.md, AI-IMPORT-SKILL.md and the website's /import) |
| `home/` | What only the stories screen (`static/home.html`) uses; `basics.js`, `home.css` and `threads.html` are Site Settings' too |
| `settings/` | What only Site Settings (`static/settings.html`) uses: the page itself, Shortcuts, Feature flags |
| `guide/` | What only the user's guide (`static/guide.html`, `/guide`) uses: `markdown.js`, its own small Markdown reader (a .md is shown as text, never as HTML), `guide.js` (the parts, search, links, Back), `guide.css` |
| `settings/` | What only Site Settings (`static/settings.html`) uses: the page itself, Shortcuts, Feature flags, Storage's Back up everything and Read a backup back (`backup.js`) |
| `js/` | The script, in folders by job (see [js/README.md](js/README.md)). Together they are one script (one function scope, opened in `js/core/opening.js` and closed in `js/start.js`), so a part can use anything defined in another |

The server joins them when it starts.

**Going to another view** (`js/views/addresses-menus.js`): `goesTo(view)` answers false when this page has the view (or it is the read-only copy) and otherwise opens that view's page, with the unsaved edits and Undo (`js/saving/draft.js`). Call it before anything only another view's page can do; `needAddon(id)` alone is also true for an add-on that is on another page.
 To add a part, make the file under `js/` or `css/` (ending with a line break) and add its include line to `page.html` where it must run; the server refuses to start with a part that is not included. The stories screen (`../home.html`) includes `js/shell/` and two of the styles the same way, so both pages have one left menu and one Site Settings.
