/* ---------- drawing the chart ---------- */
var dragG = null, drag = null;
var svg = $('#chart'), plot = $('#plot'), tip = $('#tip'), gLeft = null, gTop = null, gCorner = null, ghostG = null, colHl = null, rowHl = null;

function render() {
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
function applySticky() {
  if (!gLeft) return;
  var sl = plot.scrollLeft, st = plot.scrollTop;
  gLeft.setAttribute('transform', 'translate(' + sl + ',0)');
  gTop.setAttribute('transform', 'translate(0,' + st + ')');
  gCorner.setAttribute('transform', 'translate(' + sl + ',' + st + ')');
}
function panelResizer(bar, key, cssVar, dflt, widthAt) {   // a side panel's edge dragged wider or narrower: UI[key] in px (widthAt(x) from the pointer), shown through --cssVar; a double-click puts it back to dflt
  var drag0 = null, put = function (w) { UI[key] = w; document.documentElement.style.setProperty(cssVar, w + 'px'); };
  bar.addEventListener('pointerdown', function (ev) {
    if (ev.button !== 0) return;
    ev.preventDefault();
    drag0 = true;
    bar.classList.add('drag');
    try { bar.setPointerCapture(ev.pointerId); } catch (e) {} document.body.style.cursor = 'col-resize';
  });
  bar.addEventListener('pointermove', function (ev) { if (drag0) put(widthAt(ev.clientX)); });
  var end = function () { if (!drag0) return; drag0 = null; bar.classList.remove('drag'); document.body.style.cursor = ''; persistPrefs(); renderAll(); };
  bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end);
  bar.addEventListener('dblclick', function () { put(dflt); persistPrefs(); renderAll(); });
}
panelResizer($('#sideResize'), 'sideW', '--sideW', 262, function (x) { return clamp(Math.round(x - $('#side').getBoundingClientRect().left), 180, 600); });   // the Cast column
panelResizer($('#detailResize'), 'detailW', '--detailW', 410, function (x) { return clamp(Math.round(innerWidth - x), 280, Math.max(300, Math.min(1000, innerWidth - 300))); });   // the details panel on the right
// its edge only while the panel is open
(function () {
  var bar = $('#detailResize'), det = $('#detail');
  new MutationObserver(function () { bar.hidden = det.hidden; }).observe(det, { attributes: true, attributeFilter: ['hidden'] });
})();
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

