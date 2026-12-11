/* ---------- the chart's cells as the rest of the page asks about them (the pointer on the chart is the timeline chart add-on's) ---------- */
function svgPoint(ev) { var r = svg.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; }
function occupants(t, ri) {
  var out = []; ORDER.forEach(function (e) { if (!isVisible(e)) return; var p = posOf(e)[t]; if (p && PIDX[p] === ri) out.push(e); }); return out;
}
function placeName(ri) { return ri >= 0 ? PLACES[ri].name : 'gone'; }

