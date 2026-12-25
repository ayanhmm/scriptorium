function arcDragEnd(ev, cancel) {
  if (aedge) {
    var e = aedge; aedge = null; if (e.sel) e.sel.remove(); try { svg.releasePointerCapture(ev.pointerId); } catch (x) {} document.body.style.cursor = '';
    swallowClick();
    if (!cancel) { var r = edgeRange(e, e.t); if (r[0] !== e.a0 || r[1] !== e.b0) setSpanEnds(e.row, e.id, r[0], r[1]); }
    return;
  }
  if (!adrag) return; var d = adrag; adrag = null; if (d.sel) d.sel.remove(); try { svg.releasePointerCapture(ev.pointerId); } catch (e) {}
  swallowClick();
  if (!cancel) createSpan(d.row, Math.min(d.t0, d.t1), Math.max(d.t0, d.t1));
}
svg.addEventListener('pointerup', function (ev) { arcDragEnd(ev, false); }); svg.addEventListener('pointercancel', function (ev) { arcDragEnd(ev, true); });
var chdrag = null;
function chPreview() {   // while dragging a chapter name along the top: its column is tinted and a line shows where it will land
  var d = chdrag; if (!d) return; (d.els || []).forEach(function (e) { e.remove(); });
  var t0 = d.t0, x = LEFT + d.ins * G.colW, nb = d.span ? d.span[1] - d.span[0] + 1 : 1;
  if (d.span) t0 = d.span[0];
  d.els = [sv('rect', { x: X(t0) - G.colW / 2, y: ARCH, width: G.colW * nb, height: TOTAL_H - ARCH, fill: 'var(--s1)', 'fill-opacity': 0.12, 'pointer-events': 'none' }, gTop), sv('line', { x1: x, x2: x, y1: ARCH, y2: TOTAL_H, stroke: 'var(--s1)', 'stroke-width': 3, 'stroke-linecap': 'round', 'pointer-events': 'none' }, gTop)];
}
svg.addEventListener('pointerdown', function (ev) {   // drag a chapter's name left or right to move its column (a plain click still opens the chapter)
  if (!APP || ev.button !== 0) return; var m = ev.target.closest ? ev.target.closest('[data-m]') : null; if (!m || M < 2 || (COLMAP && !SCENEV)) return;
  var c0 = +m.getAttribute('data-c'); if (!isFinite(c0)) c0 = MIDX[m.getAttribute('data-m')];
  chdrag = { mid: m.getAttribute('data-m'), sid: m.getAttribute('data-s') || '', t0: c0, x0: ev.clientX, moved: false, ins: c0, els: [], pid: ev.pointerId };
  // split reading order: the whole chapter's scenes are what moves
  if (SPLITV) {
    var sp = blockOf(m.getAttribute('data-m'));
    chdrag.span = sp;
    chdrag.ins = sp[0];
  }
});
svg.addEventListener('pointermove', function (ev) {
  var d = chdrag; if (!d) return;
  if (!d.moved) {
    if (Math.abs(ev.clientX - d.x0) < 7) return;
    d.moved = true;
    tip.hidden = true;
    document.body.style.cursor = 'grabbing';
    try { svg.setPointerCapture(d.pid); } catch (e) {}
  }
  var pr = plot.getBoundingClientRect();
  if (ev.clientX < pr.left + LEFT + 30) plot.scrollLeft -= 14;
  else if (ev.clientX > pr.right - 30) plot.scrollLeft += 14;
  d.ins = clamp(Math.round((svgPoint(ev).x - LEFT) / G.colW), 0, M); if (d.span) d.ins = snapToBlock(d.ins); chPreview();
});
function chEnd(ev, cancel) {
  var d = chdrag;
  if (!d) return;
  chdrag = null;
  (d.els || []).forEach(function (e) { e.remove(); });
  document.body.style.cursor = '';
  try { svg.releasePointerCapture(ev.pointerId); } catch (e) {}
  if (!d.moved) return;
  swallowClick();
  if (cancel) return;
  if (SPLITV) dropChapterBlock(d);
  else if (SCENEV) dropSceneColumn(d);
  else moveChapter(d.mid, d.ins);
}
svg.addEventListener('pointerup', function (ev) { chEnd(ev, false); }); svg.addEventListener('pointercancel', function (ev) { chEnd(ev, true); });
// the first and last column a chapter has
function blockOf(mid) {
  var a = -1, b = -1;
  COLS.forEach(function (c, i) {
    if (c.id === mid) {
      if (a < 0) a = i;
      b = i;
    }
  });
  return [a, b];
}
function snapToBlock(i) {   // a column gap (0..M) -> the nearest gap between two chapters, so a chapter's scenes are never pulled apart
  if (i <= 0 || i >= M || COLS[i - 1].id !== COLS[i].id) return i;
  var b = blockOf(COLS[i].id); return i - b[0] <= b[1] + 1 - i ? b[0] : b[1] + 1;
}
function dropChapterBlock(d) {   // split reading order: the chapter's scenes were dragged as one; the chapter lands before the chapter whose columns start at d.ins
  var to = d.ins >= M ? D.moments.length : CIDX[COLS[d.ins].id];
  if (to === undefined) return; moveChapter(d.mid, to);
}
function dropSceneColumn(d) {   // story order: a scene column was dragged to a new place; it happens at the mean of the scenes now on either side of it
  if (!d.sid) { toast('This chapter has no scenes yet, so it has no time of its own. Add a scene to it first.'); return; }
  var rest = COLS.filter(function (c, i) { return i !== d.t0; }), ins = d.ins > d.t0 ? d.ins - 1 : d.ins; if (ins === d.t0) return;
  var before = null, after = null, k;
  for (k = ins - 1; k >= 0; k--) if (rest[k].sid) { before = rest[k]; break; }
  for (k = ins; k < rest.length; k++) if (rest[k].sid) { after = rest[k]; break; }
  if (setSceneTimeAt(d.mid, d.sid, before ? { mid: before.id, sid: before.sid } : null, after ? { mid: after.id, sid: after.sid } : null)) toast('“' + sceneTitleOf(d.mid, d.sid) + '” now happens ' + (before && after ? 'between “' + sceneTitleOf(before.id, before.sid) + '” and “' + sceneTitleOf(after.id, after.sid) + '”' : (before ? 'last' : 'first')) + '. ' + undoKey() + ' undoes it.');
}
