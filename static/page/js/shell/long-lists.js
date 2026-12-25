/* ---------- long lists show 10 rows at a time with a thin scroll bar (item 4, after Pixel Studios' js/ui/long-lists.js) ----------
   Two ways a list gets it:
    - marked: a box with class "cap-list" (its rows are its children): the cast's groups, the filter lists, the custom filter's list,
      the connections page's Add menu;
    - found: a box on screen with more than 10 rows of the same kind stacked one under the other, each one you act on (a button, a
      tick box, a menu line), that doesn't scroll by itself already (a pop-up menu, a picker).
   Such a box is cut to the height of its first 10 rows (10 lines of a grid) and scrolls with a thin bar (.cap10 in css/long-lists.css).
   Cards, the chart, tables, the scene board, the left menu, story text and anything inside .no-cap are left as they are, and a list
   is never capped inside another capped list or inside a box that scrolls by itself (never a scroll inside a scroll; the side
   panels, dialogs and the details panel scroll as a whole and don't count). Focus moved by the keyboard scrolls its row into view,
   and dragging a cast row near a capped list's top or bottom edge scrolls it, so a row can still be dropped past the 10th. */
var CAP_ROWS = 10;
var CAP_SKIP = '#rail, table, svg, #plot, #boardView, #tableView, #relView, .no-cap, select, pre, code, .rich, .rte, [contenteditable], .ncard, .card, #dBody .dl';
var CAP_HOLDERS = '#side .pb, .pb, .dlg-b, #dBody, .ss-pane, dialog, #main';   // boxes that scroll as a whole: a list inside one may still be capped
// lines: the rows' tops, rows on one line (a grid) counted once; answers the bottom of the n-th line (relative to the first's top), or 0 if fewer
function capLineBottom(boxes, n) {   // boxes: [{top, bottom}] in page order (pure: checked under node)
  var lines = [];
  boxes.forEach(function (b) {
    if (!(b.bottom > b.top)) return;
    var last = lines[lines.length - 1];
    if (last && Math.abs(b.top - last.top) <= 2) last.bottom = Math.max(last.bottom, b.bottom);
    else lines.push({ top: b.top, bottom: b.bottom });
  });
  if (lines.length <= n) return 0;
  return lines[n - 1].bottom - lines[0].top;
}
// while dragging: how far to scroll a list whose box is r ({top, bottom}) with the pointer at y: up near the top edge, down near the bottom
function capEdgeStep(r, y, edge) {   // (pure: checked under node)
  edge = edge || 28;
  if (y < r.top || y > r.bottom) return 0;
  if (y < r.top + edge) return -Math.ceil(12 * (1 - (y - r.top) / edge)) - 2;
  if (y > r.bottom - edge) return Math.ceil(12 * (1 - (r.bottom - y) / edge)) + 2;
  return 0;
}
function capRowsOf(box) {
  var kids = Array.prototype.filter.call(box.children, function (c) { return !c.hidden && c.tagName !== 'TEMPLATE' && c.tagName !== 'SCRIPT' && !c.classList.contains('cap-skip'); });
  return box.classList.contains('cap-list') ? kids : kids.filter(function (c) { return c.tagName === kids[0].tagName; });
}
function capIsRow(c) { return c.matches('button, a[href], label, [role=option], [role=menuitem], [role=menuitemcheckbox], [tabindex]') || !!c.querySelector('input, button, a[href], [role=option], [tabindex]'); }
function capScrolls(el) { var cs = getComputedStyle(el); return /(auto|scroll)/.test(cs.overflowY) || (cs.maxHeight && cs.maxHeight !== 'none'); }
function capInsideScroll(box) {   // a capped list or a box that scrolls by itself above it (up to the panel or dialog that holds it)
  for (var p = box.parentElement; p && p !== document.body; p = p.parentElement) {
    if (p.matches(CAP_HOLDERS)) return false;
    if (p.classList.contains('cap10') || /(auto|scroll)/.test(getComputedStyle(p).overflowY)) return true;
  }
  return false;
}
var CAP_SEEN = new WeakMap();
function capOff(box) { if (box.classList.contains('cap10')) { box.classList.remove('cap10'); box.style.maxHeight = ''; } }
function capOn(box) { if (!box.classList.contains('cap10')) box.classList.add('cap10'); }   // (only when it changes: the watcher below sees class changes)
function capOne(box) {
  var marked = box.classList.contains('cap-list');
  if (!marked && (box.closest(CAP_SKIP) || box === document.body)) return;
  var rows = capRowsOf(box);
  if (rows.length <= CAP_ROWS || capInsideScroll(box)) { capOff(box); return; }
  if (!marked && !box.classList.contains('cap10')) {
    if (CAP_SEEN.get(box) === box.childElementCount) return;   // looked at already with these rows, and it wasn't a list
    var no = function () { CAP_SEEN.set(box, box.childElementCount); };
    if (rows.length < box.children.length * 0.6) return no();   // most of the box is these rows (a heading or a note may sit above them)
    if (rows.filter(capIsRow).length < rows.length * 0.8) return no();   // rows you act on, not text
    if (rows.some(function (r) { return /card/.test(r.className) || r.querySelector('img, video, canvas, [class*=card]'); })) return no();
    if (capScrolls(box)) return no();   // scrolls by itself already
    var tops = rows.slice(0, CAP_ROWS + 1).map(function (r) { return r.getBoundingClientRect(); });
    if (tops.some(function (b) { return !b.height; })) return;   // not on screen yet: looked at again when it shows
    for (var i = 1; i < tops.length; i++) if (tops[i].top <= tops[i - 1].top || Math.abs(tops[i].left - tops[0].left) > 2) return no();   // one column, stacked
  }
  var base = box.getBoundingClientRect().top - box.scrollTop;
  var bottom = capLineBottom(rows.map(function (r) { var b = r.getBoundingClientRect(); return { top: b.top - base, bottom: b.bottom - base }; }), CAP_ROWS);
  if (!bottom) { if (rows.every(function (r) { return !r.getBoundingClientRect().height; })) { if (marked) capOn(box); return; } capOff(box); return; }   // not on screen yet, or no more than 10 lines (a grid)
  var first = rows[0].getBoundingClientRect().top - base;
  box.style.maxHeight = Math.ceil(first + bottom + 2) + 'px';   // the box's own space above its first row (a heading inside it) counts too
  capOn(box);
}
function capLists(root) {
  try {
    root = root || document;
    Array.prototype.forEach.call(root.querySelectorAll('.cap-list, .cap10'), capOne);   // (.cap10: one that was cut may have fewer rows now)
    var walk = document.createTreeWalker(root === document ? document.body : root, NodeFilter.SHOW_ELEMENT, {
      acceptNode: function (n) { return n.matches(CAP_SKIP) ? NodeFilter.FILTER_REJECT : n.childElementCount > CAP_ROWS ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP; }
    });
    for (var n = walk.nextNode(); n; n = walk.nextNode()) if (!n.classList.contains('cap-list')) capOne(n);
  } catch (e) { console.error('long lists:', e); }
}
(function () {
  var pending = 0;
  var again = function () { if (pending) return; pending = setTimeout(function () { pending = 0; capLists(); }, 120); };   // at most one look per 120 ms
  var seen = function (recs) { if (recs.some(function (m) { return m.type === 'childList' || !(m.target.closest && m.target.closest('svg, #plot')); })) again(); };   // (not the chart's own hover marks)
  new MutationObserver(seen).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'open'] });
  again();
  document.addEventListener('toggle', again, true);
  window.addEventListener('resize', again);
  // the keyboard: the row that takes focus scrolls into view inside its list (only the list moves, not the page)
  document.addEventListener('focusin', function (ev) {
    var box = ev.target.closest && ev.target.closest('.cap10'); if (!box) return;
    var row = ev.target; while (row.parentElement && row.parentElement !== box) row = row.parentElement;
    var b = box.getBoundingClientRect(), r = row.getBoundingClientRect();
    if (r.top < b.top) box.scrollTop -= b.top - r.top;
    else if (r.bottom > b.bottom) box.scrollTop += r.bottom - b.bottom;
  });
  // dragging near a capped list's edge scrolls it (a cast row dropped past the 10th)
  document.addEventListener('dragover', function (ev) {
    var box = ev.target.closest && ev.target.closest('.cap10'); if (!box) return;
    var step = capEdgeStep(box.getBoundingClientRect(), ev.clientY); if (step) box.scrollTop += step;
  }, true);
})();
