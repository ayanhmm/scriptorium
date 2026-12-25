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
  side.appendChild(withHelp(h('strong', { text: 'Journeys' }), 'Every character the chart shows is a dot at their location in the chapter on the slider (only locations pinned on this map). Step or play through the chapters: they travel along a road or river drawn from one pin to the other, or go straight. Who is shown follows the chart: Filters, and showing or hiding someone in Cast.'));
  var pinned = m.pins.length;
  if (!pinned) side.appendChild(h('div', { 'class': 'muted', text: 'Pin some locations first (the Places tab).' }));
}
