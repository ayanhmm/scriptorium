/* ---------- the chart's place in the page (the timeline chart itself is an add-on: user-additional-features/timeline-chart/): its elements, the fronts the rest of the page calls, and the side panels' resizers ---------- */
var dragG = null, drag = null;
var svg = $('#chart'), plot = $('#plot'), tip = $('#tip'), gLeft = null, gTop = null, gCorner = null, ghostG = null, colHl = null, rowHl = null;
function render() {   // the chart drawn again; without the timeline chart add-on its place says so
  if (ADDONS['timeline-chart']) { renderChart(); return; }
  if (PAGE && PAGE !== 'chart') return;   // (another view's page)
  var e = $('#empty'); if (!e) return;
  if (SERVER === null) { e.replaceChildren(h('h2', { text: 'This copy was made without the timeline chart' }), h('div', { text: 'The details panel and the Table view (Table in the left menu) show the story.' })); e.hidden = false; return; }   // (a viewable copy: review 2026-12-09 #27)
  if (((SERVER || {}).off || []).indexOf('timeline-chart') >= 0) { e.replaceChildren(h('h2', { text: 'The timeline chart is turned off' }), h('div', { text: 'Turn it on in Site Settings ▸ Feature flags.' })); e.hidden = false; return; }
  e.replaceChildren(h('h2', { text: 'The timeline chart cannot connect' }), h('div', { text: 'Contact the app administrator to get it. Everything else works: the Table view (Table in the left menu) shows who is where in each chapter, and the details panel holds every text.' }));
  e.hidden = false;
}
function applySticky() { if (ADDONS['timeline-chart']) applyStickyChart(); }
function applyFocus() { if (ADDONS['timeline-chart']) applyFocusChart(); }
function moveGhost(cell, ent) { if (ADDONS['timeline-chart']) moveGhostChart(cell, ent); }   // (a cast member dragged over the chart)
function moveHighlights(cell) { if (ADDONS['timeline-chart']) moveHighlightsChart(cell); }
function panelResizer(bar, key, cssVar, dflt, widthAt) {   // a side panel's edge dragged wider or narrower: UI[key] in px (widthAt(x) from the pointer), shown through --cssVar; a double-click puts it back to dflt
  var drag0 = null, put = function (w) { UI[key] = w; document.documentElement.style.setProperty(cssVar, w + 'px'); };
  bar.addEventListener('pointerdown', function (ev) {
    if (ev.button !== 0) return;
    ev.preventDefault();
    drag0 = true;
    bar.classList.add('drag');
    try { bar.setPointerCapture(ev.pointerId); } catch (e) {} document.body.style.cursor = 'col-resize';
  });
  bar.addEventListener('pointermove', function (ev) { if (drag0) put(widthAt(ev.clientX)); });
  var end = function () { if (!drag0) return; drag0 = null; bar.classList.remove('drag'); document.body.style.cursor = ''; persistPrefs(); renderAll(); };
  bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end);
  bar.addEventListener('dblclick', function () { put(dflt); persistPrefs(); renderAll(); });
}
panelResizer($('#sideResize'), 'sideW', '--sideW', 262, function (x) { return clamp(Math.round(x - $('#side').getBoundingClientRect().left), 180, 600); });   // the Cast column
panelResizer($('#detailResize'), 'detailW', '--detailW', 410, function (x) { return clamp(Math.round(innerWidth - x), 280, Math.max(300, Math.min(1000, innerWidth - 300))); });   // the details panel on the right
// its edge only while the panel is open
(function () {
  var bar = $('#detailResize'), det = $('#detail');
  new MutationObserver(function () { bar.hidden = det.hidden; }).observe(det, { attributes: true, attributeFilter: ['hidden'] });
})();
