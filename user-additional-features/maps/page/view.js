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
    var del = h('button', { 'class': 'btn small icon', type: 'button', 'aria-label': 'Remove this map', title: 'Remove this map (' + undoKey() + ' brings it back)', text: '🗑' });
    del.addEventListener('click', function () {
      if (!confirm('Remove the map “' + m.name + '”? ' + undoKey() + ' brings it back.')) return;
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
  if (!m) bar.style.display = 'none';   // (with no map there is nothing to pick: ＋ New map is in the middle)
  host.appendChild(bar);
  if (!m) {
    var box = h('div', { 'class': 'bigempty' }, [lineIcon('map', 34), h('h2', { text: 'No maps yet' })]);
    if (APP) {
      var nw = h('button', { 'class': 'btn primary', type: 'button', text: '＋ New map' });
      nw.addEventListener('click', mapNew);
      box.appendChild(h('div', { 'class': 'help-line' }, [nw, helpButton('Draw your world here, or trace a map you drew elsewhere. Then pin the story’s locations on it and watch the characters travel from chapter to chapter.')]));
    }
    host.appendChild(box);
    return;
  }
  if (!MAP_LAYERS.some(function (l) { return l[0] === MAPV.layer; })) MAPV.layer = 'land';
  MAPV.fit = mapFit(m, host);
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
