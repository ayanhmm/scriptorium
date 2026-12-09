/* ---------- the maps add-on: View ▸ Map, a desk to draw the story's maps (web-java/user-additional-features/maps/; the server puts this into the page's script) ----------
   Laid out like Pixel Studios' drawing desk, so anyone who has used it knows this one: the tools along the top (Select, Fill, Ellipse, Rectangle, Rounded box,
   Freehand, Line, and the map's own Coast or region, River or road, Label), the board in the middle, and at the side three tabs: Map (the layer you draw on,
   the layers shown, dimmed or hidden, symbols, tracing a picture), Places (the story's locations, pinned on the map by dragging them onto it) and Journeys
   (a chapter slider: every character shown on the chart is a dot at their location, moving along a road or river drawn between two pins, or straight).
   A map is shapes, not paint: each shape is kept in the story (index/maps.json, checked by validMaps in 02-arcs.js) as its kind, its points and its colours,
   so it stays sharp at any zoom, merges with someone else's drawing shape by shape, and undo (the story's own) takes back one change at a time. */
var MAPV = { tool: 'select', layer: 'land', fill: '#a8c98a', stroke: '#3f5d33', sw: 0, st: 'river', smooth: true, sel: '', more: [], draft: null, drag: null, tab: 'map', pinArm: '', stamp: null, t: 0, play: 0, back: [], anim: 0 };
var MAP_TOOLS = [['select', '↖', 'Select: click a shape to pick it (⇧-click picks more), drag to move it; drag a picked line’s points to reshape it (⌥-click a point removes it); click a pin to open its place, or the map it leads to'],
  ['fill', '🪣', 'Fill: click a shape to give it the fill colour (⇧-click: the line colour)'], ['ellipse', '◯', 'Ellipse: drag'], ['rect', '▭', 'Rectangle: drag'],
  ['round', '▢', 'Rounded box: drag'], ['pen', '✎', 'Freehand: drag'], ['line', '╱', 'Line: drag'],
  ['coast', '⬠', 'Coast or region: click point after point; click the first point again, double-click or press Enter to close it (Esc stops)'],
  ['route', '〰', 'River or road: click point after point; double-click or press Enter to end it (Esc stops). One that starts at a pin and ends at another is the way characters travel between them'],
  ['label', 'T', 'Label: click where the words go']];
var MAP_TERRAIN = [['Sea', '#8fbcdc'], ['Lake', '#a9d2ea'], ['Grass', '#a8c98a'], ['Forest', '#5f8f4e'], ['Desert', '#e6cf94'], ['Sand', '#efe0b4'], ['Snow', '#f4f6f8'], ['Rock', '#a09a8e']];
var MAP_STYLE_LOOK = { '': ['Plain line', '#444444', 3], river: ['River', '#3f7fbf', 4], road: ['Road', '#8a6a45', 5], path: ['Path', '#8a6a45', 2], border: ['Border', '#8e3b46', 2.5], wall: ['Wall', '#555555', 6] };
var MAP_DASH = { path: '4 6', border: '14 6 3 6' };
var MAP_HELP = 'Draw your story’s maps here. Pick a tool along the top and draw on the board; the layer you draw on is chosen at the side (water under land, labels on top…). ' +
  'Each layer can be shown, dimmed or hidden while you work, and moved up or down. Symbols stamps mountains, forests, towns and more from the packs in the add-on’s user-map-symbols/ folder, and your own pieces: pick shapes (⇧-click for several) and press ★ to keep them. ' +
  'Places pins the story’s locations: drag one onto the map (or press 📍, then click the map). A location has its own pin on each map, so a palace can be on the world map and the city map; a pin can open another map (a city on the world map opens the city’s own). ' +
  'Journeys moves through the chapters: every character the chart shows is a dot at their location, following a road or river drawn from one pin to the other, or going straight. ' +
  'Trace a picture puts a map you drew elsewhere faintly under the board, to draw over; very large pictures are made smaller (4000 pixels at most). ⬇ SVG and ⬇ PNG save the map as a picture. Everything is saved with the story; ⌘Z undoes one change at a time.';
var MAP_PACKS = null, MAP_PACKS_NOTE = '';   // the symbol packs, read once each time the desk is opened again
function mapPrefs() { S.xprefs = S.xprefs || {}; var p = S.xprefs.maps; if (!p || typeof p !== 'object') p = S.xprefs.maps = {}; if (!p.vis || typeof p.vis !== 'object') p.vis = {}; return p; }
function mapZ() { var z = mapPrefs().z; return typeof z === 'number' && isFinite(z) ? clamp(z, 0.2, 4) : 1; }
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
    sv('rect', { x: s.x, y: s.y, width: s.w, height: s.h, fill: 'transparent', 'class': 'mhit' }, g);
    return g;
  }
  if (s.k === 'rect') el = sv('rect', { x: s.x, y: s.y, width: s.w, height: s.h, rx: s.r || 0 }, g);
  else if (s.k === 'ellipse') el = sv('ellipse', { cx: s.cx, cy: s.cy, rx: s.rx, ry: s.ry }, g);
  else if (s.k === 'path') el = sv('path', { d: mapPathD(s.p, s.c, s.s) }, g);
  else if (s.k === 'label') {
    el = sv('text', { x: s.x, y: s.y, 'font-size': s.fs, 'text-anchor': 'middle', 'font-family': 'Georgia, \'Iowan Old Style\', serif', 'paint-order': 'stroke', stroke: '#ffffff', 'stroke-opacity': '0.8', 'stroke-width': Math.max(2, s.fs / 8) }, g);
    el.textContent = s.t;
    el.setAttribute('fill', s.fill === 'none' ? s.stroke : s.fill);
    return g;
  }
  el.setAttribute('fill', open ? 'none' : s.fill);
  var sw = open ? (s.sw || 3) : s.sw;
  if (sw > 0) { el.setAttribute('stroke', s.stroke); el.setAttribute('stroke-width', sw); el.setAttribute('stroke-linejoin', 'round'); el.setAttribute('stroke-linecap', s.st === 'wall' ? 'square' : 'round'); }
  if (MAP_DASH[s.st]) el.setAttribute('stroke-dasharray', MAP_DASH[s.st]);
  if (open) sv('path', { d: el.getAttribute('d'), 'class': 'mhit', fill: 'none', stroke: 'transparent', 'stroke-width': Math.max(14, sw + 10) }, g);   // a thin line is easy to click
  return g;
}
function mapPinEl(m, p) {   // a pin: a dot and its location's name (from the story: renaming the location renames the pin)
  var r = mapPinR(m), x = p.x * m.w, y = p.y * m.h, g = sv('g', { 'class': 'mpin', 'data-pin': p.id, 'data-place': p.place });
  if (p.to) sv('circle', { cx: x, cy: y, r: r * 1.7, fill: 'none', stroke: '#b03a2e', 'stroke-width': r / 3, 'stroke-dasharray': (r / 2) + ' ' + (r / 3) }, g);
  sv('circle', { cx: x, cy: y, r: r, fill: '#b03a2e', stroke: '#ffffff', 'stroke-width': r / 3 }, g);
  var t = sv('text', { x: x, y: y + r * 3.4, 'font-size': r * 2.4, 'text-anchor': 'middle', 'font-family': 'system-ui, sans-serif', 'font-weight': '600', fill: '#2b2620', 'paint-order': 'stroke', stroke: '#ffffff', 'stroke-width': r / 2 }, g);
  t.textContent = mapPlaceName(p.place) + (p.to && mapById(p.to) ? ' ▸' : '');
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
// ---- the view
function buildMap() {
  var host = mapEl(); if (!host) return;
  mapStopPlay(true);
  var keepL = host.scrollLeft, keepT = host.scrollTop;
  host.replaceChildren();
  var m = mapCur(), bar = h('div', { 'class': 'mbar' });
  if (MAPV.back.length && mapById(MAPV.back[MAPV.back.length - 1])) {   // came here through a pin: the way back
    var prev = mapById(MAPV.back[MAPV.back.length - 1]), bk = h('button', { 'class': 'btn small', type: 'button', text: '‹ ' + prev.name, title: 'Back to the map “' + prev.name + '”' });
    bk.addEventListener('click', function () { MAPV.back.pop(); mapPrefs().cur = prev.id; MAPV.sel = ''; MAPV.more = []; persistPrefs(); buildMap(); });
    bar.appendChild(bk);
  }
  // which map: pick, make a new one, rename, remove (a map a pin leads to says which map it is in)
  var pick = h('select', { 'class': 'mpick', 'aria-label': 'Which map' });
  (D.maps || []).forEach(function (x) {
    var inMap = (D.maps || []).filter(function (o) { return o !== x && o.pins.some(function (p) { return p.to === x.id; }); })[0];
    pick.appendChild(h('option', { value: x.id, text: x.name + (inMap ? '  (in ' + inMap.name + ')' : '') }));
  });
  if (APP) pick.appendChild(h('option', { value: '__new', text: '＋ New map…' }));
  if (m) pick.value = m.id; else pick.value = '__new';
  pick.addEventListener('change', function () { if (pick.value === '__new') { mapNew(); return; } mapPrefs().cur = pick.value; MAPV.sel = ''; MAPV.more = []; MAPV.back = []; persistPrefs(); buildMap(); });
  bar.appendChild(pick);
  if (m && APP) {
    var ren = h('button', { 'class': 'btn small icon', type: 'button', 'aria-label': 'Rename this map', title: 'Rename this map', text: '✎' });
    ren.addEventListener('click', function () { var v = prompt('The map’s name:', m.name); if (v === null || !v.trim()) return; m.name = v.trim().slice(0, MAP_MAX.name); mapChanged(); buildMap(); });
    var del = h('button', { 'class': 'btn small icon', type: 'button', 'aria-label': 'Remove this map', title: 'Remove this map (⌘Z brings it back)', text: '🗑' });
    del.addEventListener('click', function () {
      if (!confirm('Remove the map “' + m.name + '”? ⌘Z brings it back.')) return;
      D.maps = D.maps.filter(function (x) { return x !== m; });
      D.maps.forEach(function (x) { x.pins.forEach(function (p) { if (p.to === m.id) delete p.to; }); });
      mapPrefs().cur = ''; MAPV.sel = ''; MAPV.more = []; persistPrefs(); touch({ noRender: true, now: true }); buildMap();
    });
    bar.appendChild(ren); bar.appendChild(del);
  }
  if (m) {
    var ex = h('button', { 'class': 'btn small icon', type: 'button', 'aria-label': 'Save this map as an SVG picture', title: 'Save this map as an SVG picture (sharp at any size; the layers shown now, without the traced picture)', text: '⬇ SVG' });
    ex.addEventListener('click', function () { mapExport('svg'); });
    var ep = h('button', { 'class': 'btn small icon', type: 'button', 'aria-label': 'Save this map as a PNG picture', title: 'Save this map as a PNG picture (for a book or a post; the layers shown now, without the traced picture)', text: '⬇ PNG' });
    ep.addEventListener('click', function () { mapExport('png'); });
    bar.appendChild(ex); bar.appendChild(ep);
  }
  var hp = h('button', { 'class': 'btn small icon mhelp', type: 'button', 'aria-label': 'How the map desk works', title: MAP_HELP, text: '?' });
  hp.addEventListener('click', function () { openPop(hp, 'Maps', function (pop) { pop.appendChild(h('div', { 'class': 'mhelptext', text: MAP_HELP })); }); });
  bar.appendChild(hp);
  host.appendChild(bar);
  if (!m) {
    host.appendChild(h('div', { 'class': 'mempty', text: APP ? 'No maps yet. Choose ＋ New map… above to start one: draw it here, or trace a map you drew elsewhere.' : 'This story has no maps.' }));
    return;
  }
  if (!MAP_LAYERS.some(function (l) { return l[0] === MAPV.layer; })) MAPV.layer = 'land';
  if (APP) host.appendChild(mapToolbar(m));
  var wrap = h('div', { 'class': 'mwrap' }), col = h('div', { 'class': 'mboard' });
  var svg = sv('svg', { 'class': 'msvg tool-' + MAPV.tool + (MAPV.pinArm || MAPV.stamp ? ' armed' : ''), viewBox: '0 0 ' + m.w + ' ' + m.h, width: Math.round(m.w * mapZ()), height: Math.round(m.h * mapZ()), tabindex: '0', role: 'img', 'aria-label': 'The map “' + m.name + '”' });
  sv('rect', { x: 0, y: 0, width: m.w, height: m.h, 'class': 'mpaper', fill: '#fbf8f1' }, svg);
  if (m.trace && m.trace.on) sv('image', { href: imgUrl(m.trace.f), x: 0, y: 0, width: m.w, height: m.h, opacity: m.trace.op, preserveAspectRatio: 'xMidYMid meet', 'class': 'mtrace', 'pointer-events': 'none' }, svg);
  mapOrder(m).forEach(function (k) { sv('g', { 'class': 'mlayer', 'data-layer': k }, svg); });
  sv('g', { 'class': 'mjourney', 'pointer-events': 'none' }, svg);   // Journeys: the characters' dots
  sv('g', { 'class': 'mover' }, svg);   // the picked shapes' frames and points, and a shape being drawn
  col.appendChild(svg);
  if (MAPV.tab === 'journeys') col.appendChild(mapJourneyBar(m));
  wrap.appendChild(col);
  wrap.appendChild(mapSide(m));
  host.appendChild(wrap);
  mapDraw();
  if (APP) mapWire(svg, m); else mapWireView(svg, m);
  host.scrollLeft = keepL; host.scrollTop = keepT;
}
function mapDraw() {   // the shapes and pins, from the story, on their layers; then the picked ones' frames and the journey's dots
  var host = mapEl(), svg = host && host.querySelector('.msvg'), m = mapCur();
  if (!svg || !m) { if (host && S.xview === 'map') buildMap(); return; }
  var vis = mapPrefs().vis;
  qa('.mlayer', svg).forEach(function (g) {
    var k = g.getAttribute('data-layer'), v = vis[k] || 'show';
    g.replaceChildren();
    g.classList.toggle('dim', v === 'dim'); g.classList.toggle('off', v === 'hide');
    g.classList.toggle('cur', k === MAPV.layer);
  });
  svg.classList.toggle('only', !!mapPrefs().only);
  m.shapes.forEach(function (s) { var g = svg.querySelector('.mlayer[data-layer="' + s.l + '"]'); if (g) g.appendChild(mapShapeEl(s)); });
  var pl = svg.querySelector('.mlayer[data-layer="pins"]');
  m.pins.forEach(function (p) { if (placeOf(p.place)) pl.appendChild(mapPinEl(m, p)); });
  MAPV.more = MAPV.more.filter(function (id) { return mapShape(id); });
  if (MAPV.sel && !mapShape(MAPV.sel)) { MAPV.sel = MAPV.more.shift() || ''; }
  mapOverlay();
  mapCounts();
  if (MAPV.tab === 'journeys') mapJourneyDraw(false);
}
function mapOverlay() {   // the picked shapes: a dashed frame each, and the points of a picked line or region
  var svg = $('#mapView .msvg'), ov = svg && svg.querySelector('.mover'); if (!ov) return;
  ov.replaceChildren();
  qa('.mshape.on', svg).forEach(function (x) { x.classList.remove('on'); });
  var sel = mapSelShapes(), z = mapZ();
  qa('.msel button', $('#mapView')).forEach(function (b) { b.disabled = !sel.length || (sel.length > 1 && /^(back|fwd|front)$/.test(b.getAttribute('data-act'))); });
  sel.forEach(function (s) {
    var g = svg.querySelector('.mshape[data-id="' + s.id + '"]'); if (g) g.classList.add('on');
    var b = mapBox(s), pad = 4 / z;
    sv('rect', { x: b.x - pad, y: b.y - pad, width: b.w + 2 * pad, height: b.h + 2 * pad, 'class': 'mframe' }, ov);
  });
  if (sel.length === 1 && sel[0].k === 'path') sel[0].p.forEach(function (q, i) { sv('circle', { cx: q[0], cy: q[1], r: 5 / z, 'class': 'mpt', 'data-i': i }, ov); });
  var dr = MAPV.draft;
  if (dr && dr.pts.length) {
    var pts = dr.pts.concat(dr.hover ? [dr.hover] : []);
    sv('path', { d: mapPathD(pts, false, false), 'class': 'mdraft', 'stroke-width': 2 / z }, ov);
    sv('circle', { cx: dr.pts[0][0], cy: dr.pts[0][1], r: 6 / z, 'class': 'mstart' }, ov);
  }
}
function mapCounts() {
  var sel = $('#mapView .mlayers'), m = mapCur(); if (!sel || !m) return;
  qa('option', sel).forEach(function (o) { var n = o.value === 'pins' ? m.pins.length : m.shapes.filter(function (s) { return s.l === o.value; }).length; o.textContent = mapLayerName(o.value) + ' (' + n + ')'; });
  sel.value = MAPV.layer;
}
function mapToolbar(m) {
  var tb = h('div', { 'class': 'mtools', role: 'toolbar', 'aria-label': 'Drawing tools' });
  MAP_TOOLS.forEach(function (t) {
    var b = h('button', { 'class': 'btn small mtool', type: 'button', 'data-tool': t[0], 'aria-pressed': String(MAPV.tool === t[0] && !MAPV.pinArm && !MAPV.stamp), 'aria-label': t[2].split(':')[0], title: t[2], text: t[1] });
    b.addEventListener('click', function () { mapTool(t[0]); });
    tb.appendChild(b);
  });
  var stS = h('select', { 'class': 'mst', 'aria-label': 'Line style', title: 'The style of a river or road (and of a line drawn next)' });
  MAP_LINE_STYLES.forEach(function (k) { stS.appendChild(h('option', { value: k, text: MAP_STYLE_LOOK[k][0] })); });
  stS.value = MAPV.st;
  stS.addEventListener('change', function () {   // a style brings its usual colour and width (both can be changed after)
    MAPV.st = stS.value; var lk = MAP_STYLE_LOOK[MAPV.st]; MAPV.stroke = lk[1]; MAPV.sw = lk[2];
    var s = mapShape(MAPV.sel); if (s && s.k === 'path' && !s.c) { s.st = MAPV.st; s.stroke = lk[1]; s.sw = lk[2]; touch({ noRender: true, now: true }); }
    buildMap();
  });
  var smo = h('label', { 'class': 'mchk', title: 'Coasts, regions and rivers drawn as smooth curves through their points (off: straight lines between them)' }, [h('input', { type: 'checkbox', checked: MAPV.smooth }), ' Smooth']);
  smo.firstChild.addEventListener('change', function () { MAPV.smooth = smo.firstChild.checked; var s = mapShape(MAPV.sel); if (s && s.k === 'path') { s.s = MAPV.smooth; mapChanged(); } });
  var colIn = function (cls, label, key, tip) {
    var inp = h('input', { type: 'color', 'class': cls, value: MAPV[key], 'aria-label': label });
    inp.addEventListener('input', function () { MAPV[key] = inp.value; });
    inp.addEventListener('change', function () {   // the picked shapes take the colour too
      var sel = mapSelShapes(); if (!sel.length) return;
      sel.forEach(function (s) {
        if (key === 'fill') { if (s.k === 'sym') mapRecolourSym(s, inp.value); else if (s.k === 'path' && !s.c) s.stroke = inp.value; else s.fill = inp.value; } else if (s.k !== 'sym') s.stroke = inp.value;
      });
      mapChanged();
    });
    return h('label', { 'class': 'mcol', title: tip }, [label, inp]);
  };
  var sw = h('input', { type: 'number', min: '0', max: '40', step: '0.5', value: String(MAPV.sw), 'class': 'msw', 'aria-label': 'Line width' });
  sw.addEventListener('change', function () {
    MAPV.sw = clamp(Number(sw.value) || 0, 0, 40);
    var sel = mapSelShapes().filter(function (s) { return s.k !== 'label' && s.k !== 'sym'; }); if (sel.length) { sel.forEach(function (s) { s.sw = MAPV.sw; }); mapChanged(); }
  });
  var ter = h('select', { 'class': 'mter', 'aria-label': 'Terrain colours', title: 'A terrain’s colour as the fill (and for the picked shapes)' });
  ter.appendChild(h('option', { value: '', text: 'Terrain…' }));
  MAP_TERRAIN.forEach(function (t) { ter.appendChild(h('option', { value: t[1], text: t[0] })); });
  ter.addEventListener('change', function () {
    if (!ter.value) return; MAPV.fill = ter.value;
    var sel = mapSelShapes().filter(function (s) { return !(s.k === 'path' && !s.c); });
    if (sel.length) { sel.forEach(function (s) { if (s.k === 'sym') mapRecolourSym(s, ter.value); else s.fill = ter.value; }); mapChanged(); }
    buildMap();
  });
  var un = h('button', { 'class': 'btn small icon', type: 'button', 'aria-label': 'Undo', title: 'Undo (⌘Z)', text: '↶' }), re = h('button', { 'class': 'btn small icon', type: 'button', 'aria-label': 'Redo', title: 'Redo (⇧⌘Z)', text: '↷' });
  un.addEventListener('click', undo); re.addEventListener('click', redo);
  var selB = h('span', { 'class': 'msel' });
  [['smaller', '−', 'Smaller'], ['bigger', '＋', 'Bigger'], ['dup', '⧉', 'Duplicate'], ['back', '↓', 'Send backward one step in its layer'], ['fwd', '↑', 'Bring forward one step in its layer'], ['front', '⤒', 'Bring to front in its layer'], ['piece', '★', 'Keep as a piece of your own (to stamp again, under Symbols)'], ['del', '🗑', 'Delete (⌫)']].forEach(function (a) {
    var b = h('button', { 'class': 'btn small icon', type: 'button', 'data-act': a[0], 'aria-label': a[2], title: a[2], text: a[1], disabled: 'disabled' });
    b.addEventListener('click', function () { mapAct(a[0]); });
    selB.appendChild(b);
  });
  [stS, smo, colIn('mfill', 'Fill', 'fill', 'Fill colour (of new shapes, and of the picked ones); a label’s words and a symbol’s main colour take it too'), colIn('mstroke', 'Line', 'stroke', 'Line colour'), h('label', { 'class': 'mcol', title: 'Line width (0 = no line)' }, ['Width', sw]), ter, h('span', { 'class': 'msep' }), un, re, h('span', { 'class': 'msep' }), selB].forEach(function (x) { tb.appendChild(x); });
  return tb;
}
function mapSide(m) {
  var side = h('div', { 'class': 'mside' }), tabs = h('div', { 'class': 'mtabs', role: 'tablist', 'aria-label': 'Map desk' });
  [['map', 'Map'], ['places', 'Places'], ['journeys', 'Journeys']].forEach(function (t) {
    var b = h('button', { 'class': 'mtab', type: 'button', role: 'tab', 'data-tab': t[0], 'aria-selected': String(MAPV.tab === t[0]), text: t[1] });
    b.addEventListener('click', function () { MAPV.tab = t[0]; MAPV.pinArm = ''; buildMap(); });
    tabs.appendChild(b);
  });
  side.appendChild(tabs);
  var paneMap = h('div', { 'class': 'mpane', 'data-pane': 'map', role: 'tabpanel' }), panePl = h('div', { 'class': 'mpane', 'data-pane': 'places', role: 'tabpanel' }), paneJ = h('div', { 'class': 'mpane', 'data-pane': 'journeys', role: 'tabpanel' });
  paneMap.hidden = MAPV.tab !== 'map'; panePl.hidden = MAPV.tab !== 'places'; paneJ.hidden = MAPV.tab !== 'journeys';
  mapSideMap(m, paneMap); mapSidePlaces(m, panePl); mapSideJourneys(m, paneJ);
  [paneMap, panePl, paneJ].forEach(function (p) { side.appendChild(p); });
  return side;
}
function mapSideMap(m, side) {
  if (APP) {
    side.appendChild(h('label', { 'for': 'mapLayerSel', text: 'Layer you draw on' }));
    var ls = h('select', { id: 'mapLayerSel', 'class': 'mlayers' });
    MAP_LAYERS.forEach(function (l) { ls.appendChild(h('option', { value: l[0], text: l[1] })); });
    ls.addEventListener('change', function () { MAPV.layer = ls.value; if (mapPrefs().only) { MAPV.sel = ''; MAPV.more = []; } mapDraw(); });
    side.appendChild(ls);
    var only = h('label', { 'class': 'mchk', title: 'Only the shapes on the layer you draw on can be picked, moved or changed' }, [h('input', { type: 'checkbox', checked: !!mapPrefs().only }), ' Edit only this layer']);
    only.firstChild.addEventListener('change', function () { mapPrefs().only = only.firstChild.checked; persistPrefs(); mapDraw(); });
    side.appendChild(only);
  }
  // each layer shown, dimmed or hidden, and its place (front at the top): closed at first
  var det = h('details', { 'class': 'mlaydet' }), list = h('div', { 'class': 'mlaylist' });
  det.appendChild(h('summary', { text: 'Layers' }));
  if (mapPrefs().layersOpen) det.open = true;
  det.addEventListener('toggle', function () { mapPrefs().layersOpen = det.open; persistPrefs(); });
  mapOrder(m).slice().reverse().forEach(function (k, i, arr) {
    var vs = h('select', { 'aria-label': mapLayerName(k) + ': shown, dimmed or hidden', 'data-layer': k });
    [['show', 'Shown'], ['dim', 'Dimmed'], ['hide', 'Hidden']].forEach(function (o) { vs.appendChild(h('option', { value: o[0], text: o[1] })); });
    vs.value = mapPrefs().vis[k] || 'show';
    vs.addEventListener('change', function () { mapPrefs().vis[k] = vs.value; persistPrefs(); mapDraw(); });
    var row = h('div', { 'class': 'mlayrow' }, [h('span', { 'class': 'mlayname', text: mapLayerName(k) }), vs]);
    if (APP) {
      var up = h('button', { 'class': 'btn small icon', type: 'button', 'aria-label': 'Bring ' + mapLayerName(k) + ' forward', title: 'Bring forward (over the layer above it)', text: '↑' });
      var dn = h('button', { 'class': 'btn small icon', type: 'button', 'aria-label': 'Send ' + mapLayerName(k) + ' back', title: 'Send back (under the layer below it)', text: '↓' });
      up.disabled = i === 0; dn.disabled = i === arr.length - 1;
      up.addEventListener('click', function () { mapLayerMove(k, 1); }); dn.addEventListener('click', function () { mapLayerMove(k, -1); });
      row.appendChild(up); row.appendChild(dn);
    }
    list.appendChild(row);
  });
  det.appendChild(list); side.appendChild(det);
  if (APP) side.appendChild(mapSymbolsSection(m));
  // a picture under the map, to draw over: closed at first
  var td = h('details', { 'class': 'mtracedet' }); td.appendChild(h('summary', { text: 'Trace a picture' }));
  if (mapPrefs().traceOpen) td.open = true;
  td.addEventListener('toggle', function () { mapPrefs().traceOpen = td.open; persistPrefs(); });
  if (APP) {
    var fi = h('input', { type: 'file', accept: 'image/*', hidden: 'hidden' }), ch = h('button', { 'class': 'btn small', type: 'button', text: m.trace ? 'Another picture…' : 'Choose a picture…' });
    ch.addEventListener('click', function () { if (needAddon('pictures')) fi.click(); });
    fi.addEventListener('change', function () { if (fi.files[0]) mapTraceFile(fi.files[0]); fi.value = ''; });
    td.appendChild(h('div', { 'class': 'mrow' }, [ch, fi]));
  }
  if (m.trace) {
    var on = h('label', { 'class': 'mchk' }, [h('input', { type: 'checkbox', checked: m.trace.on }), ' Show it']);
    on.firstChild.disabled = !APP;
    on.firstChild.addEventListener('change', function () { m.trace.on = on.firstChild.checked; touch({ noRender: true, now: true }); buildMap(); });
    var op = h('input', { type: 'range', min: '0.05', max: '1', step: '0.05', value: String(m.trace.op), 'aria-label': 'How strongly the picture shows' });
    op.disabled = !APP;
    op.addEventListener('input', function () { var im = $('#mapView .mtrace'); if (im) im.setAttribute('opacity', op.value); });
    op.addEventListener('change', function () { m.trace.op = Number(op.value); mapChanged(); });
    td.appendChild(on); td.appendChild(h('label', { 'class': 'mcol' }, ['Strength ', op]));
    if (APP) {
      var rm = h('button', { 'class': 'btn small', type: 'button', text: 'Take the picture away' });
      rm.addEventListener('click', function () { delete m.trace; touch({ noRender: true, now: true }); buildMap(); });
      td.appendChild(h('div', { 'class': 'mrow' }, [rm]));
    }
  } else if (!APP) td.appendChild(h('div', { 'class': 'muted', text: 'No picture under this map.' }));
  side.appendChild(td);
}
function mapLayerMove(k, dir) {   // dir 1: forward (drawn later), -1: back
  var m = mapCur(); if (!m) return;
  var o = mapOrder(m).slice(), i = o.indexOf(k), j = i + dir;
  if (i < 0 || j < 0 || j >= o.length) return;
  o[i] = o[j]; o[j] = k; m.order = o;
  touch({ noRender: true, now: true }); buildMap();
}
// ---- symbols: the packs (the add-on's user-map-symbols/ folder) and your own pieces
function mapSymFromSvg(text, vbText) {   // a pack's SVG, read as plain shapes only: groups flattened (their colours and moves passed down), everything else left out
  var doc;
  try { doc = new DOMParser().parseFromString(String(text || ''), 'image/svg+xml'); } catch (e) { return null; }
  var root = doc && doc.documentElement; if (!root || root.nodeName !== 'svg' || doc.getElementsByTagName('parsererror').length) return null;
  var vb = String(vbText || root.getAttribute('viewBox') || '0 0 100 100').trim().split(/[\s,]+/).map(Number);
  if (vb.length !== 4 || !(vb[2] > 0) || !(vb[3] > 0)) return null;
  var els = [], shift = vb[0] || vb[1] ? 'translate(' + (-vb[0]) + ' ' + (-vb[1]) + ')' : '';
  var walk = function (node, inh) {
    Array.prototype.forEach.call(node.children || [], function (c) {
      var t = c.nodeName, here = { fill: c.getAttribute('fill') || inh.fill, stroke: c.getAttribute('stroke') || inh.stroke, 'stroke-width': c.getAttribute('stroke-width') || inh['stroke-width'], transform: [inh.transform, c.getAttribute('transform')].filter(Boolean).join(' ') };
      if (t === 'g') { walk(c, here); return; }
      if (!MAP_SYM_TAGS[t]) return;
      var a = {};
      Array.prototype.forEach.call(c.attributes, function (at) { a[at.name] = at.value; });
      ['fill', 'stroke', 'stroke-width'].forEach(function (k) { if (a[k] === undefined && here[k]) a[k] = here[k]; });
      if (here.transform) a.transform = here.transform; else delete a.transform;
      els.push({ t: t, a: a });
    });
  };
  walk(root, { transform: shift });
  els = mapSymEls(els);
  return els.length ? { vb: [vb[2], vb[3]], els: els } : null;
}
function mapLoadPacks(done) {
  if (MAP_PACKS) { done(); return; }
  if (!SERVER || SERVER.web) { MAP_PACKS = []; MAP_PACKS_NOTE = 'Symbol packs come with the app.'; done(); return; }
  fetch('/api/maps/symbols', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
    var packs = [], bad = (j.skipped || []).slice();
    (j.packs || []).forEach(function (f) {
      var p; try { p = JSON.parse(f.text); } catch (e) { bad.push(f.file); return; }
      if (!p || typeof p !== 'object' || !Array.isArray(p.categories)) { bad.push(f.file); return; }
      var cats = [];
      p.categories.forEach(function (c) {
        if (!c || !Array.isArray(c.symbols)) return;
        var syms = [];
        c.symbols.forEach(function (sy) { var x = sy && typeof sy.name === 'string' ? mapSymFromSvg(sy.svg, sy.own_view ? '' : c.viewBox) : null; if (x) { x.name = sy.name.slice(0, 80); syms.push(x); } });
        if (syms.length) cats.push({ name: String(c.name || 'Symbols').slice(0, 80), syms: syms });
      });
      if (cats.length) packs.push({ name: String(p.name || f.file).slice(0, 80), order: typeof p.order === 'number' ? p.order : 99, cats: cats });
    });
    packs.sort(function (a, b) { return a.order - b.order || (a.name < b.name ? -1 : 1); });
    MAP_PACKS = packs; MAP_PACKS_NOTE = bad.length ? 'Left out (not a pack it can read): ' + bad.join(', ') : '';
    done();
  }).catch(function () { MAP_PACKS = []; MAP_PACKS_NOTE = 'The symbol packs could not be read.'; done(); });
}
function mapSymThumb(sym) {
  var s = sv('svg', { viewBox: '0 0 ' + sym.vb[0] + ' ' + sym.vb[1], width: 34, height: 34, 'aria-hidden': 'true' });
  sym.els.forEach(function (e) { var n = sv(e.t, {}, s); Object.keys(e.a).forEach(function (k) { n.setAttribute(k, e.a[k]); }); });
  return s;
}
function mapSymbolsSection(m) {
  var det = h('details', { 'class': 'msymdet' }), body = h('div', { 'class': 'msymbody' });
  det.appendChild(h('summary', { text: 'Symbols' }));
  if (mapPrefs().symOpen) det.open = true;
  var fill = function () {
    body.replaceChildren();
    var cats = [];
    (MAP_PACKS || []).forEach(function (p) { p.cats.forEach(function (c) { cats.push({ label: c.name + (MAP_PACKS.length > 1 ? ' (' + p.name + ')' : ''), items: c.syms.map(function (s) { return { sym: s }; }) }); }); });
    cats.push({ label: '★ Your pieces', items: (D.mapPieces || []).map(function (pc) { return { piece: pc }; }) });
    var cs = h('select', { 'class': 'msymcat', 'aria-label': 'Which symbols' });
    cats.forEach(function (c, i) { cs.appendChild(h('option', { value: String(i), text: c.label + ' (' + c.items.length + ')' })); });
    var ci = clamp(Number(mapPrefs().symCat) || 0, 0, cats.length - 1); cs.value = String(ci);
    cs.addEventListener('change', function () { mapPrefs().symCat = Number(cs.value); persistPrefs(); fill(); });
    var hq = h('button', { 'class': 'btn small icon', type: 'button', 'aria-label': 'About symbol packs', title: 'Symbols come from the packs in the add-on’s user-map-symbols/ folder (one .json file per pack, as Pixel Studios’ drawing desk keeps its ready-made shapes). Drop in a pack, then open the map desk again. ★ Your pieces are shapes you kept with ★.', text: '?' });
    hq.addEventListener('click', function () { openPop(hq, 'Symbol packs', function (pop) { pop.appendChild(h('div', { 'class': 'mhelptext', text: hq.title })); }); });
    body.appendChild(h('div', { 'class': 'mrow' }, [cs, hq]));
    var grid = h('div', { 'class': 'msymgrid' });
    (cats[ci] ? cats[ci].items : []).forEach(function (it) {
      var b = h('button', { 'class': 'btn small msym', type: 'button', 'aria-label': 'Stamp ' + (it.sym ? it.sym.name : it.piece.name), title: (it.sym ? it.sym.name : it.piece.name) + ': click, then click the map' });
      if (it.sym) b.appendChild(mapSymThumb(it.sym)); else b.appendChild(h('span', { 'class': 'mpiece', text: '★ ' + it.piece.name }));
      if (MAPV.stamp && (MAPV.stamp.sym === it.sym && it.sym || MAPV.stamp.piece === it.piece && it.piece)) b.classList.add('on');
      b.addEventListener('click', function () { MAPV.stamp = it.sym ? { sym: it.sym } : { piece: it.piece }; MAPV.pinArm = ''; if (it.sym) MAPV.layer = 'symbols'; MAPV.sel = ''; MAPV.more = []; buildMap(); toast('Click the map where it goes (Esc stops).'); });
      grid.appendChild(b);
      if (it.piece) {
        var x = h('button', { 'class': 'btn small icon', type: 'button', 'aria-label': 'Forget the piece ' + it.piece.name, title: 'Forget this piece (⌘Z brings it back)', text: '✕' });
        x.addEventListener('click', function () { D.mapPieces = D.mapPieces.filter(function (q) { return q !== it.piece; }); if (MAPV.stamp && MAPV.stamp.piece === it.piece) MAPV.stamp = null; touch({ noRender: true, now: true }); buildMap(); });
        grid.appendChild(x);
      }
    });
    if (!grid.childNodes.length) grid.appendChild(h('div', { 'class': 'muted', text: cats[ci] && cats[ci].label === '★ Your pieces' ? 'None yet: pick shapes on the map (⇧-click for several) and press ★.' : 'No symbols here.' }));
    body.appendChild(grid);
    if (MAP_PACKS_NOTE) body.appendChild(h('div', { 'class': 'muted', text: MAP_PACKS_NOTE }));
  };
  det.addEventListener('toggle', function () { mapPrefs().symOpen = det.open; persistPrefs(); if (det.open) mapLoadPacks(fill); });
  if (det.open) mapLoadPacks(fill);
  det.appendChild(body);
  return det;
}
// ---- places and pins (one pin per location on each map, kept as fractions of the map's size)
function mapPinOf(m, place) { return m.pins.filter(function (p) { return p.place === place; })[0] || null; }
function mapSetPin(m, place, x, y) {   // put (or move) the location's pin on this map
  if (!placeOf(place)) return;
  var fx = Math.round(clamp(x / m.w, 0, 1) * 10000) / 10000, fy = Math.round(clamp(y / m.h, 0, 1) * 10000) / 10000, p = mapPinOf(m, place);
  if (p) { p.x = fx; p.y = fy; }
  else {
    if (m.pins.length >= MAP_MAX.pins) { toast('A map holds at most ' + MAP_MAX.pins + ' pins.'); return; }
    var id; do { id = 'pin' + rand(6); } while (m.pins.some(function (q) { return q.id === id; }));
    m.pins.push({ id: id, place: place, x: fx, y: fy });
  }
  touch({ noRender: true, now: true }); buildMap();
}
function mapGo(id) {   // a pin that opens another map: go there, with a way back
  var cur = mapCur(), to = mapById(id); if (!to) return;
  if (cur) MAPV.back.push(cur.id);
  mapPrefs().cur = to.id; MAPV.sel = ''; MAPV.more = []; persistPrefs(); buildMap();
}
function mapPinClick(m, p) { if (p.to && mapById(p.to)) mapGo(p.to); else openDetail('place', p.place); }
function mapSidePlaces(m, side) {
  side.appendChild(h('div', { 'class': 'muted mhint', text: APP ? 'Drag a location onto the map to pin it there (or press 📍, then click the map). Drag a pin to move it; click it to open the location, or the map it leads to.' : 'The story’s locations pinned on this map.' }));
  var q = h('input', { type: 'search', 'class': 'mplq', placeholder: 'Find a location…', 'aria-label': 'Find a location' });
  side.appendChild(q);
  var list = h('div', { 'class': 'mpllist' });
  var groups = PGROUPS.map(function (g) { return { id: g.id, label: g.label || g.name || 'Group' }; }).concat([{ id: '', label: 'Locations' }]);
  var fill = function () {
    list.replaceChildren();
    var want = q.value.trim().toLowerCase();
    groups.forEach(function (g) {
      var ps = D.places.filter(function (p) { return (p.group || '') === g.id && (!want || p.name.toLowerCase().indexOf(want) >= 0); });
      if (!ps.length) return;
      var pinned = ps.filter(function (p) { return mapPinOf(m, p.id); }).length;
      var det = h('details', { 'class': 'mplgroup' }), key = 'pl:' + g.id;
      det.appendChild(h('summary', { text: g.label + ' · ' + pinned + ' of ' + ps.length + ' pinned' }));
      if (want || mapPrefs()[key]) det.open = true;   // closed at first; opened by a search, or as you left it
      det.addEventListener('toggle', function () { if (!want) { mapPrefs()[key] = det.open; persistPrefs(); } });
      ps.forEach(function (p) { det.appendChild(mapPlaceRow(m, p)); });
      list.appendChild(det);
    });
    if (!list.childNodes.length) list.appendChild(h('div', { 'class': 'muted', text: want ? 'No location with those letters.' : 'The story has no locations yet.' }));
  };
  q.addEventListener('input', fill);
  fill();
  side.appendChild(list);
}
function mapPlaceRow(m, p) {
  var pin = mapPinOf(m, p.id), row = h('div', { 'class': 'mplrow' + (pin ? ' pinned' : '') + (MAPV.pinArm === p.id ? ' armed' : ''), 'data-place': p.id });
  var nm = h('span', { 'class': 'mplname', text: (pin ? '📍 ' : '') + p.name, title: pin ? 'Open this location' : p.name });
  if (pin) { keyable(nm, function () { openDetail('place', p.id); }); nm.addEventListener('click', function () { openDetail('place', p.id); }); }
  row.appendChild(nm);
  if (!APP) return row;
  row.setAttribute('draggable', 'true');
  row.addEventListener('dragstart', function (ev) { ev.dataTransfer.setData('text/x-tl-place', p.id); ev.dataTransfer.effectAllowed = 'copy'; });
  var arm = h('button', { 'class': 'btn small icon', type: 'button', 'aria-label': (pin ? 'Move the pin of ' : 'Pin ') + p.name, title: (pin ? 'Move its pin' : 'Pin it') + ': press, then click the map', text: '📍' });
  arm.addEventListener('click', function () { MAPV.pinArm = MAPV.pinArm === p.id ? '' : p.id; MAPV.stamp = null; buildMap(); if (MAPV.pinArm) toast('Click the map where ' + p.name + ' is (Esc stops).'); });
  row.appendChild(arm);
  if (pin) {
    var to = h('select', { 'class': 'mplto', 'aria-label': 'The map the pin of ' + p.name + ' opens', title: 'A map this pin opens (a city’s own map, say): clicking the pin goes there' });
    to.appendChild(h('option', { value: '', text: 'Opens: its details' }));
    D.maps.forEach(function (x) { if (x.id !== m.id) to.appendChild(h('option', { value: x.id, text: 'Opens: ' + x.name })); });
    to.value = pin.to || '';
    to.addEventListener('change', function () { if (to.value) pin.to = to.value; else delete pin.to; touch({ noRender: true, now: true }); buildMap(); });
    var un = h('button', { 'class': 'btn small icon', type: 'button', 'aria-label': 'Take the pin of ' + p.name + ' off this map', title: 'Take its pin off this map (⌘Z puts it back)', text: '✕' });
    un.addEventListener('click', function () { m.pins = m.pins.filter(function (x) { return x !== pin; }); touch({ noRender: true, now: true }); buildMap(); });
    row.appendChild(to); row.appendChild(un);
  }
  return row;
}
// ---- journeys: a chapter slider, the characters shown on the chart as dots at their locations' pins
function mapJourneyBar(m) {
  var n = typeof M === 'number' ? M : 0, bar = h('div', { 'class': 'mjour' });
  MAPV.t = clamp(MAPV.t || 0, 0, Math.max(0, n - 1));
  var prev = h('button', { 'class': 'btn small icon', type: 'button', 'aria-label': 'The chapter before', title: 'The chapter before', text: '◀' });
  var play = h('button', { 'class': 'btn small icon mplay', type: 'button', 'aria-label': MAPV.play ? 'Stop' : 'Play the chapters', title: MAPV.play ? 'Stop' : 'Play: chapter after chapter', text: MAPV.play ? '⏸' : '▶' });
  var next = h('button', { 'class': 'btn small icon', type: 'button', 'aria-label': 'The chapter after', title: 'The chapter after', text: '▶▏' });
  var sl = h('input', { type: 'range', min: '0', max: String(Math.max(0, n - 1)), step: '1', value: String(MAPV.t), 'class': 'mslider', 'aria-label': 'Chapter' });
  var lab = h('span', { 'class': 'mchap', 'aria-live': 'polite' });
  prev.addEventListener('click', function () { mapStep(-1); }); next.addEventListener('click', function () { mapStep(1); });
  play.addEventListener('click', function () { if (MAPV.play) mapStopPlay(); else mapStartPlay(); });
  sl.addEventListener('input', function () { mapJourneyTo(Number(sl.value), false); });
  [prev, play, next, sl, lab].forEach(function (x) { bar.appendChild(x); });
  if (!n) { sl.disabled = prev.disabled = next.disabled = play.disabled = true; lab.textContent = 'No chapters yet.'; }
  return bar;
}
function mapColLabel(t) { var c = COLS && COLS[t]; if (!c) return ''; var ci = typeof c.ci === 'number' ? c.ci : t; return CH && CH[ci] ? chapTitle(ci, CH[ci]) : 'Chapter ' + (t + 1); }
function mapWho(m, t) {   // where each character shown on the chart is at column t, on this map: [{e, x, y}]
  var out = [];
  ENT.forEach(function (e, id) {
    if (!isVisible(e)) return;
    var arr = POS_C.get(id), pl = arr ? arr[t] : null, pin = pl && mapPinOf(m, pl);
    if (pin && placeOf(pl)) out.push({ e: e, x: pin.x * m.w, y: pin.y * m.h, place: pl });
  });
  var byPlace = {};   // several at one place: round it, so each can be seen
  out.forEach(function (w) { (byPlace[w.place] = byPlace[w.place] || []).push(w); });
  Object.keys(byPlace).forEach(function (k) {
    var l = byPlace[k], r = mapPinR(m) * 2.2;
    if (l.length > 1) l.forEach(function (w, i) { var a = 2 * Math.PI * i / l.length - Math.PI / 2; w.x += Math.cos(a) * r; w.y += Math.sin(a) * r; });
  });
  return out;
}
function mapRoute(m, a, b) {   // a road or river drawn from one pin to the other (either way round): the drawn line, and whether to go along it backwards
  var tol = Math.max(m.w, m.h) * 0.03, pa = mapPinOf(m, a), pb = mapPinOf(m, b);
  if (!pa || !pb) return null;
  var A = [pa.x * m.w, pa.y * m.h], B = [pb.x * m.w, pb.y * m.h], near = function (q, P) { return Math.hypot(q[0] - P[0], q[1] - P[1]) <= tol; };
  for (var i = 0; i < m.shapes.length; i++) {
    var s = m.shapes[i]; if (s.k !== 'path' || s.c) continue;
    var f = s.p[0], l = s.p[s.p.length - 1], rev = null;
    if (near(f, A) && near(l, B)) rev = false; else if (near(f, B) && near(l, A)) rev = true;
    if (rev === null) continue;
    var el = $('#mapView .mshape[data-id="' + s.id + '"] > path');
    if (el && el.getTotalLength) return { el: el, rev: rev };
  }
  return null;
}
function mapJourneyDraw(animFrom) {   // the dots at chapter MAPV.t; animFrom: the chapter they come from (they travel), or false
  var m = mapCur(), svg = $('#mapView .msvg'), g = svg && svg.querySelector('.mjourney'); if (!m || !g) return;
  cancelAnimationFrame(MAPV.anim);
  var now = mapWho(m, MAPV.t), from = animFrom === false ? null : mapWho(m, animFrom), prevAt = {};
  (from || []).forEach(function (w) { prevAt[w.e.id] = w; });
  g.replaceChildren();
  var r = mapPinR(m) * 0.9, dots = now.map(function (w) {
    var c = sv('circle', { r: r, cx: w.x, cy: w.y, stroke: '#ffffff', 'stroke-width': r / 3, 'class': 'mdot', 'data-ent': w.e.id }, g);
    c.style.fill = colOf(w.e);   // (a checked colour, or a colour variable: set as a style so the variable works)
    var tt = sv('title', {}, c); tt.textContent = w.e.name + ' · ' + mapPlaceName(w.place);
    var p0 = prevAt[w.e.id], route = p0 && p0.place !== w.place ? mapRoute(m, p0.place, w.place) : null;
    return { c: c, to: w, from: p0 && p0.place !== w.place ? p0 : null, route: route };
  });
  var lab = $('#mapView .mchap'); if (lab) lab.textContent = mapColLabel(MAPV.t) + ' · ' + now.length + (now.length === 1 ? ' character' : ' characters') + ' on this map';
  var sl = $('#mapView .mslider'); if (sl) sl.value = String(MAPV.t);
  var moving = dots.filter(function (d) { return d.from; });
  if (!moving.length) return;
  var t0 = performance.now(), dur = 900;
  var frame = function (ts) {
    var k = clamp((ts - t0) / dur, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    moving.forEach(function (d) {
      var x, y;
      if (d.route) {   // along the road or river drawn between the two pins
        var L = d.route.el.getTotalLength(), pt = d.route.el.getPointAtLength((d.route.rev ? 1 - e : e) * L);
        x = pt.x; y = pt.y;
        if (k >= 1) { x = d.to.x; y = d.to.y; }
      } else { x = d.from.x + (d.to.x - d.from.x) * e; y = d.from.y + (d.to.y - d.from.y) * e; }
      d.c.setAttribute('cx', x); d.c.setAttribute('cy', y);
    });
    if (k < 1) MAPV.anim = requestAnimationFrame(frame);
  };
  moving.forEach(function (d) { d.c.setAttribute('cx', d.from.x); d.c.setAttribute('cy', d.from.y); });
  MAPV.anim = requestAnimationFrame(frame);
}
function mapJourneyTo(t, travel) { var n = typeof M === 'number' ? M : 0; if (!n) return; var from = MAPV.t; MAPV.t = clamp(t, 0, n - 1); mapJourneyDraw(travel && from !== MAPV.t ? from : false); }
function mapStep(d) { mapJourneyTo((MAPV.t || 0) + d, true); }
function mapStartPlay() {
  var n = typeof M === 'number' ? M : 0; if (n < 2) return;
  if (MAPV.t >= n - 1) MAPV.t = 0;
  MAPV.play = setInterval(function () { if (MAPV.t >= n - 1) { mapStopPlay(); return; } mapStep(1); }, 1500);
  var b = $('#mapView .mplay'); if (b) { b.textContent = '⏸'; b.setAttribute('aria-label', 'Stop'); b.title = 'Stop'; }
  mapJourneyDraw(false);
}
function mapStopPlay(quiet) {
  if (MAPV.play) clearInterval(MAPV.play); MAPV.play = 0;
  if (quiet) return;
  var b = $('#mapView .mplay'); if (b) { b.textContent = '▶'; b.setAttribute('aria-label', 'Play the chapters'); b.title = 'Play: chapter after chapter'; }
}
function mapSideJourneys(m, side) {
  side.appendChild(h('div', { 'class': 'muted mhint', text: 'Every character the chart shows is a dot at their location in the chapter on the slider (only locations pinned on this map). Step or play through the chapters: they travel along a road or river drawn from one pin to the other, or go straight. Who is shown follows the chart: Filters, and showing or hiding someone in Cast.' }));
  var pinned = m.pins.length;
  if (!pinned) side.appendChild(h('div', { 'class': 'muted', text: 'Pin some locations first (the Places tab).' }));
}
// ---- export: the map as an SVG or PNG picture (the layers shown now; the traced picture is only a drawing aid and stays out)
function mapExportSvg(m) {
  var vis = mapPrefs().vis, s = sv('svg', { viewBox: '0 0 ' + m.w + ' ' + m.h, width: m.w, height: m.h });
  var t = sv('title', {}, s); t.textContent = m.name;
  sv('rect', { x: 0, y: 0, width: m.w, height: m.h, fill: '#fbf8f1' }, s);
  mapOrder(m).forEach(function (k) {
    if ((vis[k] || 'show') === 'hide') return;
    var g = sv('g', { id: 'layer-' + k }, s);
    if (k === 'pins') m.pins.forEach(function (p) { if (placeOf(p.place)) g.appendChild(mapPinEl(m, p)); });
    else m.shapes.forEach(function (x) { if (x.l === k) g.appendChild(mapShapeEl(x)); });
  });
  qa('.mhit', s).forEach(function (x) { x.remove(); });
  qa('[class]', s).forEach(function (x) { x.removeAttribute('class'); });
  qa('[data-id], [data-pin], [data-place]', s).forEach(function (x) { x.removeAttribute('data-id'); x.removeAttribute('data-pin'); x.removeAttribute('data-place'); });
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(s);
}
function mapExport(kind) {
  var m = mapCur(); if (!m) return;
  var base = (m.name || 'map').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'map', text = mapExportSvg(m);
  if (kind === 'svg') { download(base + '.svg', text, 'image/svg+xml'); toast('Saved ' + base + '.svg (in your Downloads).'); return; }
  var url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' })), im = new Image();
  im.onload = function () {
    var sc = Math.min(2, 8000 / Math.max(m.w, m.h)), cv = document.createElement('canvas');
    cv.width = Math.round(m.w * sc); cv.height = Math.round(m.h * sc);
    cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
    URL.revokeObjectURL(url);
    cv.toBlob(function (b) { if (!b) { toast('The PNG could not be made.'); return; } download(base + '.png', b, 'image/png'); toast('Saved ' + base + '.png (in your Downloads).'); }, 'image/png');
  };
  im.onerror = function () { URL.revokeObjectURL(url); toast('The PNG could not be made.'); };
  im.src = url;
}
// ---- making and changing
function mapNew() {
  if (!APP) return;
  var v = prompt('A name for the new map (a world, a city, a palace…):', (D.maps || []).length ? 'Map ' + ((D.maps || []).length + 1) : 'World');
  if (v === null) { buildMap(); return; }
  if ((D.maps || []).length >= MAP_MAX.maps) { toast('A story holds at most ' + MAP_MAX.maps + ' maps.'); buildMap(); return; }
  var id; do { id = 'map' + rand(6); } while ((D.maps || []).some(function (x) { return x.id === id; }));
  D.maps = (D.maps || []).concat([{ id: id, name: (v.trim() || 'Map').slice(0, MAP_MAX.name), w: 1600, h: 1000, shapes: [], pins: [] }]);
  mapPrefs().cur = id; MAPV.sel = ''; MAPV.more = []; MAPV.back = []; persistPrefs();
  touch({ noRender: true, now: true }); buildMap();
}
function mapTool(t) {
  MAPV.tool = t; MAPV.draft = null; MAPV.pinArm = ''; MAPV.stamp = null;
  if (t !== 'select') { MAPV.sel = ''; MAPV.more = []; }   // a drawing tool lets go of the picked shapes, so new colours are for new shapes
  if (t === 'route') { var lk = MAP_STYLE_LOOK[MAPV.st]; MAPV.stroke = lk[1]; MAPV.sw = lk[2]; }
  buildMap();
  var svg = $('#mapView .msvg'); if (svg) svg.focus({ preventScroll: true });
}
function mapAct(a) {
  var m = mapCur(), sel = mapSelShapes(); if (!m || !sel.length) return;
  if (a === 'bigger' || a === 'smaller') sel.forEach(function (s) { mapScale(s, a === 'bigger' ? 1.12 : 1 / 1.12); });
  else if (a === 'dup') {
    if (m.shapes.length + sel.length > MAP_MAX.shapes) { toast('A map holds at most ' + MAP_MAX.shapes + ' shapes.'); return; }
    var ids = [];
    sel.forEach(function (s) { var c = JSON.parse(JSON.stringify(s)); c.id = mapNewId(m); mapMove(c, 12, 12); m.shapes.splice(m.shapes.indexOf(s) + 1, 0, c); ids.push(c.id); });
    MAPV.sel = ids[0]; MAPV.more = ids.slice(1);
  } else if (a === 'del') { m.shapes = m.shapes.filter(function (x) { return sel.indexOf(x) < 0; }); MAPV.sel = ''; MAPV.more = []; }
  else if (a === 'piece') { mapKeepPiece(sel); return; }
  else {   // its place among the shapes of its own layer (one shape picked)
    var s = sel[0], all = m.shapes, lay = all.filter(function (x) { return x.l === s.l; }), i = lay.indexOf(s);
    var to = a === 'front' ? lay.length - 1 : a === 'fwd' ? i + 1 : i - 1;
    if (to < 0 || to >= lay.length || to === i) { toast(a === 'back' ? 'Already at the back of its layer' : 'Already in front in its layer'); return; }
    var other = lay[to];
    all.splice(all.indexOf(s), 1); var at = all.indexOf(other); all.splice(to > i ? at + 1 : at, 0, s);
  }
  mapChanged();
}
function mapKeepPiece(sel) {   // the picked shapes, kept round their middle, to stamp again (★ Your pieces, under Symbols)
  if ((D.mapPieces || []).length >= MAP_MAX.pieces) { toast('A story keeps at most ' + MAP_MAX.pieces + ' pieces.'); return; }
  var v = prompt('A name for this piece (a gate, a harbour, a palace…):', sel.length === 1 && sel[0].k === 'label' ? sel[0].t : 'My piece');
  if (v === null) return;
  var b = sel.map(mapBox), x0 = Math.min.apply(null, b.map(function (q) { return q.x; })), y0 = Math.min.apply(null, b.map(function (q) { return q.y; }));
  var x1 = Math.max.apply(null, b.map(function (q) { return q.x + q.w; })), y1 = Math.max.apply(null, b.map(function (q) { return q.y + q.h; })), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  var shapes = sel.map(function (s, i) { var c = JSON.parse(JSON.stringify(s)); c.id = 'p' + i; mapMove(c, -cx, -cy); return c; });
  var id; do { id = 'pc' + rand(6); } while ((D.mapPieces || []).some(function (q) { return q.id === id; }));
  D.mapPieces = (D.mapPieces || []).concat([{ id: id, name: (v.trim() || 'My piece').slice(0, MAP_MAX.name), shapes: shapes }]);
  touch({ noRender: true, now: true }); buildMap();
  toast('Kept “' + (v.trim() || 'My piece') + '”: it is under Symbols ▸ ★ Your pieces, to stamp on any map.');
}
function mapStampAt(m, p) {   // the armed symbol or piece, put where the map was clicked
  var st = MAPV.stamp; if (!st) return;
  if (st.sym) {
    var size = Math.max(m.w, m.h) / 16, ar = st.sym.vb[1] / st.sym.vb[0], w = r1(ar > 1 ? size / ar : size), hh = r1(ar > 1 ? size : size * ar);
    mapAdd({ k: 'sym', x: r1(p[0] - w / 2), y: r1(p[1] - hh / 2), w: w, h: hh, vb: st.sym.vb.slice(), els: JSON.parse(JSON.stringify(st.sym.els)), name: st.sym.name, l: 'symbols' });
  } else if (st.piece && mapById(m.id)) {
    if (m.shapes.length + st.piece.shapes.length > MAP_MAX.shapes) { toast('A map holds at most ' + MAP_MAX.shapes + ' shapes.'); return; }
    var ids = [];
    st.piece.shapes.forEach(function (s) { var c = JSON.parse(JSON.stringify(s)); c.id = mapNewId(m); mapMove(c, p[0], p[1]); m.shapes.push(c); ids.push(c.id); });
    MAPV.sel = ids[0]; MAPV.more = ids.slice(1);
    mapChanged();
  }
}
function mapAdd(s) {   // a new shape on the layer you draw on (or its own), with the colours chosen
  var m = mapCur(); if (!m) return null;
  if (m.shapes.length >= MAP_MAX.shapes) { toast('A map holds at most ' + MAP_MAX.shapes + ' shapes.'); return null; }
  s.id = mapNewId(m); s.l = s.l || (MAPV.layer === 'pins' ? 'symbols' : MAPV.layer);
  if (s.fill === undefined) s.fill = MAPV.fill;
  if (s.stroke === undefined) s.stroke = MAPV.stroke;
  if (s.sw === undefined) s.sw = MAPV.sw;
  m.shapes.push(s);
  mapChanged();
  return s;
}
function mapFinishDraft(closed) {
  var dr = MAPV.draft; MAPV.draft = null;
  if (!dr) return;
  var pts = dr.pts.slice(0, MAP_MAX.points);
  if (pts.length < (closed ? 3 : 2)) { mapOverlay(); if (pts.length) toast(closed ? 'A region needs three points at least.' : 'A river or road needs two points at least.'); return; }
  if (closed) mapAdd({ k: 'path', p: pts, c: true, s: MAPV.smooth, st: '' });
  else mapAdd({ k: 'path', p: pts, c: false, s: MAPV.smooth, st: MAPV.st, fill: 'none', sw: MAPV.sw || MAP_STYLE_LOOK[MAPV.st][2] });
}
function mapPt(svg, e) { var p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; var q = p.matrixTransform(svg.getScreenCTM().inverse()); return [r1(q.x), r1(q.y)]; }
function mapWireView(svg, m) {   // a read-only copy: pins still open their location or map
  svg.addEventListener('click', function (e) { var pg = e.target.closest && e.target.closest('.mpin'), p = pg && m.pins.filter(function (x) { return x.id === pg.getAttribute('data-pin'); })[0]; if (p) mapPinClick(m, p); });
}
function mapWire(svg, m) {
  var pickable = function (s) { return s && (!mapPrefs().only || s.l === MAPV.layer) && (mapPrefs().vis[s.l] || 'show') === 'show'; };
  svg.addEventListener('dragover', function (e) { if (Array.prototype.indexOf.call(e.dataTransfer.types, 'text/x-tl-place') >= 0) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  svg.addEventListener('drop', function (e) { var pl = e.dataTransfer.getData('text/x-tl-place'); if (!pl) return; e.preventDefault(); var p = mapPt(svg, e); mapSetPin(m, pl, p[0], p[1]); });
  svg.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    svg.focus({ preventScroll: true });   // so ⌘Z, Delete, the arrow keys, Enter and Esc reach the board
    var p = mapPt(svg, e), pg = e.target.closest && e.target.closest('.mpin'), g = e.target.closest && e.target.closest('.mshape'), s = g ? mapShape(g.getAttribute('data-id')) : null, t = MAPV.tool;
    if (MAPV.pinArm) { var pl = MAPV.pinArm; MAPV.pinArm = ''; mapSetPin(m, pl, p[0], p[1]); e.preventDefault(); return; }
    if (MAPV.stamp) { mapStampAt(m, p); e.preventDefault(); return; }
    if (pg && t === 'select' && (mapPrefs().vis.pins || 'show') === 'show') {   // a pin: drag to move it, click to open it
      var pin = m.pins.filter(function (x) { return x.id === pg.getAttribute('data-pin'); })[0];
      if (pin) { MAPV.drag = { mode: 'pin', pin: pin, g: pg, x: p[0], y: p[1], dx: 0, dy: 0 }; try { svg.setPointerCapture(e.pointerId); } catch (err) { /* a synthetic pointer */ } e.preventDefault(); return; }
    }
    if (t === 'fill') {
      if (!pickable(s)) return;
      if (s.k === 'sym') mapRecolourSym(s, MAPV.fill);
      else if (s.k === 'label') s.fill = MAPV.fill;
      else if (e.shiftKey || (s.k === 'path' && !s.c)) s.stroke = MAPV.stroke; else s.fill = MAPV.fill;
      mapChanged(); e.preventDefault(); return;
    }
    if (t === 'select') {
      var ptEl = e.target.closest && e.target.closest('.mpt'), cur = mapShape(MAPV.sel);
      if (ptEl && cur && cur.k === 'path' && !MAPV.more.length) {   // a point of the picked line: drag it (⌥-click removes it)
        var pi = Number(ptEl.getAttribute('data-i'));
        if (e.altKey) { if (cur.p.length > (cur.c ? 3 : 2)) { cur.p.splice(pi, 1); mapChanged(); } else toast('That would leave too few points.'); e.preventDefault(); return; }
        MAPV.drag = { mode: 'point', s: cur, i: pi, x: p[0], y: p[1] };
      } else if (pickable(s)) {
        if (e.shiftKey) {   // ⇧-click: add to (or take out of) the pick
          var ids = mapSelIds(), k = ids.indexOf(s.id);
          if (k >= 0) ids.splice(k, 1); else ids.push(s.id);
          MAPV.sel = ids[0] || ''; MAPV.more = ids.slice(1); mapOverlay(); e.preventDefault(); return;
        }
        if (mapSelIds().indexOf(s.id) < 0) { MAPV.sel = s.id; MAPV.more = []; }
        mapOverlay();
        var moving = mapSelShapes().map(function (x) { return { s: x, g: svg.querySelector('.mshape[data-id="' + x.id + '"]') }; });
        MAPV.drag = { mode: 'move', list: moving, x: p[0], y: p[1], dx: 0, dy: 0 };
      } else { MAPV.sel = ''; MAPV.more = []; mapOverlay(); return; }
    } else if (t === 'coast' || t === 'route') {
      var dr = MAPV.draft;
      if (!dr) dr = MAPV.draft = { pts: [] };
      var z = mapZ(), first = dr.pts[0];
      if (t === 'coast' && first && dr.pts.length >= 3 && Math.hypot(first[0] - p[0], first[1] - p[1]) < 10 / z) { mapFinishDraft(true); e.preventDefault(); return; }
      if (e.detail >= 2) { mapFinishDraft(t === 'coast'); e.preventDefault(); return; }   // a double-click ends it
      if (t === 'route' && !dr.pts.length && pg) {   // a road started on a pin starts exactly at it
        var pp = m.pins.filter(function (x) { return x.id === pg.getAttribute('data-pin'); })[0]; if (pp) p = [r1(pp.x * m.w), r1(pp.y * m.h)];
      }
      dr.pts.push(p); mapOverlay(); e.preventDefault(); return;
    } else if (t === 'label') {
      var txt = prompt('The label’s words (a place, a sea, a range…):', '');
      if (txt && txt.trim()) mapAdd({ k: 'label', x: p[0], y: p[1], t: txt.trim().slice(0, MAP_MAX.label), fs: 24, fill: MAPV.fill === MAPV.stroke ? MAPV.fill : MAPV.stroke });
      e.preventDefault(); return;
    } else {   // drag out a new shape: previewed in the overlay, made on release
      MAPV.drag = { mode: t, x: p[0], y: p[1], pts: [p] };
    }
    try { svg.setPointerCapture(e.pointerId); } catch (err) { /* a synthetic pointer */ }
    e.preventDefault();
  });
  svg.addEventListener('pointermove', function (e) {
    var p = mapPt(svg, e), d = MAPV.drag;
    if (!d) { if (MAPV.draft) { MAPV.draft.hover = p; mapOverlay(); } return; }
    if (d.mode === 'move') { d.dx = p[0] - d.x; d.dy = p[1] - d.y; d.list.forEach(function (x) { if (x.g) x.g.setAttribute('transform', 'translate(' + d.dx + ' ' + d.dy + ')'); }); return; }
    if (d.mode === 'pin') { d.dx = p[0] - d.x; d.dy = p[1] - d.y; d.g.setAttribute('transform', 'translate(' + d.dx + ' ' + d.dy + ')'); return; }
    if (d.mode === 'point') { d.s.p[d.i] = p; var g = svg.querySelector('.mshape[data-id="' + d.s.id + '"]'); if (g) g.replaceWith(mapShapeEl(d.s)); mapOverlay(); return; }
    d.pts.push(p); d.cur = p;
    var ov = svg.querySelector('.mover'), x0 = Math.min(d.x, p[0]), y0 = Math.min(d.y, p[1]), w = Math.abs(p[0] - d.x), hh = Math.abs(p[1] - d.y), el;
    ov.replaceChildren();
    if (d.mode === 'ellipse') el = sv('ellipse', { cx: (d.x + p[0]) / 2, cy: (d.y + p[1]) / 2, rx: w / 2, ry: hh / 2 });
    else if (d.mode === 'rect' || d.mode === 'round') el = sv('rect', { x: x0, y: y0, width: w, height: hh, rx: d.mode === 'round' ? Math.min(w, hh) / 2.5 : 0 });
    else el = sv('path', { d: d.mode === 'line' ? 'M' + d.x + ' ' + d.y + ' L' + p[0] + ' ' + p[1] : mapPathD(d.pts, false, true) });
    el.setAttribute('class', 'mdraft'); el.setAttribute('stroke-width', 2 / mapZ()); ov.appendChild(el);
  });
  var up = function () {
    var d = MAPV.drag; MAPV.drag = null; if (!d) return;
    if (d.mode === 'move') {
      if (Math.abs(d.dx) + Math.abs(d.dy) > 0.1) { d.list.forEach(function (x) { mapMove(x.s, d.dx, d.dy); }); mapChanged(); }
      else d.list.forEach(function (x) { if (x.g) x.g.removeAttribute('transform'); });
      return;
    }
    if (d.mode === 'pin') {
      if (Math.hypot(d.dx, d.dy) > 3 / mapZ()) mapSetPin(m, d.pin.place, d.pin.x * m.w + d.dx, d.pin.y * m.h + d.dy);
      else { d.g.removeAttribute('transform'); mapPinClick(m, d.pin); }
      return;
    }
    if (d.mode === 'point') { mapChanged(); return; }
    var p = d.cur || [d.x, d.y], w = Math.abs(p[0] - d.x), hh = Math.abs(p[1] - d.y);
    if (w < 1.5 && hh < 1.5) { mapOverlay(); return; }   // a click, not a shape
    var x0 = Math.min(d.x, p[0]), y0 = Math.min(d.y, p[1]);
    if (d.mode === 'ellipse') mapAdd({ k: 'ellipse', cx: r1((d.x + p[0]) / 2), cy: r1((d.y + p[1]) / 2), rx: r1(w / 2), ry: r1(hh / 2) });
    else if (d.mode === 'rect' || d.mode === 'round') mapAdd({ k: 'rect', x: x0, y: y0, w: r1(w), h: r1(hh), r: d.mode === 'round' ? r1(Math.min(w, hh) / 2.5) : 0 });
    else if (d.mode === 'line') mapAdd({ k: 'path', p: [[d.x, d.y], p], c: false, s: false, st: '', fill: 'none', sw: MAPV.sw || 3 });
    else if (d.mode === 'pen') {   // freehand: every few units a point, so the line stays light
      var pts = [d.pts[0]];
      d.pts.forEach(function (q) { var l = pts[pts.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) >= 4) pts.push(q); });
      if (pts.length < 2) pts.push(p);
      mapAdd({ k: 'path', p: pts.slice(0, MAP_MAX.points), c: false, s: true, st: '', fill: 'none', sw: MAPV.sw || 3 });
    }
  };
  svg.addEventListener('pointerup', up);
  svg.addEventListener('pointercancel', up);
  svg.addEventListener('keydown', function (e) {
    if ((MAPV.pinArm || MAPV.stamp) && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); MAPV.pinArm = ''; MAPV.stamp = null; buildMap(); return; }
    if (MAPV.draft && (e.key === 'Enter' || e.key === 'Escape')) {
      e.preventDefault(); e.stopPropagation();
      if (e.key === 'Enter') mapFinishDraft(MAPV.tool === 'coast'); else { MAPV.draft = null; mapOverlay(); }
      return;
    }
    var sel = mapSelShapes(); if (!sel.length) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); e.stopPropagation(); mapAct('del'); return; }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); MAPV.sel = ''; MAPV.more = []; mapOverlay(); return; }
    var n = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (n) { e.preventDefault(); var k = e.shiftKey ? 10 : 1; sel.forEach(function (s) { mapMove(s, n[0] * k, n[1] * k); }); mapChanged(); }
  });
  svg.addEventListener('dblclick', function (e) {   // a label's words change by double-clicking it
    var g = e.target.closest && e.target.closest('.mshape'), s = g && mapShape(g.getAttribute('data-id'));
    if (MAPV.tool !== 'select' || !s || s.k !== 'label' || !pickable(s)) return;
    var v = prompt('The label’s words:', s.t); if (v === null || !v.trim()) return;
    s.t = v.trim().slice(0, MAP_MAX.label); mapChanged();
  });
}
function mapTraceFile(file) {   // a picture to trace over: made smaller when it is very large (4000 pixels at most, the owner 2026-12-09), kept in the story's images/
  var m = mapCur(); if (!m || !/^image\//.test(file.type)) { toast('Choose a picture file (png, jpg, gif or webp).'); return; }
  var rd = new FileReader();
  rd.onload = function () {
    var im = new Image();
    im.onload = function () {
      var sc = Math.min(1, 4000 / Math.max(im.width, im.height)), cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(im.width * sc)); cv.height = Math.max(1, Math.round(im.height * sc));
      cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      var png = file.type === 'image/png', url = cv.toDataURL(png ? 'image/png' : 'image/jpeg', 0.9);
      if (png && url.length > 20000000) { png = false; url = cv.toDataURL('image/jpeg', 0.88); }
      sendImage(png ? 'png' : 'jpg', url.split(',')[1], function (name) {
        var mm = mapCur(); if (!mm) return;
        if (!mm.shapes.length) mm.h = Math.round(clamp(mm.w * cv.height / cv.width, 100, 10000));   // a new map takes the picture's shape
        mm.trace = { f: name, on: true, op: 0.35 };
        touch({ noRender: true, now: true }); buildMap();
        toast('The picture is under the map, faint: draw over it. Hide it in Trace a picture when you are done.');
      });
    };
    im.onerror = function () { toast('That file is not a picture the app can read.'); };
    im.src = rd.result;
  };
  rd.readAsDataURL(file);
}
function mapDescribe(a, b) {   // what changed in the maps, for undo and redo
  var out = [], am = {}, bm = {}, J = JSON.stringify;
  (a.maps || []).forEach(function (m) { am[m.id] = m; }); (b.maps || []).forEach(function (m) { bm[m.id] = m; });
  (b.maps || []).forEach(function (m) {
    var o = am[m.id], nm = '“' + m.name + '”';
    if (!o) { out.push('Added the map ' + nm); return; }
    if (o.name !== m.name) out.push('Renamed the map “' + o.name + '” to ' + nm);
    var os = {}, ns = {}; o.shapes.forEach(function (s) { os[s.id] = J(s); }); m.shapes.forEach(function (s) { ns[s.id] = J(s); });
    var add = m.shapes.filter(function (s) { return !os[s.id]; }).length, rem = o.shapes.filter(function (s) { return !ns[s.id]; }).length, chg = m.shapes.filter(function (s) { return os[s.id] && os[s.id] !== ns[s.id]; }).length;
    var n = function (k, w) { return k + ' ' + (w === 1 ? 'a shape' : w + ' shapes'); };
    if (add) out.push(n('Drew', add) + ' on the map ' + nm);
    if (rem) out.push(n('Removed', rem) + ' from the map ' + nm);
    if (chg) out.push(n('Changed', chg) + ' on the map ' + nm);
    if (!add && !rem && !chg && o.shapes.map(function (s) { return s.id; }).join() !== m.shapes.map(function (s) { return s.id; }).join()) out.push('Moved a shape in front of or behind another on the map ' + nm);
    var op = {}, np = {}; (o.pins || []).forEach(function (p) { op[p.place] = p; }); (m.pins || []).forEach(function (p) { np[p.place] = p; });
    Object.keys(np).forEach(function (k) {
      var nmP = '“' + (mapPlaceName(k) || 'a location') + '”';
      if (!op[k]) out.push('Pinned ' + nmP + ' on the map ' + nm);
      else if (op[k].x !== np[k].x || op[k].y !== np[k].y) out.push('Moved the pin of ' + nmP + ' on the map ' + nm);
      else if ((op[k].to || '') !== (np[k].to || '')) out.push('Changed the map the pin of ' + nmP + ' opens');
    });
    Object.keys(op).forEach(function (k) { if (!np[k]) out.push('Took the pin of “' + (mapPlaceName(k) || 'a location') + '” off the map ' + nm); });
    if (J(o.trace || null) !== J(m.trace || null)) out.push('Changed the traced picture of the map ' + nm);
    if (J(o.order || null) !== J(m.order || null)) out.push('Reordered the layers of the map ' + nm);
    if (o.w !== m.w || o.h !== m.h) out.push('Changed the size of the map ' + nm);
  });
  (a.maps || []).forEach(function (m) { if (!bm[m.id]) out.push('Removed the map “' + m.name + '”'); });
  var ap = (a.mapPieces || []).map(function (p) { return p.id; }), bp = (b.mapPieces || []).map(function (p) { return p.id; });
  (b.mapPieces || []).forEach(function (p) { if (ap.indexOf(p.id) < 0) out.push('Kept the piece “' + p.name + '” for maps'); });
  (a.mapPieces || []).forEach(function (p) { if (bp.indexOf(p.id) < 0) out.push('Forgot the piece “' + p.name + '”'); });
  return out;
}
(function () {   // the view: its place on the page, and the core's View menu, address (?view=map), undo and zoom
  var main = h('main', { id: 'mapView', hidden: 'hidden', 'aria-label': 'Maps' }), rv = $('#relView') || $('#boardView');
  if (rv) rv.after(main); else (document.getElementById('app') || document.body).appendChild(main);
  addOnView({
    key: 'map', name: 'Map', addon: 'maps', el: mapEl, build: buildMap, describe: mapDescribe,
    left: function () { MAPV.draft = null; MAPV.drag = null; MAPV.pinArm = ''; MAPV.stamp = null; mapStopPlay(true); cancelAnimationFrame(MAPV.anim); MAP_PACKS = null; },
    zoom: function (f) {
      var p = mapPrefs(), m = mapCur(), host = mapEl();
      if (f) p.z = clamp(mapZ() * f, 0.2, 4);
      else if (m && host) p.z = clamp(Math.min((host.clientWidth - 280) / m.w, (host.clientHeight - 110) / m.h), 0.2, 2);
      persistPrefs(); buildMap();
    }
  });
  pinchZoom(main, { get: mapZ, set: function (z) { mapPrefs().z = clamp(z, 0.2, 4); buildMap(); }, pow: 2.2, k: 0.035, when: function () { return S.xview === 'map'; } });
})();
