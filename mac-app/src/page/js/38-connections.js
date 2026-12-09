/* ---------- the Relationships page: characters as cards you can drag, and links between them ---------- */
var REL_PRESETS = [['Parent of', 1], ['Child of', 1], ['Sibling', 0], ['Spouse', 0], ['Friend', 0], ['Ally', 0], ['Enemy', 0], ['Rival', 0], ['Mentor of', 1], ['Student of', 1], ['Serves', 1], ['Employs', 1]];
function relEnt(id) { return ENT.get(id) || WEP.get(id) || null; }
function relHas(id) { return ENT.has(id) || WEP.has(id); }
var BELONG_PRESETS = [['Owns', 1], ['Wields', 1], ['Carries', 1], ['Guards', 1], ['Seeks', 1], ['Forged', 1], ['Lost', 1]];
var REL = null;
function relZ() { return clamp(S.relZ || 1, 0.3, 2.5); }
function relApplyZoom() {
  if (!REL) return;
  var z = relZ();
  REL.svg.setAttribute('width', REL.W * z);
  REL.svg.setAttribute('height', REL.H * z);
  var zl = document.querySelector('#relView .rzl');
  if (zl) zl.textContent = Math.round(z * 100) + '%';
}
function relZoomTo(z, cx, cy) {   // zoom keeping the spot under (cx, cy) (viewport coordinates) still
  var host = $('#relView'), bar = host.querySelector('.rbar'), bh = bar ? bar.offsetHeight : 0, z0 = relZ(), r = host.getBoundingClientRect(), px = cx === undefined ? r.width / 2 : cx - r.left, py = cy === undefined ? r.height / 2 : cy - r.top;
  var ux = (host.scrollLeft + px) / z0, uy = (host.scrollTop + py - bh) / z0; S.relZ = clamp(z, 0.3, 2.5); relApplyZoom();
  host.scrollLeft = ux * relZ() - px; host.scrollTop = uy * relZ() + bh - py;
}
function relZoomBy(f) { relZoomTo(relZ() * f); persistPrefs(); }
function relFit() {
  var host = $('#relView'), bar = host.querySelector('.rbar');
  if (!REL) return;
  relZoomTo(clamp(Math.min((host.clientWidth - 24) / REL.W, (host.clientHeight - (bar ? bar.offsetHeight : 0) - 24) / REL.H), 0.3, 1.5));
  host.scrollLeft = 0;
  host.scrollTop = 0;
  persistPrefs();
}
(function () {   // pinch (and ctrl + scroll) zooms the Relationships page around the fingers
  pinchZoom($('#relView'), { get: relZ, set: function (z, ev) { relZoomTo(z, ev.clientX, ev.clientY); }, pow: 2.2, k: 0.035 });
})();
function relSize(e) { return { w: Math.max(60, textW(e.name, 12) + 40), h: 28 }; }
function setRel(on) {
  if (on && S.board) setBoard(false); if (on && S.table) setTable(false);
  S.rel = on;
  updateViewBtn();
  document.body.classList.toggle('rel', on);
  $('#relView').hidden = !on;
  $('#relBtn').setAttribute('aria-pressed', String(on));
  $('#relBtn').textContent = on ? 'Chart' : 'Relationships';
  if (on) buildRel(); else { derive(); renderAll(); }
}
function relSpot() {   // a free place for a new card
  var used = Object.keys(D.relpos).map(function (k) { return D.relpos[k]; }), n = used.length, tries = 0, x, y;
  do {
    x = 120 + (n % 6) * 170 + (tries * 23) % 60;
    y = 110 + Math.floor(n / 6) * 90 + (tries * 17) % 40;
    tries++;
    n++;
  } while (tries < 30 && used.some(function (u) { return Math.abs(u.x - x) < 90 && Math.abs(u.y - y) < 36; }));
  return { x: x, y: y };
}
function relAdd(id, at) { if (!relHas(id)) return; if (!D.relpos[id]) D.relpos[id] = at || relSpot(); }
function relTidy() {   // spring layout: linked characters pull together, everyone pushes apart
  var ids = Object.keys(D.relpos).filter(function (i) { return relHas(i); }); if (!ids.length) return;
  var P = {}, n = ids.length;
  ids.forEach(function (id, i) {
    var a = i / n * Math.PI * 2;
    P[id] = { x: 600 + Math.cos(a) * 260, y: 400 + Math.sin(a) * 200, dx: 0, dy: 0 };
  });
  for (var it = 0; it < 260; it++) {
    ids.forEach(function (a) { P[a].dx = P[a].dy = 0; });
    for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) {
      var A = P[ids[i]], B = P[ids[j]], dx = A.x - B.x, dy = A.y - B.y, d2 = dx * dx + dy * dy + 0.01, f = 26000 / d2, d = Math.sqrt(d2);
      A.dx += dx / d * f;
      A.dy += dy / d * f;
      B.dx -= dx / d * f;
      B.dy -= dy / d * f;
    }
    D.relations.forEach(function (r) {
      var A = P[r.a], B = P[r.b];
      if (!A || !B) return;
      var dx = B.x - A.x, dy = B.y - A.y, d = Math.sqrt(dx * dx + dy * dy) + 0.01, f = (d - 150) * 0.04;
      A.dx += dx / d * f;
      A.dy += dy / d * f;
      B.dx -= dx / d * f;
      B.dy -= dy / d * f;
    });
    ids.forEach(function (id) { var q = P[id]; q.x += clamp(q.dx, -12, 12) + (600 - q.x) * 0.002; q.y += clamp(q.dy, -12, 12) + (400 - q.y) * 0.002; });
  }
  var mnx = Infinity, mny = Infinity; ids.forEach(function (id) { mnx = Math.min(mnx, P[id].x); mny = Math.min(mny, P[id].y); });
  ids.forEach(function (id) { D.relpos[id] = { x: Math.round(P[id].x - mnx + 100), y: Math.round(P[id].y - mny + 80) }; });
  touch({ noRender: true }); buildRel();
}
function relPicker(anchor, title, onPick, cur, presets) {   // choose what the link says: a preset or your own words
  presets = presets || REL_PRESETS;
  openPop(anchor, title, function (pop) {
    presets.forEach(function (pr) { pop.appendChild(menuItem(tick(cur === pr[0]) + pr[0], function () { closePop(); onPick(pr[0], !!pr[1]); })); });
    pop.appendChild(h('div', { 'class': 'msep' }));
    var nn = h('input', { type: 'text', placeholder: 'or your own words (Enter)', maxlength: 60, 'aria-label': 'What the link says', style: 'width:100%;' + FIELD_CSS + ';margin:4px 0' });
    if (cur && !presets.some(function (pr) { return pr[0] === cur; })) nn.value = cur;
    nn.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') {
        closePop();
        onPick(nn.value.trim().slice(0, 60), true);
      }
    });
    pop.appendChild(nn);
    setTimeout(function () { nn.focus(); }, 0);
  }, false, true);
}
function buildRel() {
  var host = $('#relView'); if (!host) return; var keepL = host.scrollLeft, keepT = host.scrollTop; host.replaceChildren();
  var isWp = function (i) {
    var q0 = relEnt(i);
    return !!q0 && q0.kind === 'weapon';
  }, ids = Object.keys(D.relpos).filter(function (i) { return relHas(i) && !(S.relBel === 'hide' && isWp(i)); }), bar = h('div', { 'class': 'rbar' });
  bar.appendChild(h('span', { 'class': 'hintline', style: 'margin:0', text: ids.length ? 'Drag a card to move it. Drag from the small circle on its right edge onto another card to link them (a character to a belonging says who has it); click a link’s words to change or remove it. Pinch to zoom.' : 'Add the characters you want to relate, then drag from one to another to link them.' }));
  var addS = h('select', { 'aria-label': 'Add a character', title: 'Put a character on this page' });
  addS.appendChild(h('option', { value: '', text: '＋ Add a character…' }));
  CGROUPS.forEach(function (g) {
    var og = h('optgroup', { label: g.label });
    Array.from(ENT.values()).filter(function (e) { return e.group === g.id && !D.relpos[e.id]; }).forEach(function (e) { og.appendChild(h('option', { value: e.id, text: e.name })); });
    if (og.childNodes.length) addS.appendChild(og);
  });
  addS.addEventListener('change', function () { if (addS.value) { relAdd(addS.value); touch({ noRender: true }); buildRel(); } });
  var grpS = h('select', { 'aria-label': 'Add a whole group', title: 'Put every character of a group on this page' });
  grpS.appendChild(h('option', { value: '', text: '＋ Add a group…' }));
  CGROUPS.forEach(function (g) {
    var n = Array.from(ENT.values()).filter(function (e) { return e.group === g.id && !D.relpos[e.id]; }).length;
    if (n) grpS.appendChild(h('option', { value: g.id, text: g.label + ' (' + n + ')' }));
  });
  grpS.addEventListener('change', function () {
    if (!grpS.value) return;
    var gid = grpS.value;
    Array.from(ENT.values()).filter(function (e) { return e.group === gid && !D.relpos[e.id]; }).forEach(function (e) { relAdd(e.id); });
    relTidy();
  });
  var bS = h('select', { 'aria-label': 'Add a belonging', title: 'Put a belonging on this page, to link it to the characters who have it' });
  bS.appendChild(h('option', { value: '', text: '＋ Add a belonging…' }));
  WGROUPS.concat([{ id: '', label: 'Belongings (no group)' }]).forEach(function (g) {
    var og = h('optgroup', { label: g.label });
    Array.from(WEP.values()).filter(function (w) { return (w.group || '') === g.id && !D.relpos[w.id]; }).forEach(function (w) { og.appendChild(h('option', { value: w.id, text: w.name })); });
    if (og.childNodes.length) bS.appendChild(og);
  });
  bS.addEventListener('change', function () { if (bS.value) { relAdd(bS.value); touch({ noRender: true }); buildRel(); } });
  var tb = h('button', { 'class': 'btn small', type: 'button', title: 'Arrange everything on the page: linked cards near each other', text: 'Tidy up' });
  tb.addEventListener('click', relTidy);
  var belS = h('select', { 'aria-label': 'Belongings on this page', title: 'Show the belongings, grey them out so the characters stand out, or hide them' });
  [['show', 'Belongings: shown'], ['grey', 'Belongings: greyed out'], ['hide', 'Belongings: hidden']].forEach(function (o2) { belS.appendChild(h('option', { value: o2[0], text: o2[1] })); });
  belS.value = S.relBel || 'show';
  belS.addEventListener('change', function () { S.relBel = belS.value; persistPrefs(); buildRel(); });
  var ub = h('button', { 'class': 'btn small', type: 'button', title: 'Undo the last change (⌘Z)', text: '↶ Undo' }), rb2 = h('button', { 'class': 'btn small', type: 'button', title: 'Redo (⇧⌘Z)', text: '↷ Redo' });
  ub.disabled = hist.length < 2;
  rb2.disabled = !future.length;
  ub.addEventListener('click', undo); rb2.addEventListener('click', redo);
  bar.appendChild(addS); bar.appendChild(bS); bar.appendChild(grpS); bar.appendChild(belS); bar.appendChild(tb); bar.appendChild(ub); bar.appendChild(rb2);
  bar.appendChild(h('span', { 'class': 'bzoom' }, [zoomBtn('−', 'Zoom out (⌘−, or pinch)', function () { relZoomBy(1 / 1.15); }), h('span', { 'class': 'bzl rzl', text: Math.round(relZ() * 100) + '%' }), zoomBtn('+', 'Zoom in (⌘+, or pinch)', function () { relZoomBy(1.15); }), zoomBtn('Fit', 'Fit every card in the window (⌘0)', relFit)]));
  host.appendChild(bar);
  var W = 1200, H = 700;
  ids.forEach(function (id) {
    var sz = relSize(relEnt(id));
    W = Math.max(W, D.relpos[id].x + sz.w + 200);
    H = Math.max(H, D.relpos[id].y + 200);
  });
  var z0 = relZ(), svg2 = sv('svg', { width: W * z0, height: H * z0, viewBox: '0 0 ' + W + ' ' + H, 'aria-label': 'Relationships between characters and belongings' }), gE = sv('g', {}, svg2), gN = sv('g', {}, svg2), gT = sv('g', {}, svg2);
  host.appendChild(svg2);
  REL = { svg: svg2, W: W, H: H, ids: ids };
  var sz = {}; ids.forEach(function (id) { sz[id] = relSize(relEnt(id)); });
  var edge = function (c, s, to) {
    var dx = to.x - c.x, dy = to.y - c.y, k = Math.max(Math.abs(dx) / (s.w / 2 + 3), Math.abs(dy) / (s.h / 2 + 3), 0.001);
    return { x: c.x + dx / k, y: c.y + dy / k };
  };
  var gP = sv('g', {}, svg2), drawEdges = function () {
  gE.replaceChildren(); gT.replaceChildren(); var pairN = {}, pairI = {};
  D.relations.forEach(function (r) { var k = [r.a, r.b].sort().join('|'); pairN[k] = (pairN[k] || 0) + 1; });
  D.relations.forEach(function (r) {
    if (!D.relpos[r.a] || !D.relpos[r.b] || !relHas(r.a) || !relHas(r.b)) return;
    var wpE = isWp(r.a) || isWp(r.b); if (wpE && S.relBel === 'hide') return; var op = wpE && S.relBel === 'grey' ? 0.22 : 1;
    var k = [r.a, r.b].sort().join('|'), idx = pairI[k] = (pairI[k] || 0) + 1, off = (idx - (pairN[k] + 1) / 2) * 16, A = D.relpos[r.a], B = D.relpos[r.b];
    var vx = B.x - A.x, vy = B.y - A.y, vl = Math.sqrt(vx * vx + vy * vy) || 1, nx = -vy / vl * off, ny = vx / vl * off, a2 = { x: A.x + nx, y: A.y + ny }, b2 = { x: B.x + nx, y: B.y + ny };
    var p1 = edge(a2, sz[r.a], b2), p2 = edge(b2, sz[r.b], a2), col = colOf(relEnt(r.a));
    sv('line', { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, 'class': 'redge', opacity: op }, gE);
    if (r.dir !== false) {
      var an = Math.atan2(p2.y - p1.y, p2.x - p1.x), ax = function (da, len) { return (p2.x - Math.cos(an + da) * len).toFixed(1) + ',' + (p2.y - Math.sin(an + da) * len).toFixed(1); };
      sv('polygon', { opacity: op, points: p2.x.toFixed(1) + ',' + p2.y.toFixed(1) + ' ' + ax(0.4, 11) + ' ' + ax(-0.4, 11), style: 'fill:var(--text-muted)' }, gE);
    }
    var lx = (p1.x + p2.x) / 2, ly = (p1.y + p2.y) / 2, tx = sv('text', { x: lx, y: ly + 4, 'text-anchor': 'middle', 'class': 'rlabel', 'data-rid': r.id, opacity: op }, gT);
    tx.textContent = r.label || '(unnamed)';
    sv('title', {}, tx).textContent = relEnt(r.a).name + (r.dir === false ? ' — ' : ' → ') + (r.label || '') + (r.dir === false ? ' — ' : ' → ') + relEnt(r.b).name + ' (click to change)';
    tx.addEventListener('click', function () { relEdit(tx, r); }); keyable(tx, function () { relEdit(tx, r); });
  });
  }; drawEdges();
  ids.forEach(function (id) {
    var e = relEnt(id), P = D.relpos[id], z = sz[id], g = sv('g', { 'class': 'rnode', 'data-id': id, opacity: (isWp(id) && S.relBel === 'grey') ? 0.3 : 1, transform: 'translate(' + (P.x - z.w / 2) + ',' + (P.y - z.h / 2) + ')' }, gN);
    keyable(g, function () { relNodeMenu(g.querySelector('rect'), id); }); g.setAttribute('aria-label', e.name + ': links and actions');
    sv('rect', { 'class': 'rb' + (e.kind === 'weapon' ? ' wp' : ''), width: z.w, height: z.h, rx: e.kind === 'weapon' ? 5 : 14, style: 'stroke:' + colOf(e) }, g);
    var mk = marker(iconOfEnt(e), 15, z.h / 2, 5, g);
    if (e.kind === 'weapon') {
      mk.setAttribute('class', 'mk w');
      mk.setAttribute('style', 'stroke:' + colOf(e));
    } else mk.setAttribute('style', 'fill:' + colOf(e) + ';stroke:none');
    drawMini(g, miniOf(e), 15, z.h / 2, 5, miniColOf(e), e.name);
    var t = sv('text', { x: 27, y: z.h / 2 + 4 }, g); t.textContent = e.name;
    sv('circle', { 'class': 'rport', cx: z.w, cy: z.h / 2, r: 6 }, g);
  });
  var curDrag = null, pt = function (ev) {
    var r = svg2.getBoundingClientRect(), k = relZ();
    return { x: (ev.clientX - r.left) / k, y: (ev.clientY - r.top) / k };
  };
  var nodeAt = function (p, not) {
    return ids.filter(function (id) {
      var q = D.relpos[id], z = sz[id];
      return id !== not && Math.abs(p.x - q.x) <= z.w / 2 + 6 && Math.abs(p.y - q.y) <= z.h / 2 + 6;
    })[0];
  };
  svg2.addEventListener('pointerdown', function (ev) {
    if (ev.button !== 0) return; var g = ev.target.closest && ev.target.closest('.rnode'); if (!g) return; var id = g.getAttribute('data-id'), p = pt(ev);
    if (ev.target.classList && ev.target.classList.contains('rport')) { curDrag = { mode: 'link', id: id, line: sv('line', { x1: D.relpos[id].x, y1: D.relpos[id].y, x2: p.x, y2: p.y, style: 'stroke:var(--s1);stroke-width:2;stroke-dasharray:5 4;pointer-events:none' }, gP) }; }
    else curDrag = { mode: 'move', id: id, dx: p.x - D.relpos[id].x, dy: p.y - D.relpos[id].y, x0: ev.clientX, y0: ev.clientY, moved: false, g: g };
    try { svg2.setPointerCapture(ev.pointerId); } catch (x) {} ev.preventDefault();
  });
  svg2.addEventListener('pointermove', function (ev) {
    if (!curDrag) return; var p = pt(ev);
    if (curDrag.mode === 'link') { curDrag.line.setAttribute('x2', p.x); curDrag.line.setAttribute('y2', p.y); return; }
    if (!curDrag.moved && Math.hypot(ev.clientX - curDrag.x0, ev.clientY - curDrag.y0) < 4) return; curDrag.moved = true;
    D.relpos[curDrag.id] = { x: Math.max(40, Math.round(p.x - curDrag.dx)), y: Math.max(30, Math.round(p.y - curDrag.dy)) };
    curDrag.g.setAttribute('transform', 'translate(' + (D.relpos[curDrag.id].x - sz[curDrag.id].w / 2) + ',' + (D.relpos[curDrag.id].y - sz[curDrag.id].h / 2) + ')');
    drawEdges();
  });
  var endDrag = function (ev, cancel) {
    if (!curDrag) return; var d = curDrag; curDrag = null; try { svg2.releasePointerCapture(ev.pointerId); } catch (x) {}
    if (d.mode === 'link') {
      d.line.remove();
      if (cancel) return;
      var tgt = nodeAt(pt(ev), d.id);
      if (!tgt) return;
      relLink(d.id, tgt, svg2.querySelector('.rnode[data-id="' + CSS.escape(tgt) + '"] rect') || svg2);
      return; }
    if (d.moved) { touch({ noRender: true }); buildRel(); return; }
    if (!cancel) relNodeMenu(d.g.querySelector('rect'), d.id);
  };
  svg2.addEventListener('pointerup', function (ev) { endDrag(ev, false); }); svg2.addEventListener('pointercancel', function (ev) { endDrag(ev, true); });
  host.scrollLeft = keepL; host.scrollTop = keepT;
}
function relEdit(anchor, r) {
  relPicker(anchor, relEnt(r.a).name + ' → ' + relEnt(r.b).name, function (label, dir) {
    r.label = label;
    if (dir) delete r.dir;
    else r.dir = false;
    touch({ noRender: true });
    buildRel();
  }, r.label, (relEnt(r.a).kind === 'weapon') !== (relEnt(r.b).kind === 'weapon') ? BELONG_PRESETS : null);
  var pop = $('#colPop'); if (!pop) return; pop.appendChild(h('div', { 'class': 'msep' }));
  pop.appendChild(menuItem(r.dir === false ? 'Show an arrow' : 'No arrow (both ways)', function () {
    closePop();
    if (r.dir === false) delete r.dir;
    else r.dir = false;
    touch({ noRender: true });
    buildRel();
  }));
  pop.appendChild(menuItem('Swap the direction', function () { closePop(); var t = r.a; r.a = r.b; r.b = t; touch({ noRender: true }); buildRel(); }));
  pop.appendChild(menuItem('Remove this link', function () {
    closePop();
    D.relations = D.relations.filter(function (x) { return x !== r; });
    touch({ noRender: true });
    buildRel();
  }, { style: 'color:var(--critical)' }));
}
function relLink(a, b, anchorEl) {   // a link between two cards (by dragging from one to the other, or from a card's menu): what it says is chosen, then it is drawn
  var from = a, to = b, fW = relEnt(from).kind === 'weapon', tW = relEnt(to).kind === 'weapon';
  if (fW && !tW) {   // a belonging always hangs off its owner
    from = b;
    to = a;
  }
  relPicker(anchorEl, relEnt(from).name + ' → ' + relEnt(to).name, function (label, dir) {
    D.relations.push({ id: nextId(D.relations, 'r'), a: from, b: to, label: label });
    if (!dir) D.relations[D.relations.length - 1].dir = false;
    touch({ noRender: true });
    buildRel();
  }, '', (fW !== tW) ? BELONG_PRESETS : null);
}
function relNodeMenu(anchor, id) {
  openPop(anchor, relEnt(id).name, function (pop) {
    pop.appendChild(menuItem('Open details', function () { closePop(); openDetail(relEnt(id).kind === 'weapon' ? 'weapon' : 'char', id); }));
    pop.appendChild(menuItem('Link to…', function () {   // a link made without dragging, for the keyboard and switch access (review 2026-12-09 mac/web #19)
      var others = Array.prototype.map.call(document.querySelectorAll('.rnode'), function (g) { return g.getAttribute('data-id'); }).filter(function (o) { return o && o !== id; });
      closePop();
      if (!others.length) { toast('Put another character or belonging on this page first.'); return; }
      openPop(anchor, 'Link ' + relEnt(id).name + ' to', function (pop2) {
        others.forEach(function (o) { pop2.appendChild(menuItem(relEnt(o).name, function () { closePop(); relLink(id, o, anchor); })); });
      }, false, true);
    }));
    pop.appendChild(menuItem('Take off this page', function () {
      var n = D.relations.filter(function (r) { return r.a === id || r.b === id; }).length;
      closePop();
      if (n && !confirm('Take ' + relEnt(id).name + ' off the page? Its ' + n + ' link' + (n > 1 ? 's' : '') + ' go too. (Undo brings them back.)')) return;
      D.relations = D.relations.filter(function (r) { return r.a !== id && r.b !== id; });
      delete D.relpos[id];
      touch({ noRender: true });
      buildRel();
    }, { style: 'color:var(--critical)' }));
  }, false, true);
}
$('#relBtn').addEventListener('click', function () { setRel(!S.rel); });
function setBoard(on) {
  if (on && S.table) setTable(false);
  if (on && S.rel) setRel(false);
  S.board = on;
  updateViewBtn();
  document.body.classList.toggle('board', on);
  $('#boardView').hidden = !on;
  $('#scenesBtn').setAttribute('aria-pressed', String(on));
  $('#scenesBtn').textContent = on ? 'Chart' : 'Scenes';
  if (on) buildBoard(); else { derive(); renderAll(); }
}
$('#scenesBtn').addEventListener('click', function () { setBoard(!S.board); });
$('#storyBtn').addEventListener('click', function () { setStory(!S.story); });
$('#splitChk').addEventListener('change', function () { setSplit(this.checked); });
function rowsChapter() { return focusChapter() || (DT.kind === 'episode' ? DT.id : ''); }   // the chapter the button works on: the one in focus, else the one open in the details panel
function placesOfChapter(mid) {   // the places that go with a chapter: those it lists as appearing, where its people and belongings are at that point, and where anyone is placed in it
  var fen = D.details && D.details['episode:' + mid], fset = new Set(), fpl = {}, ft = CIDX[mid], best = {};
  ((fen && fen.appears) || []).forEach(function (a) { if (a.k === 'place') fpl[a.id] = 1; else fset.add(a.id); });
  D.keys.concat(D.wkeys).forEach(function (k) {
    var who = k.e || k.w, i = CIDX[k.m];
    if (i === undefined || i > ft || !fset.has(who) || k.p === undefined || k.s) return;
    if (!best[who] || i >= best[who].i) best[who] = { i: i, p: k.p };
  });
  Object.keys(best).forEach(function (w) { if (best[w].p) fpl[best[w].p] = 1; });
  D.keys.concat(D.wkeys).forEach(function (k) { if (k.m === mid && k.p) fpl[k.p] = 1; });   // and every place someone is put at in this chapter
  return fpl;
}
function placesFirst() {   // on request only: the chapter's places move to the top of the rows, in the order they had; undoable, and saved with the story like any change
  var mid = rowsChapter(); if (!mid || !APP) { toast('Focus on a chapter, or open one in the details panel, first.'); return; }
  var fpl = placesOfChapter(mid), first = D.places.filter(function (p) { return fpl[p.id]; }), rest = D.places.filter(function (p) { return !fpl[p.id]; });
  if (!first.length) { toast('No locations go with this chapter yet.'); return; }
  if (first.every(function (p, i) { return D.places[i] === p; })) { toast('This chapter’s locations are already at the top.'); return; }
  D.places = first.concat(rest); touch({ now: true });
  toast('Moved ' + first.length + ' location' + (first.length === 1 ? '' : 's') + ' of chapter ' + (CIDX[mid] + 1) + ' to the top. ⌘Z undoes it.');
}
$('#rowsBtn').addEventListener('click', placesFirst);
function updateRowsBtn() { var b = $('#rowsBtn'); if (!b) return; b.hidden = !APP; b.disabled = !rowsChapter(); }
// a read-only copy has no stories screen: the name is just shown
if (APP) $('#homeBtn').addEventListener('click', function () { toApp({ type: 'home' }); });
else {
  $('#homeBtn').classList.add('plain');
  $('#homeBtn .chev').hidden = true;
}
// pinch (and ctrl + scroll) changes the text size on the writing desk
$('#wrExit').addEventListener('click', leaveWriting);
$('#wrJump').addEventListener('click', function () { openWrJump(this); });
$('#wrSideClose').addEventListener('click', function () {
  WSIDE = null;
  WHIST = [];
  WFWD = [];
  buildWrSide();
});
$('#wrSideBack').addEventListener('click', wrBack);
$('#wrSideFwd').addEventListener('click', wrForward);
$('#wrOrder').addEventListener('change', function () { setStory($('#wrOrder').value === 'chrono'); });
(function () {
  pinchZoom($('#detail'), { get: wrZ, set: function (z, ev) { wrZoomTo(z, ev.clientY); }, pow: 1.6, k: 0.012, when: function () { return !!WR; } });
  $('#wrZoomIn').addEventListener('click', function () { wrZoomBy(1.1); }); $('#wrZoomOut').addEventListener('click', function () { wrZoomBy(1 / 1.1); });
  $('#wrZoomLbl').addEventListener('click', function () { S.wrZoom = 1; applyWrZoom(); persistPrefs(); });
  document.addEventListener('mousedown', function (ev) {   // whole script: pressing anywhere outside the scene being edited goes back to reading
    if (!WR || !WR.all || !WRE) return; var t = ev.target; if (!t || !t.closest) return;
    if (t.closest('.ncard.wr.editing, #colPop, dialog, #ask, #toast, #tip, #pFormat, #pScene, #sceneBar, #wrSide, #writeBar')) return;
    setScriptEdit(null);
  }, true);
})();
$('#wrAll').addEventListener('change', function () {
  S.wrAll = $('#wrAll').checked;
  persistPrefs();
  if (WR) {
    blurActive();
    enterWriting(WR.mid, WR.sid, true);
  }
});
$('#viewBtn').addEventListener('click', function () { openViewMenu($('#viewBtn')); });
$('#toolsBtn').addEventListener('click', function () { openToolsMenu($('#toolsBtn')); });
$('#wrPrev').addEventListener('click', function () { writingStep(-1); });
$('#wrNext').addEventListener('click', function () { writingStep(1); });
document.addEventListener('keydown', function (ev) {
  var tg = ev.target;   // (an Esc that Search or a text box already used, closing itself, does not also leave the desk: review 2026-12-09 mac/web #33)
  if (ev.defaultPrevented || (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || (tg.closest && tg.closest('#search'))))) return;
  if (WR && ev.key === 'Escape' && !document.querySelector('#colPop, dialog[open]')) {
    ev.preventDefault();
    leaveWriting();
  }
});
function setTable(on) {
  if (on && S.board) setBoard(false);
  if (on && S.rel) setRel(false);
  S.table = on;
  updateViewBtn();
  if (on) buildTable();
  $('#tableBtn').setAttribute('aria-pressed', String(on));
  $('#tableBtn').textContent = on ? 'Chart' : 'Table';
  $('#work').hidden = on;
  $('#tableView').hidden = !on;
}
function zoomBy(f) { G.colW = clamp(Math.round(G.colW * f), 18, 200); G.slotH = clamp(Math.round(G.slotH * f * 10) / 10, 5, 32); render(); persistPrefs(); }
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
  var P = PINCH; if (!P) return; P.queued = 0;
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
  var aw = plot.clientWidth - LEFT - 30, ah = plot.clientHeight - TOP - G.goneH - G.bottom - 6, slots = 0, pad = 0;
  PLACES.forEach(function (p, i) { slots += Math.max(1, VISITORS[i].length); pad += 2 * G.padY; });
  G.colW = clamp(Math.floor(aw / Math.max(M, 1)), 18, 200);
  G.slotH = clamp(Math.floor(((ah - pad) / Math.max(slots, 1)) * 10) / 10, 5, 32);
  render(); plot.scrollLeft = 0; plot.scrollTop = 0; applySticky(); persistPrefs();
}
$('#editBtn2').addEventListener('click', function () { setEdit(!S.edit); });
$('#tableBtn').addEventListener('click', function () { setTable(!S.table); });
$('#focusBtn2').addEventListener('click', function () { setFocus(!UI.focus); });
$('#zIn').addEventListener('click', function () { zoomBy(1.15); });
$('#zOut').addEventListener('click', function () { zoomBy(1 / 1.15); });
$('#zFit').addEventListener('click', zoomFit);
// a browser also remembers it for the stories screen and for stories with no choice of their own
function setTheme(mode) {
  if (mode === 'light' || mode === 'dark') document.documentElement.setAttribute('data-theme', mode);
  else document.documentElement.removeAttribute('data-theme');
  if (SERVER) {
    try { localStorage.setItem('scriptorium:theme', mode === 'light' || mode === 'dark' ? mode : 'system'); } catch (e) {}
  } persistPrefs();
  renderAll();
}
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { renderAll(); }); } catch (e) {}
if (APP && PREFS.theme) document.documentElement.setAttribute('data-theme', PREFS.theme);
// a story never set: the browser's last choice
else if (SERVER && PREFS.theme === undefined) {
  try {
    var gth = localStorage.getItem('scriptorium:theme');
    if (gth === 'light' || gth === 'dark') document.documentElement.setAttribute('data-theme', gth);
  } catch (e) {}
}
if (!APP) { $('#editBtn2').hidden = true; }
$('#saveBtn').hidden = !APP;
$('#saveBtn').addEventListener('click', saveNow);
updateSaveBtn();
setTimeout(runChecks, 1200);
setTimeout(startPresence, 1500);
autosaveLoad();
if (NATIVE) toApp({ type: 'state', autosave: AUTO.min });
$('#presence').addEventListener('click', function () { openPresence(this); });
window.addEventListener('pagehide', function () { if (PRES.timer) presenceTick(true); });
$('#saveState').addEventListener('click', function () { if (this.classList.contains('canReview')) openReview(); });
$('#saveState').addEventListener('keydown', function (ev) { if ((ev.key === 'Enter' || ev.key === ' ') && this.classList.contains('canReview')) { ev.preventDefault(); openReview(); } });
if (SERVER) {   // the browser version: the File menu button, shortcuts that do not clash with the browser's own, and a warning before leaving unsaved work
  $('#fileBtn').hidden = false; $('#fileBtn').addEventListener('click', function () { openFileMenu($('#fileBtn')); });
  var ALT = { KeyE: 'edit', KeyJ: 'board', KeyT: 'table', KeyW: 'writing', KeyB: 'blackout', KeyH: 'hide', KeyF: 'focus' };   // Alt (Option) + letter
  document.addEventListener('keydown', function (ev) {
    if (!ev.altKey || ev.metaKey || ev.ctrlKey || ev.shiftKey || !ALT[ev.code]) return;
    ev.preventDefault();
    window.__tlMenu(ALT[ev.code]);
  });
  // the browser asks before leaving with unsaved changes; nothing is written on its own
  window.addEventListener('beforeunload', function (ev) {
    if (dirty && !leaveAllowed) {
      ev.preventDefault();
      ev.returnValue = '';
    }
  });
  // ⌘S / Ctrl+S saves (instead of the browser's Save Page)
  document.addEventListener('keydown', function (ev) {
    if ((ev.metaKey || ev.ctrlKey) && !ev.altKey && !ev.shiftKey && String(ev.key).toLowerCase() === 's') {
      ev.preventDefault();
      saveNow();
    }
  });
}
function viewZoom(f) {   // zoom in (f > 1), out (f < 1) or back to fit (f = 0), on whatever view is showing
  if (WR) { if (f) wrZoomBy(f > 1 ? 1.1 : 1 / 1.1); else { S.wrZoom = 1; applyWrZoom(); persistPrefs(); } }
  else if (S.rel) { if (f) relZoomBy(f); else relFit(); }
  else if (S.board) { if (f) boardZoomBy(f); else boardFit(); }
  else { if (f) zoomBy(f); else zoomFit(); }
}
function undoOrRedo(cmd) {   // in a text box: that box's own undo; elsewhere: the story's
  var ae = document.activeElement;
  if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable)) { document.execCommand(cmd); if (RTE_ACTIVE) RTE_ACTIVE.commit(); }
  else if (APP) { if (cmd === 'undo') undo(); else redo(); }
}
var MENU_CMDS = {   // what each menu command does (the Mac app's menu bar, the browser's keys and the page's own menus send these)
  blackout: function () { if (RTE_ACTIVE) RTE_ACTIVE.exec('bold'); else toggleBlackSelected(); },
  hide: function () { toggleHideSelected(); },
  edit: function () {
    if (S.board || S.rel || S.table || WR) toast('Edit works on the timeline chart: switch to it with View ▸ Timeline Chart.');
    else setEdit(!S.edit);
  },
  search: function () { openSearch(); }, rename: function () { renameStory(); },
  board: function () { if (WR) goView('scenes'); else setBoard(!S.board); },   // from the writing desk: leave it first, as the View menu does
  table: function () { if (WR) goView('table'); else setTable(!S.table); },
  writing: function () { if (WR) leaveWriting(); else enterWriting(); },
  bible: function () { openBible(); }, save: function () { saveNow(); }, review: function () { openReview(); }, suggestions: function () { openSuggestions(); },
  export: function () { exportCopy(); }, exportview: function () { exportViewable(); }, import: function () { $('#fileIn').click(); },
  undo: function () { undoOrRedo('undo'); }, redo: function () { undoOrRedo('redo'); },
  focus: function () { setFocus(!UI.focus); },
  zoomin: function () { viewZoom(1.15); }, zoomout: function () { viewZoom(1 / 1.15); }, zoomfit: function () { viewZoom(0); }
};
window.__tlMenu = function (cmd) {
  if (cmd.indexOf('theme:') === 0) return setTheme(cmd.slice(6));
  if (cmd.indexOf('compile:') === 0) return compileManuscript(cmd.slice(8));
  if (cmd.indexOf('autosave') === 0) return setAutosave(cmd === 'autosave' ? (AUTO.on ? 0 : 5) : autoMinutes(cmd.slice(9)));
  if (MENU_CMDS.hasOwnProperty(cmd)) MENU_CMDS[cmd]();
};
if (window.__TL_TEST) window.__tlTest = {   // helpers for the checks only: made only in the checks' mode (the Mac app says so), never in the real page
  rename: function (kind, id, name) {   // as the Characters and Belongings dialogs do; resolves when done (after reading the text, if it had to)
    return new Promise(function (res) { var r = kind === 'weapon' ? renameWeapon(id, name, res) : renameEntity(id, name, res); if (r !== 'reading') res(r); });
  },
  importCopy: function (doc) { return importCopy(validateData(doc)); }, unreadWhy: function () { return unreadWhy(); }, roomForNote: function (k) { return roomForNote(D.details[k]); },
  entityCard: function (k, id) { var b = h('div'); wrEntity(b, { k: k, id: id }); return b.textContent; }, queueAfterSaved: function (fn) { afterSaved.push(fn); }, mergePending: function () { return MERGE_PENDING; }, remove: function (kind, id) { if (kind === 'weapon') removeWeapon(id); else removeEntityNow(id); }, unread: unread, textCuts: function () { return textCuts(D); }, status: function () { return ($('#saveState') || {}).textContent || ''; },
  cell: function (t, ri) {
    var r = svg.getBoundingClientRect();
    return { x: r.left + X(t), y: r.top + (ri === 'gone' ? GONE.y0 + GONE.h / 2 : BAND[ri].y0 + BAND[ri].h / 2) };
  },
  point: function (t, ri, slot) {
    var r = svg.getBoundingClientRect();
    return { x: r.left + X(t), y: r.top + BAND[ri].y0 + G.padY + (slot || 0) * G.slotH + G.slotH / 2 };
  },
  geo: function () { return { LEFT: LEFT, TOP: TOP, colW: G.colW, slotH: G.slotH, bands: BAND.length, M: M, height: TOTAL_H }; },
  flush: function () { clearTimeout(renderTimer); clearTimeout(histTimer); pushHistory(); renderAll(); },
  history: function () {
    return {
      n: hist.length, future: future.length, sizes: hist.map(function (s) {
        var d = snapDoc(s);
        return d.keys.length + '/' + d.wkeys.length + '/' + d.moments.length;
      }), fut: future.map(function (s) {
        var d = snapDoc(s);
        return d.keys.length + '/' + d.wkeys.length + '/' + d.moments.length;
      })
    };
  },
  ask: function (m, l) { askFlash(m, l, function () {}); }, toast: toast, snap: function (name) {
    return new Promise(function (res) {
      window.__snapDone = res;
      toApp({ type: 'snapshot', name: name });
    });
  }, detail: function () { return { kind: DT.kind, id: DT.id, tab: DT.tab }; }, save: function () {
    touch({ noRender: true });
    saveToApp();
  }, savedText: function (p) { return SAVED[p]; }, stampOf: function (p) { return STAMPS[p]; }, whoOf: function (p) { return WHO[p]; }, newId: function (x) { return newId(x); }, histDiff: function () {
    var a = hist[hist.length - 2], b = hist[hist.length - 1];
    if (!a || !b) return null;
    return {
      index: false, files: Object.keys(b.files).filter(function (f) { return a.files[f] !== b.files[f]; }).concat(Object.keys(a.files).filter(function (f) { return !(f in b.files); }))
    };
  }, histN: function () { return hist.length; }, keepTexts: function (n) { KEEP_TEXTS = n; }, trim: trimTexts, histBudget: function (n) { HIST_BUDGET = n; }, histSize: histSize, whole: function () {
    return withWhole(function () { return JSON.stringify(D); });
  }, search: openSearch, fp: function (p) { return FP[p]; }, fingerprint: fingerprint, host: hostCall, checks: runChecks, merged: function (p) { return (MERGED[p] || []).slice(); }, review: openReview, changes: function () { return unsavedChanges(); }, paras: function (key, loc) {
    var p = toPieces({
      version: 4, meta: {}, details: (function () {
        var o = {};
        o[key] = D.details[key];
        return o;
      })()
    }, false)['bodies/' + pieceName(key)];
    return p ? getAt(p, loc) : null;
  }, load: function (keys) { return loadPieces(keys, true); }, loadAll: loadAll, loaded: function (k) { return BODY_LOADED[k] !== false && SNAPS_LOADED[k] !== false; }, edit: function () { touch({ noRender: true }); }, dirty: function () { return !!dirty; }, order: function () {
    return orderedScenes().map(function (f) { return f.mid + ':' + f.sc.id; });
  }, reading: function () {
    return flatScenes().map(function (f) { return f.mid + ':' + f.sc.id; });
  }, cols: function () {
    return COLS.map(function (c) { return c.id + ':' + (c.sid || ''); });
  }, story: function () { return !!S.story; }, viewKey: viewKey, viewHref: viewHref, openTab: function (kind, id, type) {
    openDetail(kind, id);
    var t = tabsFor(kind).filter(function (x) { return x.type === type; })[0];
    if (t) selectTab(t.id);
  }, sendImage: sendImage, addFiles: addImageFiles,
  bible: function () { return renderBible(buildBible({ fmt: 'md', mode: 'bible', parts: BIBLE.parts, from: 0, to: NCH - 1 }), 'md', false); }, searchDocs: function () { return searchDocs(); },
  fsTip: function (el, id) { return showFsTip(el, id); }, fsGo: function (id, el) { return goFsAnchor(id, el); },
  fileMenu: function () { openFileMenu($('#fileBtn')); }, autoSaving: function (v) { AUTO.saving = !!v; },
  idle: function (ms) {
    if (ms !== undefined) IDLE_MS = ms;
    return trimIdle();
  }, autosave: function (ms, on) {
    if (ms !== undefined) AUTOSAVE_MS = ms;
    if (on !== undefined) {
      AUTO.on = on;
      AUTO.since = 0;
    } autosaveTick();
    return { on: AUTO.on, min: AUTO.min, since: AUTO.since, saving: AUTO.saving };
  }, lastUse: function (k, t) {
    if (t !== undefined) LAST_USE[k] = t;
    return LAST_USE[k];
  },
  presence: function (leave) { return presenceTick(leave); }, presId: function () { return PRES.id; },
  snapCompare: function (sc, sn, other) { openSnapDiff(sc, sn, other || ''); },
  data: function () { return D; }, state: function () { return { edit: S.edit, armed: S.armed, collapsed: UI.collapsed, focus: UI.focus }; }
};

