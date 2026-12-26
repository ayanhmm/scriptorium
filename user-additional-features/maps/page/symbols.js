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
  if (!SERVER) { MAP_PACKS = []; MAP_PACKS_NOTE = 'Symbol packs come with the app.'; done(); return; }
  fetchKept('/api/maps/symbols', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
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
function mapStampButton(it) {   // it: { sym } or { piece }. Pressed, then the map is clicked where it goes (in the side panel and under Shape ▾)
  var b = h('button', { 'class': 'btn small msym', type: 'button', 'aria-label': 'Stamp ' + (it.sym ? it.sym.name : it.piece.name), title: (it.sym ? it.sym.name : it.piece.name) + ': click, then click the map' });
  if (it.sym) b.appendChild(mapSymThumb(it.sym)); else b.appendChild(h('span', { 'class': 'mpiece', text: '★ ' + it.piece.name }));
  if (MAPV.stamp && (MAPV.stamp.sym === it.sym && it.sym || MAPV.stamp.piece === it.piece && it.piece)) b.classList.add('on');
  b.addEventListener('click', function () { closePop(); MAPV.draft = null; MAPV.stamp = it.sym ? { sym: it.sym } : { piece: it.piece }; MAPV.pinArm = ''; if (it.sym) MAPV.layer = 'symbols'; MAPV.sel = ''; MAPV.more = []; buildMap(); var svg = $('#mapView .msvg'); if (svg) svg.focus({ preventScroll: true }); toast('Click the map where it goes (Esc stops).'); });
  return b;
}
var MAP_LINE_LAYER = { river: 'routes', road: 'routes', path: 'routes', border: 'borders', wall: 'borders' };   // the layer each kind of line belongs on
function mapDrawLine(k) { MAPV.st = k; MAPV.layer = MAP_LINE_LAYER[k]; mapTool('route'); toast('Click point after point; double-click or press Enter to end it (Esc stops).'); }
function mapLandmarks(pop) {   // under the shapes of Shape ▾: rivers, roads and the like, then every symbol of the packs with its picture, a heading for each kind
  var box = h('div', { 'class': 'mlm' }), head = function (t) { return h('div', { 'class': 'mlmh', text: t }); };
  var lines = h('div', { 'class': 'mlmlines' }, Object.keys(MAP_LINE_LAYER).map(function (k) {
    var lk = MAP_STYLE_LOOK[k], b = h('button', { type: 'button', 'class': 'mlmline', 'data-line': k, title: lk[0] + ': click, then click the map point after point' }), s = sv('svg', { viewBox: '0 0 34 16', width: 34, height: 16, 'aria-hidden': 'true' });
    var p = sv('path', { d: 'M2 11 C10 2 14 2 18 8 S28 13 32 4', fill: 'none', stroke: lk[1], 'stroke-width': Math.min(4, lk[2]), 'stroke-linecap': 'round' }, s); if (MAP_DASH[k]) p.setAttribute('stroke-dasharray', MAP_DASH[k]);
    b.appendChild(s); b.appendChild(h('span', { text: lk[0] })); b.addEventListener('click', function () { closePop(); mapDrawLine(k); }); return b;
  }));
  box.append(h('div', { 'class': 'msep', role: 'separator' }), head('Rivers and roads'), lines); pop.appendChild(box);
  mapLoadPacks(function () {
    MAP_PACKS.forEach(function (p) { p.cats.forEach(function (c) { box.append(head(c.name), h('div', { 'class': 'msymgrid' }, c.syms.map(function (s) { return mapStampButton({ sym: s }); }))); }); });
    if ((D.mapPieces || []).length) box.append(head('★ Your pieces'), h('div', { 'class': 'msymgrid' }, D.mapPieces.map(function (pc) { return mapStampButton({ piece: pc }); })));
    if (!MAP_PACKS.length && MAP_PACKS_NOTE) box.append(h('div', { 'class': 'muted', text: MAP_PACKS_NOTE }));
    placePop();   // (it grew)
  });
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
    var hq = helpButton('Symbols come from the packs in the add-on’s user-map-symbols/ folder (one .json file per pack, as Pixel Studios’ drawing desk keeps its ready-made shapes). Drop in a pack, then open the map desk again. ★ Your pieces are shapes you kept with Keep as piece.', { label: 'About symbol packs' });
    body.appendChild(h('div', { 'class': 'mrow' }, [cs, hq]));
    var grid = h('div', { 'class': 'msymgrid' });
    (cats[ci] ? cats[ci].items : []).forEach(function (it) {
      grid.appendChild(mapStampButton(it));
      if (it.piece) {
        var x = h('button', { 'class': 'btn small icon', type: 'button', 'aria-label': 'Forget the piece ' + it.piece.name, title: 'Forget this piece (' + undoKey() + ' brings it back)', text: '✕' });
        x.addEventListener('click', function () { D.mapPieces = D.mapPieces.filter(function (q) { return q !== it.piece; }); if (MAPV.stamp && MAPV.stamp.piece === it.piece) MAPV.stamp = null; touch({ noRender: true, now: true }); buildMap(); });
        grid.appendChild(x);
      }
    });
    if (!grid.childNodes.length) grid.appendChild(h('div', { 'class': 'muted', text: cats[ci] && cats[ci].label === '★ Your pieces' ? 'None yet: pick shapes on the map (⇧-click for several) and press Keep as piece.' : 'No symbols here.' }));
    body.appendChild(grid);
    if (MAP_PACKS_NOTE) body.appendChild(h('div', { 'class': 'muted', text: MAP_PACKS_NOTE }));
  };
  det.addEventListener('toggle', function () { mapPrefs().symOpen = det.open; persistPrefs(); if (det.open) mapLoadPacks(fill); });
  if (det.open) mapLoadPacks(fill);
  det.appendChild(body);
  return det;
}
