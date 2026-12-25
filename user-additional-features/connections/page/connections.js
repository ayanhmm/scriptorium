/* ---------- the connections page add-on: characters as cards you can drag, and links between them (user-additional-features/connections/; the server puts this into the page's script) ---------- */
var REL_PRESETS = [['Parent of', 1], ['Child of', 1], ['Sibling', 0], ['Spouse', 0], ['Friend', 0], ['Ally', 0], ['Enemy', 0], ['Rival', 0], ['Mentor of', 1], ['Student of', 1], ['Serves', 1], ['Employs', 1]];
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
function relSize(e) { return { w: Math.max(66, textW(e.name, 13) * 1.06 + 44), h: 32 }; }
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
VIEW_HELP.connections = function () { return 'How your characters are related. Add them with the lists at the top. Drag a card to move it. Drag from the small circle on its right edge onto another card to link them (a character to a belonging says who has it); click a link’s words to change or remove it. Pinch to zoom.'; };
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
  var ub = h('button', { 'class': 'btn small', type: 'button', title: 'Undo the last change' + keyNote('undo'), text: 'Undo' }), rb2 = h('button', { 'class': 'btn small', type: 'button', title: 'Redo' + keyNote('redo'), text: 'Redo' });
  ub.disabled = hist.length < 2;
  rb2.disabled = !future.length;
  ub.addEventListener('click', undo); rb2.addEventListener('click', redo);
  bar.appendChild(addS); bar.appendChild(bS); bar.appendChild(grpS); bar.appendChild(belS); bar.appendChild(tb); bar.appendChild(ub); bar.appendChild(rb2);
  bar.appendChild(h('span', { 'class': 'bzoom' }, [zoomBtn('−', 'Zoom out, or pinch' + keyNote('zoomout'), function () { relZoomBy(1 / 1.15); }), h('span', { 'class': 'bzl rzl', text: Math.round(relZ() * 100) + '%' }), zoomBtn('+', 'Zoom in, or pinch' + keyNote('zoomin'), function () { relZoomBy(1.15); }), zoomBtn('Fit', 'Fit every card in the window' + keyNote('zoomfit'), relFit)]));
  host.appendChild(bar);
  var W = Math.max(600, Math.floor((host.clientWidth - 2) / relZ())), H = Math.max(400, Math.floor((host.clientHeight - bar.offsetHeight - 4) / relZ()));   // the window's own size, or as far as the cards go
  ids.forEach(function (id) {
    var sz = relSize(relEnt(id));
    W = Math.max(W, D.relpos[id].x + sz.w / 2 + 40);
    H = Math.max(H, D.relpos[id].y + 60);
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
    sv('line', { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, 'class': 'redge', opacity: op, style: 'stroke:' + col }, gE);
    if (r.dir !== false) {
      var an = Math.atan2(p2.y - p1.y, p2.x - p1.x), ax = function (da, len) { return (p2.x - Math.cos(an + da) * len).toFixed(1) + ',' + (p2.y - Math.sin(an + da) * len).toFixed(1); };
      sv('polygon', { opacity: op, points: p2.x.toFixed(1) + ',' + p2.y.toFixed(1) + ' ' + ax(0.4, 11) + ' ' + ax(-0.4, 11), style: 'fill:' + col }, gE);
    }
    var lx = (p1.x + p2.x) / 2, ly = (p1.y + p2.y) / 2, lw = textW(r.label || '(unnamed)', 11.5) + 16;
    sv('rect', { x: lx - lw / 2, y: ly - 10, width: lw, height: 20, rx: 10, 'class': 'rpill', style: 'stroke:' + col, opacity: op }, gT);
    var tx = sv('text', { x: lx, y: ly + 4, 'text-anchor': 'middle', 'class': 'rlabel', 'data-rid': r.id, opacity: op }, gT);
    tx.textContent = r.label || '(unnamed)';
    sv('title', {}, tx).textContent = relEnt(r.a).name + (r.dir === false ? ' — ' : ' → ') + (r.label || '') + (r.dir === false ? ' — ' : ' → ') + relEnt(r.b).name + ' (click to change)';
    tx.addEventListener('click', function () { relEdit(tx, r); }); keyable(tx, function () { relEdit(tx, r); });
  });
  }; drawEdges();
  ids.forEach(function (id) {
    var e = relEnt(id), P = D.relpos[id], z = sz[id], g = sv('g', { 'class': 'rnode', 'data-id': id, opacity: (isWp(id) && S.relBel === 'grey') ? 0.3 : 1, transform: 'translate(' + (P.x - z.w / 2) + ',' + (P.y - z.h / 2) + ')' }, gN);
    keyable(g, function () { relNodeMenu(g.querySelector('rect'), id); }); g.setAttribute('aria-label', e.name + ': links and actions');
    sv('rect', { 'class': 'rb' + (e.kind === 'weapon' ? ' wp' : ''), width: z.w, height: z.h, rx: e.kind === 'weapon' ? 7 : 12, style: 'stroke:' + colOf(e) }, g);
    var mk = marker(iconOfEnt(e), 15, z.h / 2, 5, g);
    if (e.kind === 'weapon') {
      mk.setAttribute('class', 'mk w');
      mk.setAttribute('style', 'stroke:' + colOf(e));
    } else mk.setAttribute('style', 'fill:' + colOf(e) + ';stroke:none');
    drawMini(g, miniOf(e), 15, z.h / 2, 5, miniColOf(e), e.name);
    var t = sv('text', { x: 27, y: z.h / 2 + 4 }, g); t.textContent = e.name;
    sv('circle', { 'class': 'rport', cx: z.w, cy: z.h / 2, r: 6 }, g).appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'title')).textContent = 'Drag to another card to link them';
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
    else curDrag = { mode: 'move', id: id, dx: p.x - D.relpos[id].x, dy: p.y - D.relpos[id].y, x0: ev.clientX, y0: ev.clientY, was: D.relpos[id], moved: false, g: g };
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
    if (d.moved && cancel) { D.relpos[d.id] = d.was; buildRel(); return; }   // the system took the pointer away: nothing changes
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
