var rz = null, rzTimer = 0;
svg.addEventListener('pointerdown', function (ev) {   // drag the edge of the place names (left) or of the chapter names (top) to resize them
  if (ev.button !== 0) return; var r = ev.target.closest ? ev.target.closest('.rsz') : null; if (!r) return;
  ev.preventDefault();
  rz = { axis: r.classList.contains('rszx') ? 'x' : 'y' };
  try { svg.setPointerCapture(ev.pointerId); } catch (e) {} tip.hidden = true;
  document.body.style.cursor = rz.axis === 'x' ? 'col-resize' : 'row-resize';
});
svg.addEventListener('pointermove', function (ev) {
  if (!rz) return; var pr = plot.getBoundingClientRect();
  if (rz.axis === 'x') { UI.placesFold = false; G.leftW = clamp(Math.round(ev.clientX - pr.left), 90, 520); } else G.topH = clamp(Math.round(ev.clientY - pr.top - ARCH), 40, 320);
  if (!rzTimer) rzTimer = setTimeout(function () { rzTimer = 0; render(); }, 16);
});
function rzEnd(ev) {
  if (!rz) return;
  rz = null;
  document.body.style.cursor = '';
  try { svg.releasePointerCapture(ev.pointerId); } catch (e) {} clearTimeout(rzTimer);
  rzTimer = 0;
  render();
  swallowClick();
  persistPrefs();
}
svg.addEventListener('pointerup', rzEnd); svg.addEventListener('pointercancel', rzEnd);
svg.addEventListener('dblclick', function (ev) {   // double-click an edge: back to automatic size
  var r = ev.target.closest ? ev.target.closest('.rsz') : null; if (!r) return;
  if (r.classList.contains('rszx')) { G.leftW = 0; UI.placesFold = false; } else G.topH = 0; render(); persistPrefs();
});
svg.addEventListener('click', function (ev) {
  if (suppressClick) return;
  var asp = ev.target.closest ? ev.target.closest('[data-arc]') : null; if (asp) { openSpan(asp.getAttribute('data-arc'), asp); return; }
  if (ev.target.closest && (ev.target.closest('.arcslot') || ev.target.closest('.arcedge') || ev.target.closest('.rsz'))) return;
  var mh = ev.target.closest ? ev.target.closest('[data-m]') : null;
  if (mh) {
    if (mh.getAttribute('data-s')) openChapterScene(mh.getAttribute('data-m'), mh.getAttribute('data-s'));
    else openDetail('episode', mh.getAttribute('data-m'));
    return;
  }
  var pt = svgPoint(ev), cell = cellAt(pt), ee = ev.target.closest ? ev.target.closest('[data-ent]') : null, id = ee ? ee.getAttribute('data-ent') : null, kd = markUnder(ev);
  if (kd) {
    if (pendingClick) { clearTimeout(pendingClick); pendingClick = null; }
    if (ev.altKey && CE()) { removeMarkPositions(kd); return; }   // ⌥-click: the one explicit way to delete a position
    if (ev.detail >= 2) { toggleExplode(kd); return; }      // double-click on a mark: pull a shared mark apart (or put it back)
    if (!id) id = kd.getAttribute('data-ent');
    pendingClick = setTimeout(function () { pendingClick = null; clickAt(pt, cell, id, false, true); }, 260); return;
  }
  clickAt(pt, cell, id, !!(ee && ee.classList && ee.classList.contains('lh')));
});
svg.addEventListener('dragover', function (ev) {
  if (!S.dragEnt || !CE()) return; ev.preventDefault(); try { ev.dataTransfer.dropEffect = 'copy'; } catch (x) {}
  var cell = cellAt(svgPoint(ev)); moveHighlights(cell); moveGhost(cell, entOf(S.dragEnt));
});
svg.addEventListener('dragleave', function (ev) {
  if (S.dragEnt && ev.relatedTarget && svg.contains(ev.relatedTarget)) return;
  moveHighlights(null);
  moveGhost(null);
});
svg.addEventListener('drop', function (ev) {
  if (!S.dragEnt || !CE()) return; ev.preventDefault();
  var e = entOf(S.dragEnt), pt = svgPoint(ev), cell = cellAt(pt); S.dragEnt = null; moveHighlights(null); moveGhost(null);
  if (!e || !cell) return; setKey(e, cell.t, targetFor(e, cell, pt)); touch({ now: true });
});
svg.addEventListener('dblclick', function (ev) {
  if (markUnder(ev)) return;   // handled by the click handler above
  var tx = ev.target.closest ? ev.target.closest('[data-m]') : null; if (!tx || !CE()) return;
  var m = CH.filter(function (x) { return x.id === tx.getAttribute('data-m'); })[0]; if (!m) return;
  var nm = prompt('Name for this chapter:', m.title); if (nm === null) return;
  var rec = D.moments.filter(function (x) { return x.id === m.id; })[0]; rec.title = nm.slice(0, 120); touch({ now: true });
});
