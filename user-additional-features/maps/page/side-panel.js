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
  var un = h('button', { 'class': 'btn small icon', type: 'button', 'aria-label': 'Undo', title: 'Undo' + keyNote('undo'), text: '↶' }), re = h('button', { 'class': 'btn small icon', type: 'button', 'aria-label': 'Redo', title: 'Redo' + keyNote('redo'), text: '↷' });
  un.addEventListener('click', undo); re.addEventListener('click', redo);
  var selB = h('span', { 'class': 'msel' });
  [['smaller', '−', 'Smaller'], ['bigger', '＋', 'Bigger'], ['dup', '⧉', 'Duplicate'], ['back', '↓', 'Send backward one step in its layer'], ['fwd', '↑', 'Bring forward one step in its layer'], ['front', '⤒', 'Bring to front in its layer'], ['piece', '★', 'Keep as a piece of your own (to stamp again, under Symbols)'], ['del', '🗑', 'Delete (⌫)']].forEach(function (a) {
    var b = h('button', { 'class': 'btn small icon', type: 'button', 'data-act': a[0], 'aria-label': a[2], title: a[2], text: a[1], disabled: 'disabled' });
    b.addEventListener('click', function () { mapAct(a[0]); });
    selB.appendChild(b);
  });
  [stS, smo, colIn('mfill', 'Fill', 'fill', 'Fill colour (of new shapes, and of the picked ones); a label’s words and a symbol’s main colour take it too'), colIn('mstroke', 'Line', 'stroke', 'Line colour'), h('label', { 'class': 'mcol', title: 'Line width (0 = no line)' }, ['Width', sw]), ter, h('span', { 'class': 'mtsep' }), un, re, h('span', { 'class': 'mtsep' }), selB].forEach(function (x) { tb.appendChild(x); });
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
