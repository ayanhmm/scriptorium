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
        MAPV.drag = { mode: 'point', s: cur, i: pi, was: cur.p[pi], x: p[0], y: p[1] };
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
  svg.addEventListener('pointercancel', function () {   // the system took the pointer away (a gesture, a touch): nothing changes
    var d = MAPV.drag; MAPV.drag = null; if (!d) return;
    if (d.mode === 'point') d.s.p[d.i] = d.was;
    mapDraw();
  });
  svg.addEventListener('pointerup', function () {
    var d = MAPV.drag; MAPV.drag = null; if (!d) return;
    mapSelBarShown();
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
      mapAdd({ k: 'path', p: mapFewer(pts), c: false, s: true, st: '', fill: 'none', sw: MAPV.sw || 3 });
    }
  });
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
  svg.addEventListener('dblclick', function (e) {   // ends a coast or a river (its two presses put the same point there twice); a label's words change by double-clicking it
    if (MAPV.draft && (MAPV.tool === 'coast' || MAPV.tool === 'route')) {
      var dp = MAPV.draft.pts, a = dp[dp.length - 1], b = dp[dp.length - 2];
      if (!b) { MAPV.draft = null; mapOverlay(); e.preventDefault(); return; }   // double-clicked on the first point: the first press closed the coast already
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 10 / mapZ()) dp.pop();
      mapFinishDraft(MAPV.tool === 'coast'); e.preventDefault(); return;
    }
    var g = e.target.closest && e.target.closest('.mshape'), s = g && mapShape(g.getAttribute('data-id'));
    if (MAPV.tool !== 'select' || !s || s.k !== 'label' || !pickable(s)) return;
    var v = prompt('The label’s words:', s.t); if (v === null || !v.trim()) return;
    s.t = v.trim().slice(0, MAP_MAX.label); mapChanged();
  });
}
function mapTraceFile(file) {   // a picture to trace over: made smaller when it is very large (4000 pixels at most, the owner 2026-12-09), kept in the story's images/
  var m = mapCur(); if (!m || !needAddon('pictures')) return;   // (the pictures add-on makes it smaller and keeps it)
  if (!/^image\//.test(file.type)) { toast('Choose a picture file (png, jpg, gif or webp).'); return; }
  shrinkPicture(file, { side: 4000, chars: 13900000, quality: 0.9 }, function (pic) {
    sendImage(pic.ext, pic.data, function (name) {
      var mm = mapById(m.id); if (!mm) return;   // the map it was chosen for, whichever is open by now
      if (!mm.shapes.length) mm.h = Math.round(clamp(mm.w * pic.h / pic.w, 100, 10000));   // a new map takes the picture's shape
      mm.trace = { f: name, on: true, op: 0.35 };
      touch({ noRender: true, now: true }); buildMap();
      toast('The picture is under the map, faint: draw over it. Hide it in Trace a picture when you are done.');
    });
  });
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
(function () {   // the view: its place on the page, and the core's left menu, undo and zoom (its page, /story/<name>/map, is in addon.json)
  var main = h('main', { id: 'mapView', hidden: 'hidden', 'aria-label': 'Maps' }), rv = $('#relView') || $('#boardView');
  if (rv) rv.after(main); else (document.getElementById('app') || document.body).appendChild(main);
  addOnView({
    key: 'map', name: 'Map', tint: 5, icon: '<path d="M3.5 6.5l5.5-2 6 2 5.5-2v13l-5.5 2-6-2-5.5 2z"/><path d="M9 4.5v13M15 6.5v13"/>', addon: 'maps', el: mapEl, build: buildMap, describe: mapDescribe,
    left: function () { MAPV.draft = null; MAPV.drag = null; MAPV.pinArm = ''; MAPV.stamp = null; mapStopPlay(true); cancelAnimationFrame(MAPV.anim); MAP_PACKS = null; },
    zoom: function (f) {
      var p = mapPrefs(), m = mapCur(), host = mapEl();
      if (f) p.z = clamp(mapZ() * f, 0.2, 4);
      else if (m && host) { delete p.z; MAPV.fit = mapFit(m, host); }
      persistPrefs(); buildMap();
    }
  });
  pinchZoom(main, { get: mapZ, set: function (z) { mapPrefs().z = clamp(z, 0.2, 4); buildMap(); }, pow: 2.2, k: 0.035, when: function () { return S.xview === 'map'; } });
})();
