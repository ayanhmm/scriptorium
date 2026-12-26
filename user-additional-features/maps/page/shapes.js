/* ---------- the maps add-on: Map in the left menu, a desk to draw the story's maps (user-additional-features/maps/; the server puts this into the page's script) ----------
   Laid out like Pixel Studios' drawing desk, so anyone who has used it knows this one: the tools along the top (Select, Fill, Ellipse, Rectangle, Rounded box,
   Freehand, Line, and the map's own Coast or region, River or road, Label), the board in the middle, and at the side three tabs: Map (the layer you draw on,
   the layers shown, dimmed or hidden, symbols, tracing a picture), Places (the story's locations, pinned on the map by dragging them onto it) and Journeys
   (a chapter slider: every character shown on the chart is a dot at their location, moving along a road or river drawn between two pins, or straight).
   A map is shapes, not paint: each shape is kept in the story (index/maps.json, checked by validMaps in checks/map-checks.js) as its kind, its points and its colours,
   so it stays sharp at any zoom, merges with someone else's drawing shape by shape, and undo (the story's own) takes back one change at a time. */
var MAPV = { tool: 'select', layer: 'land', fill: '#a8c98a', stroke: '#3f5d33', sw: 0, st: 'river', smooth: true, sel: '', more: [], draft: null, drag: null, tab: 'map', pinArm: '', stamp: null, t: 0, play: 0, back: [], anim: 0, fit: 1 };
var MAP_TOOLS = [['select', 'Select', 'Select: click a shape to pick it (⇧-click picks more), drag to move it; drag a picked line’s points to reshape it (⌥-click a point removes it); click a pin to open its place, or the map it leads to'],
  ['fill', 'Fill', 'Fill: click a shape to give it the fill colour (⇧-click: the line colour)'], ['ellipse', 'Ellipse', 'Ellipse: drag'], ['rect', 'Rectangle', 'Rectangle: drag'],
  ['round', 'Rounded box', 'Rounded box: drag'], ['pen', 'Freehand', 'Freehand: drag'], ['line', 'Straight line', 'Line: drag'],
  ['coast', 'Coast or region', 'Coast or region: click point after point; click the first point again, double-click or press Enter to close it (Esc stops)'],
  ['route', 'River or road', 'River or road: click point after point; double-click or press Enter to end it (Esc stops). One that starts at a pin and ends at another is the way characters travel between them'],
  ['label', 'Label', 'Label: click where the words go']];
var MAP_TERRAIN = [['Sea', '#8fbcdc'], ['Lake', '#a9d2ea'], ['Grass', '#a8c98a'], ['Forest', '#5f8f4e'], ['Desert', '#e6cf94'], ['Sand', '#efe0b4'], ['Snow', '#f4f6f8'], ['Rock', '#a09a8e']];
var MAP_STYLE_LOOK = { '': ['Plain line', '#444444', 3], river: ['River', '#3f7fbf', 4], road: ['Road', '#8a6a45', 5], path: ['Path', '#8a6a45', 2], border: ['Border', '#8e3b46', 2.5], wall: ['Wall', '#555555', 6] };
var MAP_DASH = { path: '4 6', border: '14 6 3 6' };
VIEW_HELP.map = function () { return 'Draw your story’s maps here. Pick a tool along the top (Shape and Line each hold several) and draw on the board; Colours sets the fill and the line; the layer you draw on is chosen at the side (water under land, labels on top…).\n\n' +
  'Each layer can be shown, dimmed or hidden while you work, and moved up or down. Symbols stamps mountains, forests, towns and more from the packs in the add-on’s user-map-symbols/ folder, and your own pieces: pick shapes (⇧-click for several) and press Keep as piece.\n\n' +
  'Places pins the story’s locations: drag one onto the map (or press Pin, then click the map). A location has its own pin on each map, so a palace can be on the world map and the city map; a pin can open another map (a city on the world map opens the city’s own).\n\n' +
  'Journeys moves through the chapters: every character the chart shows is a dot at their location, following a road or river drawn from one pin to the other, or going straight.\n\n' +
  'Trace a picture puts a map you drew elsewhere faintly under the board, to draw over; very large pictures are made smaller (4000 pixels at most). This map ▾ saves it as a picture. Everything is saved with the story; ' + undoKey() + ' undoes one change at a time.'; };
var MAP_PACKS = null, MAP_PACKS_NOTE = '';   // the symbol packs, read once each time the desk is opened again
function mapPrefs() { S.xprefs = S.xprefs || {}; var p = S.xprefs.maps; if (!p || typeof p !== 'object') p = S.xprefs.maps = {}; if (!p.vis || typeof p.vis !== 'object') p.vis = {}; return p; }
function mapZ() { var z = mapPrefs().z; return typeof z === 'number' && isFinite(z) ? clamp(z, 0.2, 4) : MAPV.fit; }   // (no zoom chosen yet: the whole map, see mapFit)
function mapFit(m, host) { return host.clientWidth ? clamp(Math.min((host.clientWidth - 300) / m.w, (host.clientHeight - 90) / m.h), 0.2, 2) : 1; }   // the zoom that shows the whole map with its side panel
function mapCur() {   // the map being drawn: the one chosen last, or the first
  var p = mapPrefs(), ms = D.maps || [];
  return ms.filter(function (m) { return m.id === p.cur; })[0] || ms[0] || null;
}
function mapById(id) { return (D.maps || []).filter(function (m) { return m.id === id; })[0] || null; }
function mapOrder(m) { return (m && m.order) || MAP_LAYERS.map(function (l) { return l[0]; }); }
function mapLayerName(k) { var l = MAP_LAYERS.filter(function (x) { return x[0] === k; })[0]; return l ? l[1] : k; }
function mapShape(id) { var m = mapCur(); return m ? m.shapes.filter(function (s) { return s.id === id; })[0] || null : null; }
function mapSelIds() { return MAPV.sel ? [MAPV.sel].concat(MAPV.more.filter(function (x) { return x !== MAPV.sel; })) : []; }
function mapSelShapes() { return mapSelIds().map(mapShape).filter(Boolean); }
function mapNewId(m) { m = m || mapCur(); var id; do { id = 's' + rand(9); } while (m && m.shapes.some(function (s) { return s.id === id; })); return id; }
function mapChanged() { touch({ noRender: true, now: true }); mapDraw(); }   // one change, one undo step; the board is drawn again from the story
function mapEl() { return $('#mapView'); }
function mapPinR(m) { return Math.max(m.w, m.h) / 160; }
function mapPlaceName(id) { var p = placeOf(id); return p ? p.name : ''; }
// ---- the shapes as SVG: built from the checked data, words put in as text, never as markup; every look written on the element (an export needs no style sheet)
function mapPathD(p, closed, smooth) {
  if (!smooth || p.length < 3) return 'M' + p.map(function (q) { return q[0] + ' ' + q[1]; }).join(' L') + (closed ? ' Z' : '');
  var mid = function (a, b) { return ((a[0] + b[0]) / 2).toFixed(1) + ' ' + ((a[1] + b[1]) / 2).toFixed(1); };
  if (closed) {   // smooth through the midpoints, all the way round
    var n = p.length, d = 'M' + mid(p[n - 1], p[0]);
    for (var i = 0; i < n; i++) d += ' Q' + p[i][0] + ' ' + p[i][1] + ' ' + mid(p[i], p[(i + 1) % n]);
    return d + ' Z';
  }
  var o = 'M' + p[0][0] + ' ' + p[0][1];
  for (var j = 1; j < p.length - 1; j++) o += ' Q' + p[j][0] + ' ' + p[j][1] + ' ' + mid(p[j], p[j + 1]);
  return o + ' L' + p[p.length - 1][0] + ' ' + p[p.length - 1][1];
}
function mapShapeEl(s) {
  var g = sv('g', { 'class': 'mshape', 'data-id': s.id }), el, open = s.k === 'path' && !s.c;
  if (s.k === 'sym') {   // a symbol: its checked parts in its own box
    var box = sv('svg', { x: s.x, y: s.y, width: s.w, height: s.h, viewBox: '0 0 ' + s.vb[0] + ' ' + s.vb[1], preserveAspectRatio: 'xMidYMid meet', overflow: 'visible' }, g);
    s.els.forEach(function (e) { var n = sv(e.t, {}, box); Object.keys(e.a).forEach(function (k) { n.setAttribute(k, e.a[k]); }); });
    sv('rect', { x: s.x, y: s.y, width: s.w, height: s.h, fill: 'transparent', 'class': 'mapHit' }, g);
    return g;
  }
  if (s.k === 'rect') el = sv('rect', { x: s.x, y: s.y, width: s.w, height: s.h, rx: s.r || 0 }, g);
  else if (s.k === 'ellipse') el = sv('ellipse', { cx: s.cx, cy: s.cy, rx: s.rx, ry: s.ry }, g);
  else if (s.k === 'path') el = sv('path', { d: mapPathD(s.p, s.c, s.s) }, g);
  else if (s.k === 'label') {
    el = sv('text', { x: s.x, y: s.y, 'font-size': s.fs, 'text-anchor': 'middle', 'font-family': 'Georgia, \'Iowan Old Style\', serif', 'paint-order': 'stroke', stroke: '#ffffff', 'stroke-opacity': '0.8', 'stroke-width': Math.max(2, s.fs / 8) }, g);
    el.textContent = s.t;
    el.setAttribute('fill', s.fill === 'none' ? s.stroke : s.fill); mapTextLook(el);
    return g;
  }
  el.setAttribute('fill', open ? 'none' : s.fill);
  var sw = open ? (s.sw || 3) : s.sw;
  if (sw > 0) { el.setAttribute('stroke', s.stroke); el.setAttribute('stroke-width', sw); el.setAttribute('stroke-linejoin', 'round'); el.setAttribute('stroke-linecap', s.st === 'wall' ? 'square' : 'round'); }
  if (MAP_DASH[s.st]) el.setAttribute('stroke-dasharray', MAP_DASH[s.st]);
  if (open) sv('path', { d: el.getAttribute('d'), 'class': 'mapHit', fill: 'none', stroke: 'transparent', 'stroke-width': Math.max(14, sw + 10) }, g);   // a thin line is easy to click
  return g;
}
function mapTextLook(t) { t.style.fontSize = t.getAttribute('font-size') + 'px'; t.style.fill = t.getAttribute('fill'); }   // the page's own style for writing in drawings (small, grey: the chart's) beats plain attributes, so a map's text says its size and colour itself
function mapPinEl(m, p) {   // a pin: a dot and its location's name (from the story: renaming the location renames the pin)
  var r = mapPinR(m), x = p.x * m.w, y = p.y * m.h, g = sv('g', { 'class': 'mpin', 'data-pin': p.id, 'data-place': p.place });
  if (p.to) sv('circle', { cx: x, cy: y, r: r * 1.7, fill: 'none', stroke: '#b03a2e', 'stroke-width': r / 3, 'stroke-dasharray': (r / 2) + ' ' + (r / 3) }, g);
  sv('circle', { cx: x, cy: y, r: r, fill: '#b03a2e', stroke: '#ffffff', 'stroke-width': r / 3 }, g);
  var t = sv('text', { x: x, y: y + r * 3.4, 'font-size': r * 2.4, 'text-anchor': 'middle', 'font-family': 'system-ui, sans-serif', 'font-weight': '600', fill: '#2b2620', 'paint-order': 'stroke', stroke: '#ffffff', 'stroke-width': r / 2 }, g);
  t.textContent = mapPlaceName(p.place) + (p.to && mapById(p.to) ? ' ▸' : ''); mapTextLook(t);
  var tt = sv('title', {}, g); tt.textContent = mapPlaceName(p.place) + (p.to && mapById(p.to) ? ' (opens the map “' + mapById(p.to).name + '”)' : '');
  return g;
}
function mapBox(s) {   // a shape's bounds, in map units
  if (s.k === 'rect' || s.k === 'sym') return { x: s.x, y: s.y, w: s.w, h: s.h };
  if (s.k === 'ellipse') return { x: s.cx - s.rx, y: s.cy - s.ry, w: 2 * s.rx, h: 2 * s.ry };
  if (s.k === 'label') return { x: s.x - s.fs * s.t.length * 0.3, y: s.y - s.fs, w: s.fs * s.t.length * 0.6, h: s.fs * 1.2 };
  var xs = s.p.map(function (q) { return q[0]; }), ys = s.p.map(function (q) { return q[1]; }), x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys);
  return { x: x0, y: y0, w: Math.max.apply(null, xs) - x0, h: Math.max.apply(null, ys) - y0 };
}
var r1 = function (v) { return Math.round(v * 10) / 10; };
function mapMove(s, dx, dy) {
  if (s.k === 'rect' || s.k === 'label' || s.k === 'sym') { s.x = r1(s.x + dx); s.y = r1(s.y + dy); }
  else if (s.k === 'ellipse') { s.cx = r1(s.cx + dx); s.cy = r1(s.cy + dy); }
  else s.p = s.p.map(function (q) { return [r1(q[0] + dx), r1(q[1] + dy)]; });
}
function mapScale(s, f) {   // bigger or smaller around its middle
  var b = mapBox(s), cx = b.x + b.w / 2, cy = b.y + b.h / 2, sc = function (v, c) { return r1(c + (v - c) * f); };
  if (s.k === 'rect' || s.k === 'sym') { s.x = sc(s.x, cx); s.y = sc(s.y, cy); s.w = r1(s.w * f); s.h = r1(s.h * f); if (s.k === 'rect') s.r = r1((s.r || 0) * f); }
  else if (s.k === 'ellipse') { s.rx = r1(s.rx * f); s.ry = r1(s.ry * f); }
  else if (s.k === 'label') s.fs = r1(clamp(s.fs * f, 6, 200));
  else s.p = s.p.map(function (q) { return [sc(q[0], cx), sc(q[1], cy)]; });
}
function mapRecolourSym(s, c) {   // a symbol's main colour (the fill most of its parts use) becomes c
  var tally = {};
  s.els.forEach(function (e) { var f = e.a.fill; if (f && f !== 'none') tally[f] = (tally[f] || 0) + 1; });
  var main = Object.keys(tally).sort(function (a, b) { return tally[b] - tally[a]; })[0];
  if (main) s.els.forEach(function (e) { if (e.a.fill === main) e.a.fill = c; });
}
