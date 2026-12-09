/* ---------- the timeline chart add-on: drawing the chart and everything the pointer does on it (web-java/user-additional-features/timeline-chart/; the server puts this into the page's script). The core calls it through render(), applySticky() and applyFocus(). ---------- */

function renderChart() {
  refreshBase(); layoutChart(); computeCells();
  var W = LEFT + Math.max(M, 1) * G.colW + 40;
  svg.setAttribute('width', W); svg.setAttribute('height', TOTAL_H); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + TOTAL_H);
  svg.style.cursor = (CE() && S.armed) ? 'crosshair' : 'default';
  svg.replaceChildren();
  gLeft = gTop = gCorner = ghostG = colHl = rowHl = null;
  updateEmpty();
  if (!M || !PLACES.length) return;
  var gBand = sv('g', {}, svg), gGrid = sv('g', {}, svg), gLines = sv('g', {}, svg), gMarks = sv('g', {}, svg), gLab = sv('g', {}, svg), gGhost = sv('g', {}, svg), gHit = sv('g', {}, svg), gFan = sv('g', {}, svg);
  sv('rect', { x: LEFT, y: TOP, width: W - LEFT, height: TOTAL_H - TOP - G.bottom, fill: 'transparent', id: 'hitrect' }, gHit);
  gLeft = sv('g', { 'class': 'stick' }, svg); gTop = sv('g', { 'class': 'stick' }, svg); gCorner = sv('g', { 'class': 'stick' }, svg);

  // bands, one per place
  BAND.forEach(function (b, i) {
    if (i % 2 === 0) sv('rect', { 'class': 'band', x: 0, y: b.y0, width: W, height: b.h }, gBand);
    sv('line', { 'class': 'grid', x1: 0, x2: W, y1: b.y0, y2: b.y0 }, gBand);
  });
  sv('line', { 'class': 'grid', x1: 0, x2: W, y1: GONE.y0, y2: GONE.y0 }, gBand);
  sv('line', { 'class': 'grid', x1: 0, x2: W, y1: GONE.y0 + GONE.h, y2: GONE.y0 + GONE.h }, gBand);
  for (var t = 0; t < M; t++) sv('line', { 'class': 'grid', x1: X(t), x2: X(t), y1: TOP, y2: GONE.y0 + GONE.h, opacity: .55 }, gGrid);
  colHl = sv('rect', { 'class': 'hl', x: 0, y: TOP, width: G.colW, height: TOTAL_H - TOP - G.bottom, visibility: 'hidden' }, gGrid);
  rowHl = sv('rect', { 'class': 'rowhl', x: LEFT, y: 0, width: W - LEFT, height: 10, visibility: 'hidden' }, gGrid);

  // one straight-segment line per run of positions
  var R = markR(), LINES = {};
  ORDER.forEach(function (e) {
    if (!isVisible(e)) return;
    var arr = posOf(e), runs = [], cur = null;
    for (var t2 = 0; t2 < M; t2++) {
      var p = arr[t2], ri = p ? PIDX[p] : undefined;
      if (ri === undefined) { cur = null; continue; }
      var mem = memAt(ri, t2), pt = { x: X(t2), y: yAt(e.id, ri, t2), t: t2, n: mem.length, k: mem.indexOf(e.id) };
      if (!cur) { cur = []; runs.push(cur); }
      cur.push(pt);
    }
    LINES[e.id] = runs;
    var isW = e.kind === 'weapon', col = colOf(e), lineStyle = 'stroke:' + col, cls = 'ln' + (isW ? ' w' : '');
    var pathOf = function (pts) { return pts.map(function (q, i) { return (i ? 'L' : 'M') + q.x.toFixed(1) + ',' + q.y.toFixed(1); }).join(''); };
    runs.forEach(function (run) {
      if (run.length > 1) {
        sv('path', { d: pathOf(run), 'class': 'lh', 'data-ent': e.id }, gHit);
        var buf = [run[0]], solid = function () { if (buf.length > 1) sv('path', { d: pathOf(buf), 'class': cls, 'data-ent': e.id, style: lineStyle }, gLines); };
        for (var si = 0; si < run.length - 1; si++) {
          var qa0 = run[si], qb0 = run[si + 1];
          if (qa0.n >= 2 && qb0.n >= 2) {   // travelling together: the members' colours alternate along the shared line
            solid();
            sv('path', { d: pathOf([qa0, qb0]), 'class': cls, 'data-ent': e.id, style: (lineStyle ? lineStyle + ';' : '') + 'stroke-linecap:butt;stroke-dasharray:6 ' + (6 * (qa0.n - 1)) + ';stroke-dashoffset:' + (-6 * Math.max(qa0.k, 0)) }, gLines);
            buf = [qb0];
          } else buf.push(qb0);
        }
        solid();
      }
      var last = run[run.length - 1];
      if (last.t < M - 1) sv('line', { x1: last.x, x2: last.x, y1: last.y - R - 1, y2: last.y + R + 1, 'class': cls, 'data-ent': e.id, style: 'stroke-dasharray:none;' + lineStyle }, gLines);
    });
  });

  // names: one per line, put where there is room: inside the chart, never on top of another name
  var placed = [], vis0 = plot.scrollLeft + LEFT + 6, vis1 = plot.scrollLeft + plot.clientWidth - 6, prio = {};
  S.follow.forEach(function (i) { prio[i] = 1; }); if (S.armed) prio[S.armed] = 1; if (S.sel) prio[S.sel] = 1;
  ORDER.filter(isVisible).sort(function (a, b) { return (prio[b.id] ? 1 : 0) - (prio[a.id] ? 1 : 0); }).forEach(function (e) {
    var forced = !!prio[e.id]; if (!S.names && !forced) return;
    var cands = [];
    (LINES[e.id] || []).forEach(function (run) {
      if (run.length === 1) cands.push({ x: run[0].x + R + 6, y: run[0].y, t: run[0].t, side: 1 });
      else for (var i = 0; i < run.length - 1; i++) cands.push({ x: (run[i].x + run[i + 1].x) / 2, y: (run[i].y + run[i + 1].y) / 2, t: run[i].t, side: 0 });
    });
    if (!cands.length) return;
    // one label per name the line carries (a character with chart names gets a label for each stretch they are known by)
    var byName = {}, order = [];
    cands.forEach(function (c) {
      var nm = aliasAt(e, c.t);
      if (!byName[nm]) {
        byName[nm] = [];
        order.push(nm);
      } byName[nm].push(c);
    });
    order.forEach(function (nm) {
      var list = byName[nm], start = hashOf(e.id + nm) % list.length, done = false;
      function boxOf(c) { var w = textW(nm, 10.5) + 6, x0 = c.side ? c.x : c.x - w / 2; return { x0: x0, x1: x0 + w, y0: c.y - 8, y1: c.y + 8 }; }
      function fits(bx, onlyVisible) {
        if (bx.x0 < LEFT + 4 || bx.x1 > W - 4) return false;
        if (onlyVisible && (bx.x0 < vis0 || bx.x1 > vis1)) return false;
        return !placed.some(function (o) { return !(bx.x1 + 2 < o.x0 || bx.x0 - 2 > o.x1 || bx.y1 < o.y0 || bx.y0 > o.y1); });
      }
      function put(c, bx) {
        placed.push(bx);
        var tx = sv('text', { x: bx.x0 + 3, y: c.y + 3.6, 'text-anchor': 'start', 'class': 'halo', 'data-ent': e.id }, gLab); tx.textContent = nm;
        tx.setAttribute('style', 'fill:' + (S.blackEnt.has(e.id) ? 'var(--text-muted)' : 'var(--text-primary)') + ';font-size:10.5px'); done = true;
      }
      for (var pass = 0; pass < 2 && !done; pass++)
        for (var k = 0; k < list.length && !done; k++) { var c = list[(start + k) % list.length], bx = boxOf(c); if (fits(bx, pass === 0)) put(c, bx); }
      if (!done && forced) { var c0 = list[start], b0 = boxOf(c0); put(c0, b0); }
    });
  });

  // stretches where two or more people travel together (same cell at both ends): one hover target that names all of them
  var cellsByCol = {};   // the shared cells, by column (each cell looked at once)
  Object.keys(CELLM).forEach(function (ck) { if (CELLM[ck].length < 2) return; var c = +ck.split('|')[1]; (cellsByCol[c] = cellsByCol[c] || []).push(ck); });
  for (var st0 = 0; st0 < M - 1; st0++) {
    (cellsByCol[st0] || []).forEach(function (ck) {
      var pr = ck.split('|');
      var byDest = {};
      CELLM[ck].forEach(function (id) {
        var e2 = entOf(id), p2 = e2 ? posOf(e2)[st0 + 1] : null, r2 = p2 ? PIDX[p2] : undefined;
        if (r2 === undefined) return;
        (byDest[r2] = byDest[r2] || []).push(id);
      });
      Object.keys(byDest).forEach(function (r2) {
        var ids = byDest[r2]; if (ids.length < 2) return;
        var x1 = X(st0), x2 = X(st0 + 1), y1 = yAt(ids[0], +pr[0], st0), y2 = yAt(ids[0], +r2, st0 + 1);
        sv('path', { d: 'M' + x1.toFixed(1) + ',' + y1.toFixed(1) + 'L' + x2.toFixed(1) + ',' + y2.toFixed(1), 'class': 'lh', 'data-ent': ids[0], 'data-ents': JSON.stringify(ids), 'data-seg': JSON.stringify([st0, +pr[0], +r2]) }, gHit);
      });
    });
  }

  // the small marks: one per hand-set position; people with marks in the same cell share ONE round mark split in their colours
  var cellKeys = {}, keyed = {};
  ORDER.forEach(function (e) {
    if (!isVisible(e)) return; var arr = posOf(e);
    (e.kind === 'weapon' ? (MARKS_W.get(e.id) || []) : (MARKS_C.get(e.id) || [])).forEach(function (k) {
      var pp = arr[k.t], rr = pp ? PIDX[pp] : undefined; if (rr === undefined) return;
      (cellKeys[rr + '|' + k.t] = cellKeys[rr + '|' + k.t] || []).push(e); keyed[rr + '|' + k.t + '|' + e.id] = 1;
    });
  });
  function oneMark(e1, x, y1, tk, ck, solid) {
    var c1 = colOf(e1), mk, isW = e1.kind === 'weapon', rr1 = solid ? R : R * 0.78;
    if (isW) { mk = marker(iconOfEnt(e1), x, y1, rr1 * 1.05, gMarks, 'mk w'); mk.setAttribute('style', 'stroke:' + c1); }
    else if (solid) { mk = marker(iconOfEnt(e1), x, y1, rr1, gMarks); mk.setAttribute('style', 'fill:' + c1); }
    else { mk = marker(iconOfEnt(e1), x, y1, rr1, gMarks); mk.setAttribute('style', 'fill:var(--surface-1);stroke:' + c1 + ';stroke-width:1.3'); }
    mk.setAttribute('data-ent', e1.id);
    drawMini(gMarks, miniOf(e1), x, y1, rr1 * (isW ? 1.05 : 1), miniColOf(e1), e1.name);
    if (solid && !isW && iconOfEnt(e1) === 'ring') sv('circle', { cx: x, cy: y1, r: R * 0.42, 'class': 'mk-hole', 'data-ent': e1.id }, gMarks);
    sv('circle', { cx: x, cy: y1, r: Math.max(R * 1.9, 6.5), fill: 'transparent', 'data-ent': e1.id, 'data-kd': tk, 'data-cell': ck, 'class': 'kdrag' }, gHit);
  }
  function pie(list, x, y, tk, ck, solid) {
    var Rp = R * (solid ? 1.3 : 1.05), ids = list.map(function (q) { return q.id; }), n = list.length, g = sv('g', { 'data-ent': ids[0], 'data-ents': JSON.stringify(ids) }, gMarks);
    if (solid) {
      list.forEach(function (q, i) {
        var a0 = -Math.PI / 2 + i * 2 * Math.PI / n, a1 = -Math.PI / 2 + (i + 1) * 2 * Math.PI / n;
        var fill = colOf(q);
        sv('path', { d: 'M' + x.toFixed(1) + ',' + y.toFixed(1) + ' L' + (x + Rp * Math.cos(a0)).toFixed(2) + ',' + (y + Rp * Math.sin(a0)).toFixed(2) + ' A' + Rp.toFixed(2) + ',' + Rp.toFixed(2) + ' 0 ' + (a1 - a0 > Math.PI ? 1 : 0) + ' 1 ' + (x + Rp * Math.cos(a1)).toFixed(2) + ',' + (y + Rp * Math.sin(a1)).toFixed(2) + ' Z', 'class': 'pie', style: 'fill:' + fill }, g);
      });
      sv('circle', { cx: x, cy: y, r: Rp, 'class': 'pie-ring' }, g);
    } else {   // several people carried forward into the same cell: one hollow ring
      sv('circle', { cx: x, cy: y, r: Rp, style: 'fill:var(--surface-1);stroke:var(--text-secondary);stroke-width:1.3' }, g);
    }
    sv('circle', { cx: x, cy: y, r: Math.max(Rp * 1.6, 7), fill: 'transparent', 'data-ent': ids[0], 'data-ents': JSON.stringify(ids), 'data-kd': tk, 'data-cell': ck, 'class': 'kdrag' }, gHit);
  }
  Object.keys(CELLM).forEach(function (ck) {
    var parts = ck.split('|'), rr = +parts[0], tk = +parts[1], x = X(tk), members = CELLM[ck].map(function (id) { return entOf(id); }).filter(Boolean);
    var withKey = members.filter(function (q) { return keyed[ck + '|' + q.id]; }), merged = members.length >= 2;
    if (!merged) { members.forEach(function (q) { oneMark(q, x, yAt(q.id, rr, tk), tk, ck, !!keyed[ck + '|' + q.id]); }); return; }
    var y = yAt(members[0].id, rr, tk);
    if (withKey.length >= 2) pie(withKey, x, y, tk, ck, true);
    else if (withKey.length === 1) oneMark(withKey[0], x, y, tk, ck, true);
    else pie(members, x, y, tk, ck, false);
  });

  // fan: while the pointer rests on a shared mark, everyone in that cell is laid out with their names, ready to be dragged one by one
  FANBOX = {};
  Array.from(EXPLODED).forEach(function (ck) {
    var pr = ck.split('|'), rr = +pr[0], tk = +pr[1], members = memAt(rr, tk).map(function (id) { return entOf(id); }).filter(Boolean);
    if (members.length < 2) { EXPLODED.delete(ck); return; }
    var x = X(tk), n = members.length, sp = 21, total = (n - 1) * sp, cy = yAt(members[0].id, rr, tk), maxw = 0;
    var y0 = clamp(cy - total / 2, TOP + 16, Math.max(TOP + 16, TOTAL_H - G.bottom - total - 16));
    members.forEach(function (q) { maxw = Math.max(maxw, textW(aliasAt(q, tk), 11.5)); });
    var bx = { x0: x - 17, x1: x + 22 + maxw + 12, y0: y0 - 15, y1: y0 + total + 15 }; FANBOX[ck] = bx;
    sv('rect', { x: bx.x0, y: bx.y0, width: bx.x1 - bx.x0, height: bx.y1 - bx.y0, rx: 9, 'class': 'fan-bg' }, gFan);
    members.forEach(function (q, i) {
      var y = y0 + i * sp, solid = !!keyed[ck + '|' + q.id], c1 = colOf(q), isW = q.kind === 'weapon', mk = marker(iconOfEnt(q), x, y, R * 1.7, gFan, isW ? 'mk w' : 'mk');
      mk.setAttribute('style', isW ? 'stroke:' + c1 : (solid ? 'fill:' + c1 : 'fill:var(--surface-1);stroke:' + c1 + ';stroke-width:1.4'));
      mk.setAttribute('data-ent', q.id); drawMini(gFan, miniOf(q), x, y, R * 1.7, miniColOf(q), q.name);
      var tx = sv('text', { x: x + 15, y: y + 4, 'class': 'halo', 'data-ent': q.id }, gFan);
      tx.textContent = aliasAt(q, tk);
      tx.setAttribute('style', 'font-size:11.5px;fill:var(--text-primary)');
      sv('circle', { cx: x, cy: y, r: 10, fill: 'transparent', 'data-ent': q.id, 'data-kd': tk, 'data-cell': ck, 'class': 'kdrag' }, gFan);
    });
  });

  // pointer feedback
  ghostG = sv('g', { 'class': 'ghost', visibility: 'hidden' }, gGhost);

  // sticky parts: the place names on the left and the chapter names along the top stay put while the chart scrolls
  sv('rect', { x: 0, y: 0, width: LEFT, height: TOTAL_H, fill: 'var(--surface-1)' }, gLeft);
  sv('line', { x1: LEFT, x2: LEFT, y1: 0, y2: TOTAL_H, stroke: 'var(--baseline)', 'stroke-width': 1 }, gLeft);
  PLACES.forEach(function (p, i) {
    var b = BAND[i], tx = sv('text', { x: LEFT - 10, y: b.y0 + b.h / 2 + 4, 'text-anchor': 'end', 'class': 'plc' }, gLeft);
    var pshown = fitText(p.name, LEFT - 22 - 20 - (p.group && GBY[p.group] ? 18 : 0), 12) || p.name.slice(0, 1);
    tx.textContent = pshown;
    if (!VISITORS[i].length) tx.setAttribute('style', 'fill:var(--text-muted)');
    var pg = p.group && GBY[p.group] ? GBY[p.group] : null;
    sv('title', {}, tx).textContent = p.name + (pg ? ' · ' + pg.label : '') + (VISITORS[i].length ? ' · ' + VISITORS[i].length + ' visitors' : ' · nobody yet');
    if (pg) {
      var pm = marker(pg.icon, LEFT - 18 - textW(pshown, 12), b.y0 + b.h / 2, 3.4, gLeft); pm.setAttribute('style', 'fill:' + gcolor(pg) + ';stroke:none');
      sv('rect', { x: LEFT - 4, y: b.y0 + 2, width: 3, height: Math.max(4, b.h - 4), rx: 1.5, style: 'fill:' + gcolor(pg) }, gLeft);
    }
    if (APP) {   // drag a place by its name to move its row
      var gr = sv('text', { x: 9, y: b.y0 + b.h / 2 + 4, 'class': 'muted', style: 'font-size:11px;letter-spacing:-1px' }, gLeft); gr.textContent = '⋮⋮';
      var hit = sv('rect', { x: 0, y: b.y0, width: LEFT, height: b.h, fill: 'transparent', 'data-pi': i, 'class': 'pdrag' }, gLeft);
      sv('title', {}, hit).textContent = 'Drag to move “' + p.name + '” up or down';
    }
  });
  var gt = sv('text', { x: LEFT - 10, y: GONE.y0 + GONE.h / 2 + 4, 'text-anchor': 'end', 'class': 'plc muted' }, gLeft);
  gt.textContent = 'gone / not in the story';
  sv('rect', { x: 0, y: 0, width: W, height: TOP, fill: 'var(--surface-1)' }, gTop);
  sv('line', { x1: 0, x2: W, y1: TOP, y2: TOP, stroke: 'var(--baseline)', 'stroke-width': 1 }, gTop);
  MOM.forEach(function (m, t3) {
    var ca = { 'data-m': m.id, 'data-c': t3 }; if (m.sid) ca['data-s'] = m.sid;
    sv('rect', Object.assign({ x: X(t3) - G.colW / 2, y: ARCH, width: G.colW, height: TOP - ARCH, fill: 'transparent', 'class': 'mhit' }, ca), gTop);
    var x = X(t3), y = TOP - 8, tx2, maxW = (TOP - ARCH - 14) / 0.82;
    if (SPLITV && m.chap !== undefined && G.colW * 0.82 >= 34) {   // split scene wise: the chapter's name, and on the next line the scene's
      var rot = 'rotate(-55 ' + (x - 1) + ' ' + y + ')';
      tx2 = sv('text', Object.assign({ x: x - 1, y: y - 8, 'class': 'ttl', transform: rot }, ca), gTop);
      tx2.textContent = fitText(m.chap, maxW, 12) || String(m.ci + 1);
      var tx3 = sv('text', Object.assign({ x: x - 1, y: y + 8, 'class': 'ttl', style: 'fill:var(--text-secondary)', transform: rot }, ca), gTop);
      tx3.textContent = fitText(m.title, maxW, 12) || String(t3 + 1);
      sv('title', {}, tx3).textContent = m.full; sv('title', {}, tx2).textContent = m.full;
    } else {
      tx2 = sv('text', Object.assign({ x: x - 1, y: y, 'class': 'ttl', transform: 'rotate(-55 ' + (x - 1) + ' ' + y + ')' }, ca), gTop);
      tx2.textContent = fitText(m.title || ('Chapter ' + (t3 + 1)), maxW, 12) || String(t3 + 1);
      sv('title', {}, tx2).textContent = (t3 + 1) + ' · ' + (m.title || '');
    }
    var nn = sv('text', { x: x, y: TOP - 0.5 - 0, 'text-anchor': 'middle', 'class': 'muted', style: 'font-size:9.5px;visibility:hidden' }, gTop);
    nn.textContent = String(t3 + 1);
    var pe = PRES && PRES.edits && PRES.edits['episode:' + m.id];   // someone else is changing this chapter now
    if (pe && (!SPLITV || !t3 || MOM[t3 - 1].id !== m.id)) {
      var pc = sv('circle', { cx: x + G.colW / 2 - 7, cy: ARCH + 8, r: 4.5, fill: presColor(pe[0]), stroke: 'var(--surface-1)', 'stroke-width': 1.5, 'class': 'presdot', 'data-m': m.id }, gTop);
      sv('title', {}, pc).textContent = pe.join(' and ') + (pe.length === 1 ? ' is' : ' are') + ' changing this chapter (not saved yet)';
    }
  });
  // a chapter ends here
  if (SPLITV) MOM.forEach(function (m, t3) {
    if (t3 && MOM[t3 - 1].id !== m.id) {
      var bx = LEFT + t3 * G.colW, ln = { x1: bx, x2: bx, stroke: 'var(--baseline)', 'stroke-width': 1, 'stroke-dasharray': '3 4', 'stroke-opacity': 0.7, 'pointer-events': 'none' };
      sv('line', Object.assign({ y1: ARCH, y2: TOP }, ln), gTop);
      sv('line', Object.assign({ y1: TOP, y2: GONE.y0 + GONE.h }, ln), gGrid);
    }
  });
  drawArcRows(W);
  sv('rect', { x: 0, y: TOP - 4, width: W, height: 8, 'class': 'rsz rszy' }, gTop);
  sv('rect', { x: LEFT - 4, y: 0, width: 8, height: TOTAL_H, 'class': 'rsz rszx' }, gLeft);
  sv('rect', { x: 0, y: 0, width: LEFT, height: TOP, fill: 'var(--surface-1)' }, gCorner);
  sv('line', { x1: LEFT, x2: LEFT, y1: 0, y2: TOP, stroke: 'var(--baseline)', 'stroke-width': 1 }, gCorner);
  sv('line', { x1: 0, x2: LEFT, y1: TOP, y2: TOP, stroke: 'var(--baseline)', 'stroke-width': 1 }, gCorner);
  sv('rect', { x: 0, y: TOP - 4, width: LEFT, height: 8, 'class': 'rsz rszy' }, gCorner);
  sv('rect', { x: LEFT - 4, y: 0, width: 8, height: TOP, 'class': 'rsz rszx' }, gCorner);
  if (ARCH) ['Arc', 'Sub-arc'].forEach(function (lb, r) {
    var tt = sv('text', { x: LEFT - 10, y: r * ARC_H + ARC_H / 2 + 4, 'text-anchor': 'end', 'class': 'muted', style: 'font-size:10.5px' }, gCorner);
    tt.textContent = lb;
    sv('line', { x1: 0, x2: LEFT, y1: (r + 1) * ARC_H, y2: (r + 1) * ARC_H, stroke: 'var(--grid)', 'stroke-width': 1 }, gCorner);
  });
  var ct = sv('text', { x: LEFT - 10, y: TOP - 10, 'text-anchor': 'end', 'class': 'muted', style: 'font-size:10.5px' }, gCorner);
  ct.textContent = 'location  \\  chapter';
  dragG = sv('g', { 'pointer-events': 'none' }, svg);
  applySticky(); applyFocus();
}
function applyStickyChart() {
  if (!gLeft) return;
  var sl = plot.scrollLeft, st = plot.scrollTop;
  gLeft.setAttribute('transform', 'translate(' + sl + ',0)');
  gTop.setAttribute('transform', 'translate(0,' + st + ')');
  gCorner.setAttribute('transform', 'translate(' + sl + ',' + st + ')');
}
var stickyQueued = false;
plot.addEventListener('scroll', function () {
  if (stickyQueued) return;
  stickyQueued = true;
  requestAnimationFrame(function () {
    stickyQueued = false;
    applySticky();
  });
});
function updateEmpty() {
  var e = $('#empty'); e.replaceChildren();
  if (M && PLACES.length) { e.hidden = true; return; }
  e.hidden = false;
  if (PLACES.length && NCH && SCENEV && !M && !S.plotOn.size) {
    e.appendChild(h('h2', { text: 'No scenes yet' }));
    e.appendChild(h('div', { text: (SPLITV ? 'Split scene wise shows only scenes. Add scenes to your chapters (a chapter’s Plot tab), or untick it.' : 'Chronological order shows only scenes. Add scenes to your chapters (a chapter’s Plot tab), or switch back to Reading order.') }));
    return;
  }
  if (PLACES.length && NCH && S.plotOn.size && !M) {
    e.appendChild(h('h2', { text: 'Nothing is on those storylines' }));
    e.appendChild(h('div', { text: 'No scene is on the storylines switched on in Filters. Switch them off, or put scenes on them.' }));
    return;
  }
  if (!PLACES.length) {
    e.appendChild(h('h2', { text: 'No locations yet' }));
    e.appendChild(h('div', { text: 'Locations are the rows of the chart. Choose Locations… in the Elements menu (top bar).' }));
    return;
  }
  e.appendChild(h('h2', { text: 'The chart is empty' }));
  e.appendChild(h('div', { text: S.edit ? 'Add an chapter: it becomes a column. Then pick someone in the Cast list on the left and click where they were.' : 'Turn on Edit to add chapters and say where everyone was.' }));
  if (S.edit) {
    var b = h('button', { 'class': 'btn', type: 'button', text: '＋ Add the first chapter' });
    b.addEventListener('click', function () { addMoment(); });
    e.appendChild(b);
  }
  else if (APP) {
    var b2 = h('button', { 'class': 'btn', type: 'button', text: 'Turn on Edit' });
    b2.addEventListener('click', function () { setEdit(true); });
    e.appendChild(b2);
  }
}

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
  if (setSceneTimeAt(d.mid, d.sid, before ? { mid: before.id, sid: before.sid } : null, after ? { mid: after.id, sid: after.sid } : null)) toast('“' + sceneTitleOf(d.mid, d.sid) + '” now happens ' + (before && after ? 'between “' + sceneTitleOf(before.id, before.sid) + '” and “' + sceneTitleOf(after.id, after.sid) + '”' : (before ? 'last' : 'first')) + '. ⌘Z undoes it.');
}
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
  if (rz.axis === 'x') G.leftW = clamp(Math.round(ev.clientX - pr.left), 90, 520); else G.topH = clamp(Math.round(ev.clientY - pr.top - ARCH), 40, 320);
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
  if (r.classList.contains('rszx')) G.leftW = 0; else G.topH = 0; render(); persistPrefs();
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

function showTip(ev, cell, id, pt) {
  tip.replaceChildren();
  var m = MOM[cell.t], title = m.full || m.title || ('Chapter ' + (cell.t + 1));
  if (id) {
    var e = entOf(id);
    if (e) {
      var an = aliasAt(e, cell.t); tip.appendChild(h('strong', { text: e.name }));
      if (an !== e.name) tip.appendChild(h('div', { 'class': 'l', text: 'shown as “' + an + '” at this point' }));
      tip.appendChild(h('div', { 'class': 'l', text: e.kind === 'weapon' ? 'Belonging' + (e.group ? ' · ' + GBY[e.group].label : '') : GBY[e.group].label + (e.role ? ' · ' + e.role : '') }));
      { var ag = e.kind === 'weapon' ? null : ageAtCol(e.id, cell.t); if (ag) tip.appendChild(h('div', { 'class': 'l', text: 'Age: ' + ag })); }
      var p = posOf(e)[cell.t];
      tip.appendChild(h('div', { text: (p && PIDX[p] !== undefined ? PLACES[PIDX[p]].name : 'Not in the story yet / gone') + ' · ' + title }));
      if (e.kind === 'weapon') { var hk = holderOf(e.id, cell.t); if (hk) tip.appendChild(h('div', { 'class': 'l', text: 'Held by ' + hk })); }
      tip.appendChild(h('div', { 'class': 'muted', text: CE() ? 'Click to pick this one for placing' : (APP ? 'Click to select this one' : 'Click to follow this line') }));
      place(ev); return;
    }
  }
  if (cell.gone) {
    tip.appendChild(h('strong', { text: 'Gone / not in the story' }));
    tip.appendChild(h('div', { 'class': 'l', text: title }));
    if (CE() && S.armed) tip.appendChild(h('div', { text: 'Click to mark ' + entOf(S.armed).name + ' as gone from here on' }));
    place(ev);
    return;
  }
  var occ = occupants(cell.t, cell.ri);
  tip.appendChild(h('strong', { text: PLACES[cell.ri].name }));
  tip.appendChild(h('div', { 'class': 'l', text: title }));
  tip.appendChild(h('div', { text: occ.length ? occ.map(function (o) { return o.name; }).join(', ') : 'Nobody here at this point' }));
  if (CE() && S.armed) {
    var ar = entOf(S.armed), hk2 = ar.kind === 'weapon' ? holderNear(cell.t, pt.y) : null;
    tip.appendChild(h('div', { 'class': 'muted', text: hk2 ? 'Click: ' + ar.name + ' is held by ' + hk2 : 'Click: ' + ar.name + ' is here' }));
  }
  place(ev);
}
function showSegTip(ev, ids, seg) {
  tip.replaceChildren();
  var names = ids.map(function (i) { var e = entOf(i); return e ? e.name : i; }), a = PLACES[seg[1]].name, b = PLACES[seg[2]].name;
  tip.appendChild(h('strong', { text: 'Together' }));
  tip.appendChild(h('div', { text: names.join(', ') }));
  tip.appendChild(h('div', { 'class': 'l', text: (a === b ? 'in ' + a : a + ' → ' + b) + ' · ' + (MOM[seg[0]].full || 'Chapter ' + (seg[0] + 1)) + ' to ' + (MOM[seg[0] + 1].full || 'Chapter ' + (seg[0] + 2)) }));
  place(ev);
}
function ageAtCol(id, t) {   // the life stage a character is shown at in this column (a scene's own, else the chapter's)
  var c = COLS[t];
  if (!c) return '';
  var en = D.details && D.details['episode:' + c.id], a = en && en.appears ? en.appears.filter(function (q) { return q.k === 'char' && q.id === id; })[0] : null;
  if (!a) return '';
  var k = (SCENEV && c.sid && a.sages && a.sages[c.sid]) || a.age || ''; return ageOf(k) ? ageOf(k).label : '';
}
function holderOf(wid, t) {   // who carries the weapon at column t (in scenes: this scene's own setting first)
  var ci = COLS[t] ? COLS[t].ci : t;
  if (SCENEV) { var ov = (MARKS_W.get(wid) || []).filter(function (k) { return k.t === t; })[0]; if (ov) return ov.h !== undefined ? ov.h : null; }
  var hd = HOLD_W.get(wid); return hd ? hd[ci] : null;
}
function showChapterTip(ev, mid, sid) {   // hovering a chapter name: its premise (a scene column: the scene, and when it happens)
  var i = CIDX[mid]; if (i === undefined) { tip.hidden = true; return; }
  if (sid) {
    var fl = flatScenes().filter(function (f) { return f.mid === mid && f.sc.id === sid; })[0];
    if (fl) {
      tip.replaceChildren(); tip.appendChild(h('strong', { text: fl.sc.title || 'Scene ' + (fl.si + 1) }));
      tip.appendChild(h('div', { 'class': 'l', text: 'Scene ' + (fl.si + 1) + ' of chapter ' + (i + 1) + ' · ' + (CH[i].title || 'Chapter ' + (i + 1)) }));
      tip.appendChild(h('div', { 'class': 'l', text: 'Chronological order: ' + fmtT(fl.t) + (hasT(fl.sc) ? '' : ' (not set yet)') }));
      var sn = sceneSnippet(fl.sc);
      if (sn) tip.appendChild(h('div', { style: 'margin-top:4px;white-space:pre-wrap;max-width:340px', text: sn.length > 360 ? sn.slice(0, 360).trim() + '…' : sn }));
      tip.appendChild(h('div', { 'class': 'muted', style: 'margin-top:4px', text: 'Click to open this scene' + (APP ? ' · drag to change when it happens' : '') }));
      place(ev);
      return;
    }
  }
  tip.replaceChildren(); tip.appendChild(h('strong', { text: chapTitle(i, CH[i]) }));
  [ARCI, SUBI].forEach(function (l, r) {
    var g = l.filter(function (x) { return i >= x.a && i <= x.b; })[0];
    if (g) tip.appendChild(h('div', { 'class': 'l', text: spanWord(r) + ': ' + spanLabel(r, g, l.indexOf(g)) }));
  });
  var en = D.details && D.details['episode:' + mid], pt = tabsFor('episode').filter(function (x) { return x.id === 'premise'; })[0], txt = pt && en && en.text ? stripLinks(en.text[pt.id]).trim() : '';
  if (txt) tip.appendChild(h('div', { style: 'margin-top:4px;white-space:pre-wrap;max-width:340px', text: txt.length > 520 ? txt.slice(0, 520).trim() + '…' : txt }));
  else tip.appendChild(h('div', { 'class': 'muted', style: 'margin-top:4px', text: unread('episode:' + mid) ? 'Premise not read yet: open the chapter to read it.' : 'No premise written yet.' }));
  tip.appendChild(h('div', { 'class': 'muted', style: 'margin-top:4px', text: 'Click to open this chapter' }));
  place(ev);
}
function place(ev) {
  tip.hidden = false;
  var w = tip.offsetWidth, hh = tip.offsetHeight, x = ev.clientX + 16, y = ev.clientY + 16;
  if (x + w > innerWidth - 8) x = ev.clientX - w - 16; if (y + hh > innerHeight - 8) y = ev.clientY - hh - 16;
  tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px';
}
function applyFocusChart() {
  var act = new Set(S.follow);
  if (S.hoverEnt) act.add(S.hoverEnt);
  (S.hoverIds || []).forEach(function (i) { act.add(i); });
  if (APP && S.armed) act.add(S.armed);
  var strong = S.follow.size > 0 || !!S.hoverEnt, soft = !!(APP && S.armed && !S.edit);
  svg.classList.toggle('dim', strong || soft); svg.classList.toggle('soft', !strong && soft);
  qa('[data-ent]', svg).forEach(function (n) {
    var many = n.getAttribute('data-ents'), ids = many ? JSON.parse(many) : [n.getAttribute('data-ent')];
    n.classList.toggle('on', ids.some(function (i) { return act.has(i); }));
  });
}

