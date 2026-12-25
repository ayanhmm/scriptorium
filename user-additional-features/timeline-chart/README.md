# Timeline chart (add-on)

The chart: rows are locations, columns are chapters (or scenes, in chronological order or split scene wise), one coloured line per character and belonging, lines that meet when people are together, arcs and sub-arcs along the top. In Edit mode, pick someone and click where they were; drag marks, chapters, scene columns and the edges of the names; hover for who is where and a chapter's premise; shared cells fan out on hover.

- `page/`: `draw.js` (drawing the chart), `drag-marks.js`, `clicks.js`, `drag-arcs-chapters.js`, `resize-rows.js`, `tips-focus.js` (tooltips and focus), `empty.js` (what stands there while there is nothing to draw) (put into the page's script where `<!--#addon timeline-chart js-->` marks its place).
- `page/timeline-chart.css`: the arcs' and dimming styles.

**Without it:** the chart's place says *"The timeline chart cannot connect. Contact the app administrator to get it."*, and points to the Table view (who is where in each chapter) and the details panel. The page opens and every other view, saving and sharing work; nothing in your stories changes. Turned off in Site Settings ▸ Feature flags, its place says that instead.

Uses from the core (`static/page/js/chart/`: `geometry.js` to `pointer.js`): the chart's elements, its geometry and the "who is where" data (`computeCells`, `occupants`: the Table view uses them too), the icons (`07-marks.js`), and the fronts the rest of the page calls (`render`, `applySticky`, `applyFocus`, `moveGhost`, `moveHighlights`), which call this add-on's `renderChart`, `applyStickyChart`, `applyFocusChart`, `moveGhostChart`, `moveHighlightsChart` when it is installed.
