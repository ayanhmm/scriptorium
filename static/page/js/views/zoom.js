function zoomBy(f) { G.auto = false; G.colW = clamp(Math.round(G.colW * f), 18, 200); G.slotH = clamp(Math.round(G.slotH * f * 10) / 10, 5, 32); render(); persistPrefs(); }
/* Pinch on the trackpad zooms the chart around the fingers (Safari-style gesture events; ctrl + wheel is the same pinch in other browsers). */
var PINCH = null;
/* Pinch: the chart is really redrawn at the new size on every frame, and the spot under your fingers (a point in time, and a place within a row) is held still. */
function pinchAnchor(cx, cy) {
  var y = plot.scrollTop + cy, a = { u: (plot.scrollLeft + cx - LEFT) / G.colW, cx: cx, cy: cy, band: -2, f: 0, st: plot.scrollTop };
  if (y >= TOP) {
    for (var i = 0; i < BAND.length; i++) if (y < BAND[i].y0 + BAND[i].h) { a.band = i; a.f = (y - BAND[i].y0) / BAND[i].h; break; }
    if (a.band === -2) { a.band = -1; a.f = clamp((y - GONE.y0) / Math.max(GONE.h, 1), 0, 1); }
  }
  return a;
}
function pinchApply() {
  var P = PINCH; if (!P) return; P.queued = 0; G.auto = false;
  var c0 = G.colW, s0 = G.slotH; G.colW = clamp(P.colW * P.f, 18, 200); G.slotH = clamp(P.slotH * P.f, 5, 32);
  if (G.colW === c0 && G.slotH === s0) return;
  render(); var a = P.a;
  plot.scrollLeft = LEFT + a.u * G.colW - a.cx;
  plot.scrollTop = a.band === -2 ? a.st : (a.band === -1 ? GONE.y0 + a.f * GONE.h : BAND[a.band].y0 + a.f * BAND[a.band].h) - a.cy;
  applySticky();
}
function pinchTo(scale, cx, cy) {
  if (!PINCH) {
    var c0 = G.colW, s0 = G.slotH;
    PINCH = { colW: c0, slotH: s0, f: 1, lo: Math.max(18 / c0, 5 / s0), hi: Math.min(200 / c0, 32 / s0), a: pinchAnchor(cx, cy), queued: 0 };
  }
  PINCH.f = clamp(scale, PINCH.lo, PINCH.hi);
  if (!PINCH.queued) { PINCH.queued = 1; requestAnimationFrame(pinchApply); setTimeout(function () { if (PINCH && PINCH.queued) pinchApply(); }, 34); }
}
function pinchEnd() { if (!PINCH) return; if (PINCH.queued) pinchApply(); PINCH = null; persistPrefs(); }
function pinchPoint(ev) {
  var r = plot.getBoundingClientRect();
  return { x: (ev.clientX === undefined ? r.left + r.width / 2 : ev.clientX) - r.left, y: (ev.clientY === undefined ? r.top + r.height / 2 : ev.clientY) - r.top };
}
plot.addEventListener('gesturestart', function (ev) { ev.preventDefault(); pinchEnd(); var pt = pinchPoint(ev); pinchTo(1, pt.x, pt.y); }, { passive: false });
plot.addEventListener('gesturechange', function (ev) {
  ev.preventDefault();
  if (!PINCH) {
    var pt = pinchPoint(ev);
    pinchTo(1, pt.x, pt.y);
  } pinchTo(Math.pow(ev.scale, 2.6), PINCH.a.cx, PINCH.a.cy);
}, { passive: false });
plot.addEventListener('gestureend', function (ev) { ev.preventDefault(); pinchEnd(); }, { passive: false });
var wheelEnd = 0;
plot.addEventListener('wheel', function (ev) {
  if (!ev.ctrlKey) return; ev.preventDefault();
  var pt = pinchPoint(ev); if (!PINCH) pinchTo(1, pt.x, pt.y);
  pinchTo(PINCH.f * Math.exp(-ev.deltaY * 0.035), PINCH.a.cx, PINCH.a.cy);
  clearTimeout(wheelEnd); wheelEnd = setTimeout(pinchEnd, 140);
}, { passive: false });
function zoomFit() {
  var aw = plot.clientWidth - LEFT - 30, ah = plot.clientHeight - TOP - G.goneH - G.bottom - 6, slots = 0, pad = 0; G.auto = false;
  PLACES.forEach(function (p, i) { slots += Math.max(1, VISITORS[i].length); pad += 2 * G.padY; });
  G.colW = clamp(Math.floor(aw / Math.max(M, 1)), 18, 200);
  G.slotH = clamp(Math.floor(((ah - pad) / Math.max(slots, 1)) * 10) / 10, 5, 32);
  render(); plot.scrollLeft = 0; plot.scrollTop = 0; applySticky(); persistPrefs();
}
var sizeTimer = 0;
if (window.ResizeObserver) new ResizeObserver(function () {   // a chart that fills its place goes on filling it when the window or the panels beside it change
  clearTimeout(sizeTimer);
  sizeTimer = setTimeout(function () { if (G.auto && plot.clientWidth && !drag && !PINCH) render(); }, 150);
}).observe(plot);
$('#editBtn2').addEventListener('click', function () { setEdit(!S.edit); });
$('#tableBtn').addEventListener('click', function () { setTable(!S.table); });
$('#focusBtn2').addEventListener('click', function () { setFocus(!UI.focus); });
$('#zIn').addEventListener('click', function () { zoomBy(1.15); });
$('#zOut').addEventListener('click', function () { zoomBy(1 / 1.15); });
$('#zFit').addEventListener('click', zoomFit);
