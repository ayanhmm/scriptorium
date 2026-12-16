var pendingClick = null;
function explodedBox(ck) { var b = FANBOX[ck]; return b ? { x0: b.x0 - 8, x1: b.x1 + 8, y0: b.y0 - 8, y1: b.y1 + 8 } : null; }
function collapseExploded(pt) {   // pt null = collapse everything
  var changed = false;
  Array.from(EXPLODED).forEach(function (ck) {
    var b = explodedBox(ck);
    if (!pt || !b || pt.x < b.x0 || pt.x > b.x1 || pt.y < b.y0 || pt.y > b.y1) {
      EXPLODED.delete(ck);
      changed = true;
    }
  });
  if (changed) render();
}
function markUnder(ev) {
  var n = ev.target.closest ? ev.target.closest('[data-kd]') : null; if (n) return n;
  var all = document.elementsFromPoint ? document.elementsFromPoint(ev.clientX, ev.clientY) : [];
  for (var i = 0; i < all.length; i++) if (all[i].hasAttribute && all[i].hasAttribute('data-kd')) return all[i];
  return null;
}
function toggleExplode(kd) {   // double-click still works as a manual toggle
  var ck = kd.getAttribute('data-cell'), parts = (ck || '').split('|');
  if (EXPLODED.has(ck)) EXPLODED.delete(ck); else if (memAt(+parts[0], +parts[1]).length > 1) EXPLODED.add(ck); else return false;
  tip.hidden = true; render(); return true;
}
function clickAt(pt, cell, id, onLine, onMark) {
  // a weapon placed on a character's mark = held by them
  if (onMark && CE() && S.armed && entOf(S.armed) && entOf(S.armed).kind === 'weapon' && cell && id && entOf(id) && entOf(id).kind !== 'weapon') {
    placeAt(cell, pt);
    return;
  }
  if (onMark) { if (id) { if (APP) arm(id); else toggleFollow(id); } return; }          // clicking a mark only selects: positions change by dragging
  if (CE() && S.armed && cell && !(onLine && id && id !== S.armed)) { placeAt(cell, pt); return; }   // clicking another person's line switches to them
  if (id) { if (APP) arm(id); else toggleFollow(id); return; }
  if (CE() && !S.armed && cell) { setHint('First pick someone in the Cast list on the left, or click a line.'); }
}
svg.addEventListener('pointerdown', function (ev) {
  if (!APP || !CE() || ev.button !== 0) return;
  var eg = ev.target.closest ? ev.target.closest('.arcedge') : null;
  if (eg) {
    var pr = eg.getAttribute('data-edge').split(':'), row0 = +pr[0], sp0 = spanList(row0).filter(function (x) { return x.id === pr[1]; })[0]; if (!sp0) return;
    ev.preventDefault();
    aedge = { row: row0, id: pr[1], which: pr[2], a0: CIDX[sp0.from], b0: CIDX[sp0.to], t: pr[2] === 'from' ? CIDX[sp0.from] : CIDX[sp0.to], sel: null };
    try { svg.setPointerCapture(ev.pointerId); } catch (e2) {} tip.hidden = true; document.body.style.cursor = 'ew-resize'; return;
  }
  var sl = ev.target.closest ? ev.target.closest('.arcslot') : null; if (!sl) return;
  ev.preventDefault(); var t0 = +sl.getAttribute('data-t'); adrag = { row: +sl.getAttribute('data-arcrow'), t0: t0, t1: t0, sel: null };
  try { svg.setPointerCapture(ev.pointerId); } catch (e) {} tip.hidden = true; drawArcSel();
});
svg.addEventListener('pointermove', function (ev) {
  if (aedge) {
    var te = arcT(ev);
    if (te !== aedge.t) {
      aedge.t = te;
      drawEdgePreview();
    } return;
  } if (!adrag) return;
  var t = arcT(ev);
  if (t !== adrag.t1) {
    adrag.t1 = t;
    drawArcSel();
  }
});
