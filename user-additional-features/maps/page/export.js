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
  qa('.mapHit', s).forEach(function (x) { x.remove(); });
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
