/* Maps (index/maps.json): each map is shapes drawn on layers (vector: rectangles, ellipses, paths through points, labels, and symbols stamped from a pack),
   pins tying the story's locations to spots on it (one pin per location on each map, as fractions of the map's size, so a sharper scan keeps them in
   place), and optionally a picture from the story's images/ shown faintly to trace over. Your own pieces (shapes kept to stamp again) are kept beside the
   maps. Every colour, number, name and symbol part is checked here, so nothing from a file reaches a style or the page unchecked; anything not understood
   is left out. The Maps add-on draws and edits them; without it they stay in the story, untouched. */
var MAP_LAYERS = [['water', 'Water'], ['land', 'Land'], ['terrain', 'Terrain'], ['routes', 'Rivers and roads'], ['borders', 'Borders'], ['symbols', 'Symbols'], ['labels', 'Labels'], ['pins', 'Pins']];
var MAP_LINE_STYLES = ['', 'river', 'road', 'path', 'border', 'wall'];
var MAP_MAX = { maps: 50, shapes: 4000, points: 2000, label: 120, name: 80, pins: 300, pieces: 200, pieceShapes: 400, symEls: 300 };
// a symbol's parts: plain shapes only, each attribute checked (no scripts, no links, no url(…), no text)
var MAP_SYM_TAGS = { path: 1, circle: 1, ellipse: 1, rect: 1, line: 1, polyline: 1, polygon: 1 };
var MAP_SYM_NUM = { cx: 1, cy: 1, r: 1, rx: 1, ry: 1, x: 1, y: 1, width: 1, height: 1, x1: 1, y1: 1, x2: 1, y2: 1, 'stroke-width': 1, opacity: 1, 'fill-opacity': 1, 'stroke-opacity': 1 };
function mapSymAttr(k, v) {   // the value kept for one attribute of a symbol's part, or null
  if (typeof v !== 'string' && typeof v !== 'number') return null;
  v = String(v).trim();
  if (MAP_SYM_NUM[k]) return /^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i.test(v) ? v : null;
  if (k === 'd') return v.length <= 20000 && /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,+\-\s]*$/.test(v) ? v : null;
  if (k === 'points') return v.length <= 20000 && /^[0-9eE.,+\-\s]*$/.test(v) ? v : null;
  if (k === 'fill' || k === 'stroke') return /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : /^#[0-9a-fA-F]{3}$/.test(v) ? ('#' + v[1] + v[1] + v[2] + v[2] + v[3] + v[3]).toLowerCase() : (v === 'none' ? 'none' : null);
  if (k === 'stroke-linecap') return /^(butt|round|square)$/.test(v) ? v : null;
  if (k === 'stroke-linejoin') return /^(miter|round|bevel)$/.test(v) ? v : null;
  if (k === 'fill-rule') return /^(nonzero|evenodd)$/.test(v) ? v : null;
  if (k === 'stroke-dasharray') return /^[0-9.,\s]{1,60}$/.test(v) ? v : null;
  if (k === 'transform') return v.length <= 300 && /^(\s*(matrix|translate|scale|rotate|skewX|skewY)\(\s*[-0-9eE.,+\s]*\)\s*)+$/.test(v) ? v : null;
  return null;
}
function mapSymEls(list) {   // a symbol's parts, checked: [{t, a: {…}}]
  return (Array.isArray(list) ? list : []).slice(0, MAP_MAX.symEls).map(function (e) {
    if (!e || typeof e !== 'object' || !MAP_SYM_TAGS[e.t] || !e.a || typeof e.a !== 'object') return null;
    var a = {};
    Object.keys(e.a).forEach(function (k) { var v = mapSymAttr(k, e.a[k]); if (v !== null) a[k] = v; });
    return { t: e.t, a: a };
  }).filter(Boolean);
}
function validMapShape(s, lk, lo, hi, capL, capS, where) {   // one shape, checked; null when it is not one
  if (!s || typeof s !== 'object' || typeof s.id !== 'string' || !ID_RE.test(s.id) || !lk[s.l]) return null;
  var num = function (v, a, b, dflt) { return typeof v === 'number' && isFinite(v) ? Math.round(clamp(v, a, b) * 10) / 10 : dflt; };
  var col = function (c, dflt) { return typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c) ? c.toLowerCase() : dflt; };
  var x = { id: s.id, l: s.l, k: s.k, fill: s.fill === 'none' ? 'none' : col(s.fill, '#888888'), stroke: col(s.stroke, '#333333'), sw: num(s.sw, 0, 40, 0) };
  if (s.k === 'rect') { x.x = num(s.x, lo, hi, 0); x.y = num(s.y, lo, hi, 0); x.w = num(s.w, 0, hi, 0); x.h = num(s.h, 0, hi, 0); x.r = num(s.r, 0, hi, 0); }
  else if (s.k === 'ellipse') { x.cx = num(s.cx, lo, hi, 0); x.cy = num(s.cy, lo, hi, 0); x.rx = num(s.rx, 0, hi, 0); x.ry = num(s.ry, 0, hi, 0); }
  else if (s.k === 'path') {
    var pts = capL(Array.isArray(s.p) ? s.p : [], MAP_MAX.points, function () { return 'points in one line ' + where; }).filter(function (q) {
      return Array.isArray(q) && q.length === 2 && typeof q[0] === 'number' && typeof q[1] === 'number' && isFinite(q[0]) && isFinite(q[1]);
    }).map(function (q) { return [num(q[0], lo, hi, 0), num(q[1], lo, hi, 0)]; });
    if (pts.length < 2) return null;
    x.p = pts; x.c = s.c === true; x.s = s.s === true; x.st = MAP_LINE_STYLES.indexOf(s.st) > 0 ? s.st : '';
  } else if (s.k === 'label') {
    var t = capS(typeof s.t === 'string' ? s.t : '', MAP_MAX.label, function () { return 'a label ' + where; }).trim();
    if (!t) return null;
    x.x = num(s.x, lo, hi, 0); x.y = num(s.y, lo, hi, 0); x.t = t; x.fs = num(s.fs, 6, 200, 24);
  } else if (s.k === 'sym') {   // a symbol from a pack: its parts in its own box (vb), drawn at x, y in w × h
    var els = mapSymEls(s.els), vb = Array.isArray(s.vb) ? s.vb : [];
    if (!els.length || !(vb[0] > 0) || !(vb[1] > 0)) return null;
    x.x = num(s.x, lo, hi, 0); x.y = num(s.y, lo, hi, 0); x.w = num(s.w, 1, hi, 40); x.h = num(s.h, 1, hi, 40);
    x.vb = [num(vb[0], 1, 100000, 100), num(vb[1], 1, 100000, 100)]; x.els = els; x.name = (typeof s.name === 'string' ? s.name : '').trim().slice(0, 80);
  } else return null;
  return x;
}
function validMaps(list, capL, capS, pids) {
  var lk = {}, ids = Object.create(null), out = [];
  MAP_LAYERS.forEach(function (l) { lk[l[0]] = 1; });
  var num = function (v, lo, hi, dflt) { return typeof v === 'number' && isFinite(v) ? Math.round(clamp(v, lo, hi) * 10) / 10 : dflt; };
  capL(Array.isArray(list) ? list : [], MAP_MAX.maps, function () { return 'maps'; }).forEach(function (m) {
    if (!m || typeof m !== 'object' || typeof m.id !== 'string' || !ID_RE.test(m.id) || ids[m.id]) return;
    ids[m.id] = 1;
    var w = num(m.w, 100, 10000, 1600), hh = num(m.h, 100, 10000, 1000), lo = -Math.max(w, hh), hi = 3 * Math.max(w, hh), sids = Object.create(null);
    var o = { id: m.id, name: capS(typeof m.name === 'string' ? m.name.trim() : '', MAP_MAX.name, function () { return 'a map name'; }) || 'Map', w: w, h: hh, shapes: [], pins: [] };
    if (Array.isArray(m.order)) {   // the layers' order, back first: every layer once
      var ord = m.order.filter(function (k, i) { return lk[k] && m.order.indexOf(k) === i; });
      if (ord.length === MAP_LAYERS.length) o.order = ord;
    }
    if (m.trace && typeof m.trace === 'object' && typeof m.trace.f === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(m.trace.f)) {
      o.trace = { f: m.trace.f, on: m.trace.on !== false, op: num(m.trace.op, 0.05, 1, 0.35) };
    }
    var where = 'on the map “' + o.name + '”';
    capL(Array.isArray(m.shapes) ? m.shapes : [], MAP_MAX.shapes, function () { return 'shapes ' + where; }).forEach(function (s) {
      var x = validMapShape(s, lk, lo, hi, capL, capS, where);
      if (!x || sids[x.id]) return;
      sids[x.id] = 1; o.shapes.push(x);
    });
    var pinIds = Object.create(null), pinPlaces = Object.create(null);   // one pin per location on each map
    capL(Array.isArray(m.pins) ? m.pins : [], MAP_MAX.pins, function () { return 'pins ' + where; }).forEach(function (p) {
      if (!p || typeof p !== 'object' || typeof p.id !== 'string' || !ID_RE.test(p.id) || pinIds[p.id] || typeof p.place !== 'string' || !(pids && pids[p.place]) || pinPlaces[p.place]) return;
      if (typeof p.x !== 'number' || typeof p.y !== 'number' || !isFinite(p.x) || !isFinite(p.y)) return;
      pinIds[p.id] = 1; pinPlaces[p.place] = 1;
      var q = { id: p.id, place: p.place, x: Math.round(clamp(p.x, 0, 1) * 10000) / 10000, y: Math.round(clamp(p.y, 0, 1) * 10000) / 10000 };
      if (typeof p.to === 'string' && ID_RE.test(p.to) && p.to !== o.id) q.to = p.to;   // a map this pin opens (checked below, once every map is known)
      o.pins.push(q);
    });
    out.push(o);
  });
  out.forEach(function (o) { o.pins.forEach(function (p) { if (p.to && !ids[p.to]) delete p.to; }); });
  return out;
}
function validMapPieces(list, capL, capS) {   // your own pieces: shapes kept (round their middle) to stamp on any map
  var lk = {}, ids = Object.create(null), out = [];
  MAP_LAYERS.forEach(function (l) { lk[l[0]] = 1; });
  capL(Array.isArray(list) ? list : [], MAP_MAX.pieces, function () { return 'pieces of your own for maps'; }).forEach(function (pc) {
    if (!pc || typeof pc !== 'object' || typeof pc.id !== 'string' || !ID_RE.test(pc.id) || ids[pc.id]) return;
    var sids = Object.create(null), shapes = [];
    capL(Array.isArray(pc.shapes) ? pc.shapes : [], MAP_MAX.pieceShapes, function () { return 'shapes in a piece of your own'; }).forEach(function (s) {
      var x = validMapShape(s, lk, -20000, 20000, capL, capS, 'in a piece of your own');
      if (x && !sids[x.id]) { sids[x.id] = 1; shapes.push(x); }
    });
    if (!shapes.length) return;
    ids[pc.id] = 1;
    out.push({ id: pc.id, name: (typeof pc.name === 'string' ? pc.name.trim() : '').slice(0, MAP_MAX.name) || 'Piece', shapes: shapes });
  });
  return out;
}
