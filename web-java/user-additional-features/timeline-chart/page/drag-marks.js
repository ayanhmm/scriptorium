
function cellAt(pt) {
  if (!M || !PLACES.length) return null;
  if (pt.x < plot.scrollLeft + LEFT || pt.y < plot.scrollTop + TOP) return null;
  var t = Math.floor((pt.x - LEFT) / G.colW); if (t < 0 || t >= M) return null;
  if (pt.y >= GONE.y0 && pt.y < GONE.y0 + GONE.h) return { t: t, ri: -1, gone: true };
  for (var i = 0; i < BAND.length; i++) if (pt.y >= BAND[i].y0 && pt.y < BAND[i].y0 + BAND[i].h) return { t: t, ri: i, gone: false };
  return null;
}
function holderNear(t, y) {
  var best = null, bd = 9;
  ORDER.forEach(function (e) {
    if (e.kind !== 'char' || !isVisible(e)) return;
    var p = POS_C.get(e.id)[t];
    if (!p || PIDX[p] === undefined) return;
    var d = Math.abs(yAt(e.id, PIDX[p], t) - y);
    if (d < bd) {
      bd = d;
      best = e.id;
    }
  });
  return best;
}
function moveGhostChart(cell, ent) {
  if (!ghostG) return;
  ghostG.replaceChildren();
  if (!cell || (!ent && !(CE() && S.armed))) { ghostG.setAttribute('visibility', 'hidden'); return; }
  var e = ent || entOf(S.armed); if (!e) return;
  var x = X(cell.t), y = cell.gone ? GONE.y0 + GONE.h / 2 : (SLOT[cell.ri][e.id] !== undefined ? yOf(cell.ri, e.id) : BAND[cell.ri].y0 + BAND[cell.ri].h / 2);
  var R = markR() * 1.25;
  var m = marker(iconOfEnt(e), x, y, R, ghostG, e.kind === 'weapon' ? 'mk w' : 'mk');
  m.setAttribute('style', e.kind === 'weapon' ? 'stroke:' + colOf(e) : 'fill:' + colOf(e));
  ghostG.setAttribute('visibility', 'visible');
}
function moveHighlightsChart(cell) {
  if (!colHl) return;
  if (!cell) { colHl.setAttribute('visibility', 'hidden'); rowHl.setAttribute('visibility', 'hidden'); return; }
  colHl.setAttribute('x', LEFT + cell.t * G.colW); colHl.setAttribute('visibility', 'visible');
  var b = cell.gone ? GONE : BAND[cell.ri]; rowHl.setAttribute('y', b.y0); rowHl.setAttribute('height', b.h); rowHl.setAttribute('visibility', 'visible');
}

function dragIndex(y) { for (var i = 0; i < BAND.length; i++) if (y < BAND[i].y0 + BAND[i].h / 2) return i; return BAND.length; }
function dragMove(ev) {
  if (!drag.moved && Math.abs(ev.clientY - drag.y0) < 4) return;
  drag.moved = true; tip.hidden = true;
  var r = plot.getBoundingClientRect();
  if (ev.clientY < r.top + 28) plot.scrollTop -= 14; else if (ev.clientY > r.bottom - 28) plot.scrollTop += 14;
  var pt = svgPoint(ev); drag.idx = dragIndex(pt.y);
  var W = +svg.getAttribute('width'), ly = drag.idx < BAND.length ? BAND[drag.idx].y0 : GONE.y0;
  dragG.replaceChildren();
  var sb = BAND[drag.i]; sv('rect', { 'class': 'rowhl', x: 0, y: sb.y0, width: W, height: sb.h, style: 'opacity:.18' }, dragG);
  sv('line', { x1: 0, x2: W, y1: ly, y2: ly, stroke: 'var(--s1)', 'stroke-width': 2.5 }, dragG);
  var sx = plot.scrollLeft + LEFT - 10, gt = sv('text', { x: sx, y: pt.y + 4, 'text-anchor': 'end', 'class': 'plc halo' }, dragG);
  gt.textContent = PLACES[drag.i].name;
}
function dragEnd(ev, cancel) {
  if (!drag) return; var d = drag; drag = null; document.body.style.cursor = '';
  try { svg.releasePointerCapture(ev.pointerId); } catch (e) {}
  if (dragG) dragG.replaceChildren();
  if (cancel) return;
  if (!d.moved) { if (PLACES[d.i]) openDetail('place', PLACES[d.i].id); return; }
  if (FOCUS) { toast('The rows are ordered by the chapter focus. Turn it off (Filters ▸ Chart) to move locations.'); return; }
  var ins = d.idx > d.i ? d.idx - 1 : d.idx; if (ins === d.i) return;
  var pl = D.places.splice(d.i, 1)[0]; D.places.splice(ins, 0, pl); touch({ now: true });
}
svg.addEventListener('pointerdown', function (ev) {
  if (!APP || ev.button !== 0) return;
  var kd = ev.target.closest ? ev.target.closest('[data-kd]') : null;
  if (kd) {
    if (!CE()) return;
    var many = kd.getAttribute('data-ents');
    cdrag = { id: kd.getAttribute('data-ent'), ids: many ? JSON.parse(many) : [kd.getAttribute('data-ent')], t0: +kd.getAttribute('data-kd'), x0: ev.clientX, y0: ev.clientY, moved: false };
    return;
  }
  var n = ev.target.closest ? ev.target.closest('[data-pi]') : null; if (!n) return;
  ev.preventDefault(); drag = { i: +n.getAttribute('data-pi'), idx: +n.getAttribute('data-pi'), moved: false, y0: ev.clientY };
  try { svg.setPointerCapture(ev.pointerId); } catch (e) {} document.body.style.cursor = 'grabbing';
});
function cdragMove(ev) {
  if (!cdrag.moved && Math.hypot(ev.clientX - cdrag.x0, ev.clientY - cdrag.y0) < 4) return;
  cdrag.moved = true; tip.hidden = true; document.body.style.cursor = 'grabbing'; try { svg.setPointerCapture(ev.pointerId); } catch (e) {}
  var cell = cellAt(svgPoint(ev)); moveHighlights(cell); moveGhost(cell, entOf(cdrag.id));
  if (S.hoverEnt !== cdrag.id) { S.hoverEnt = cdrag.id; applyFocus(); }
}
function cdragEnd(ev, cancel) {
  if (!cdrag) return; var d = cdrag; cdrag = null; document.body.style.cursor = '';
  try { svg.releasePointerCapture(ev.pointerId); } catch (e) {}
  moveHighlights(null); moveGhost(null);
  if (!d.moved) return;
  swallowClick();
  if (cancel) return;
  var pt = svgPoint(ev), cell = cellAt(pt); if (cell) d.ids.forEach(function (i) { var e = entOf(i); if (e) moveKey(e, d.t0, cell, pt); });
}
svg.addEventListener('pointerup', function (ev) { if (cdrag) cdragEnd(ev, false); else dragEnd(ev, false); });
svg.addEventListener('pointercancel', function (ev) { if (cdrag) cdragEnd(ev, true); else dragEnd(ev, true); });
svg.addEventListener('pointermove', function (ev) {
  if (drag) { dragMove(ev); return; }
  if (cdrag) { cdragMove(ev); return; }
  if (EXPLODED.size) collapseExploded(svgPoint(ev));
  var pt = svgPoint(ev), cell = cellAt(pt), ee = ev.target.closest ? ev.target.closest('[data-ent]') : null, id = ee ? ee.getAttribute('data-ent') : null;
  S.hover = cell; moveHighlights(cell); moveGhost(cell);
  var hids = ee ? (ee.getAttribute('data-ents') ? JSON.parse(ee.getAttribute('data-ents')) : [id]) : [], hkey = hids.join('\u0001');
  if (id !== S.hoverEnt || hkey !== S.hoverKey) { S.hoverEnt = id; S.hoverIds = hids; S.hoverKey = hkey; applyFocus(); }
  var segAttr = ee ? ee.getAttribute('data-seg') : null;
  if (segAttr) { showSegTip(ev, hids, JSON.parse(segAttr)); return; }
  var chEl = ev.target.closest ? ev.target.closest('[data-m]') : null;
  if (chEl && !cell) {
    showChapterTip(ev, chEl.getAttribute('data-m'), chEl.getAttribute('data-s'));
    return;
  }
  if (!cell) { tip.hidden = true; return; }
  var kdEl = ev.target.closest ? ev.target.closest('[data-kd]') : null, kcell = kdEl ? kdEl.getAttribute('data-cell') : null;
  if (kdEl && kdEl.hasAttribute('data-ents') && !EXPLODED.has(kcell)) {          // resting on a shared mark: fan everyone out (after a moment, so passing over it does nothing)
    if (fanTimerCk !== kcell) {
      clearTimeout(fanTimer);
      fanTimerCk = kcell;
      fanTimer = setTimeout(function () {
        fanTimerCk = '';
        if (!cdrag && !drag) {
          EXPLODED.add(kcell);
          tip.hidden = true;
          render();
        }
      }, 170);
    }
  } else if (fanTimerCk && kcell !== fanTimerCk) { clearTimeout(fanTimer); fanTimerCk = ''; }
  showTip(ev, cell, (ee && ee.hasAttribute('data-ents')) ? null : id, pt);
});
svg.addEventListener('pointerleave', function () {
  if (!cdrag && EXPLODED.size) collapseExploded(null);
  clearTimeout(fanTimer);
  fanTimerCk = '';
  S.hover = null;
  S.hoverEnt = null;
  S.hoverIds = [];
  S.hoverKey = '';
  moveHighlights(null);
  moveGhost(null);
  tip.hidden = true;
  applyFocus(); });
