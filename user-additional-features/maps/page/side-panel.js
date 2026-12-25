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
