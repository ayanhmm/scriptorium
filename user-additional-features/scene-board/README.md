# Scene board (add-on)

**Scenes in the left menu** (⌥J): every scene as a card, one column per chapter, or **in the order things happen** (the same order as the chart and the writing desk). Click a card to read its first lines, open it in the details panel, filter the board by a status or a storyline, zoom (− +, Fit, ⌥−/⌥+ or pinch), drag a card to another place or chapter, and drag a chapter's heading to move the whole chapter.

- `page/`: the board: `cards.js` (one card, the reading flow), `board.js`, `drag.js` (put into the page's script where `<!--#addon scene-board js-->` marks its place).
- `page/scene-board.css`: its look.

**Without it:** Scenes in the left menu, the Scenes button and ⌥J say *"The scene board cannot connect. Contact the app administrator to get it."*, and the app opens on the chart as usual. Nothing in your stories changes: the scenes, their order and their statuses are the story's, and every other view still shows them.

Uses from the core: the shared scene helpers (`planTab`, `sceneSnippet`, `openChapterScene` in `static/page/js/scenes/helpers.js`) and the view switch (`setBoard`, which asks `needAddon('scene-board')` first).

Its bar has the **Contents** button of the page menus (`static/page/js/shell/page-menus.js`, page `scenes`): the board is marked `data-ct-page="scenes"` and each card part `data-ct`, so an unticked part is hidden by one style sheet and nothing is drawn again.
