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
  if (sel.length > MAP_MAX.pieceShapes) { toast('One piece holds at most ' + MAP_MAX.pieceShapes + ' shapes. Pick fewer.'); return; }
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
function mapFewer(pts) {   // a line longer than one shape may hold keeps its whole way with fewer points, never loses its end
  var n = pts.length, most = MAP_MAX.points;
  if (n <= most) return pts;
  return pts.slice(0, most).map(function (q, i) { return pts[Math.round(i * (n - 1) / (most - 1))]; });
}
function mapFinishDraft(closed) {
  var dr = MAPV.draft; MAPV.draft = null;
  if (!dr) return;
  var pts = mapFewer(dr.pts);
  if (pts.length < (closed ? 3 : 2)) { mapOverlay(); if (pts.length) toast(closed ? 'A region needs three points at least.' : 'A river or road needs two points at least.'); return; }
  if (closed) mapAdd({ k: 'path', p: pts, c: true, s: MAPV.smooth, st: '' });
  else mapAdd({ k: 'path', p: pts, c: false, s: MAPV.smooth, st: MAPV.st, fill: 'none', sw: MAPV.sw || MAP_STYLE_LOOK[MAPV.st][2] });
}
function mapPt(svg, e) { var p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; var q = p.matrixTransform(svg.getScreenCTM().inverse()); return [r1(q.x), r1(q.y)]; }
