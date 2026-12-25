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
  side.appendChild(withHelp(h('strong', { text: 'Places' }), APP ? 'Drag a location onto the map to pin it there (or press 📍, then click the map). Drag a pin to move it; click it to open the location, or the map it leads to.' : 'The story’s locations pinned on this map.'));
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
    var un = h('button', { 'class': 'btn small icon', type: 'button', 'aria-label': 'Take the pin of ' + p.name + ' off this map', title: 'Take its pin off this map (' + undoKey() + ' puts it back)', text: '✕' });
    un.addEventListener('click', function () { m.pins = m.pins.filter(function (x) { return x !== pin; }); touch({ noRender: true, now: true }); buildMap(); });
    row.appendChild(to); row.appendChild(un);
  }
  return row;
}
