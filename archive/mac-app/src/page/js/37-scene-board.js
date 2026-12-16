/* ---------- the scenes board: every scene, chapter by chapter ---------- */
var BOARD_OPEN = new Set(), BOARD_F = { s: '', p: '' };   // BOARD_F: show only one status / one storyline on the board   // scenes clicked open on the board (this session)
function planTab() { return tabsFor('episode').filter(function (x) { return x.type === 'plot'; })[0]; }
function sceneSnippet(sc) { return stripLinks(sc.text || '').replace(/\s*\n\s*/g, '  ·  ').trim(); }
function boardCardOpen(card, sc, mid) {   // a card clicked open: the scene's words, and a way to open it in the details panel
  if (BODY_LOADED['episode:' + mid] === false && unread('episode:' + mid)) {
    if (readFailed('episode:' + mid)) { card.appendChild(h('div', { 'class': 'bcs open muted', text: 'This chapter’s text could not be read just now.' })); return; }
    var ld = h('div', { 'class': 'bcs open muted', text: 'Loading…' });
    card.appendChild(ld);
    loadPieces(['episode:' + mid]).then(function () {
      ld.remove();
      var en2 = D.details['episode:' + mid], f2 = null;
      Object.keys((en2 && en2.scenes) || {}).forEach(function (t) {
        en2.scenes[t].forEach(function (x) { if (x.id === sc.id) f2 = x; });
      });
      boardCardOpen(card, f2 || sc, mid);
    });
    return;
  }
  var snip = sceneSnippet(sc), dl = (String(sc.text || '').match(/(^|\n)\u27e6dn?[:\u27e7]/g) || []).length, wd = wordCount(sc.text);
  card.appendChild(h('div', { 'class': 'bcs open', text: snip ? (snip.length > 320 ? snip.slice(0, 320) + '…' : snip) : '(nothing written yet)' }));
  card.appendChild(h('div', { 'class': 'bcf', text: [dl ? dl + ' line' + (dl === 1 ? '' : 's') + ' of dialogue' : '', wd + ' words'].filter(Boolean).join(' · ') }));
  var ob = h('button', { 'class': 'btn small', type: 'button', style: 'margin-top:6px', text: 'Open in the panel ↗' });
  ob.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
  ob.addEventListener('click', function (ev) {
    ev.stopPropagation();
    openChapterScene(mid, sc.id);
  });
  card.appendChild(ob);
  if (APP && CH.length > 1) {   // a way to move a scene to another chapter without dragging, for the keyboard and switch access (review 2026-12-09 mac/web #19)
    var mv = h('button', { 'class': 'btn small', type: 'button', style: 'margin:6px 0 0 6px', text: 'Move to chapter…' });
    mv.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    mv.addEventListener('click', function (ev) {
      ev.stopPropagation();
      openPop(mv, 'Move “' + (sc.title || 'Scene') + '” to', function (pop) {
        CH.forEach(function (m, i) { if (m.id !== mid) pop.appendChild(menuItem('Chapter ' + (i + 1) + (m.title ? ' “' + m.title + '”' : ''), function () { closePop(); moveSceneTo(sc.id, mid, m.id, 1e9); })); });
      }, false, true);
    });
    card.appendChild(mv);
  }
}
function boardMatch(sc) { return (!BOARD_F.s || (BOARD_F.s === '-' ? !sc.status : sc.status === BOARD_F.s)) && (!BOARD_F.p || (sc.plotlines || []).indexOf(BOARD_F.p) >= 0); }
function buildBoardFlow(host) {   // chronological order: every scene in one flow, in the order things happen (the same order as the chart and the writing desk)
  var fl = orderedScenes().filter(function (f) { return boardMatch(f.sc); }), flow = h('div', { 'class': 'bcols bflow' });
  fl.forEach(function (f, n) {
    var sc = f.sc, m = CH[f.ci], key = f.mid + ':' + sc.id, openC = BOARD_OPEN.has(key), card = h('div', { 'class': 'bcard' + (openC ? ' open' : ''), 'data-sid': sc.id, 'data-mid': f.mid, title: APP ? 'Drag to change when it happens · click to read it' : 'Click to read it' });
    card.appendChild(h('div', { 'class': 'bct' }, [h('span', { 'class': 'bnum', text: String(n + 1), title: 'Number ' + (n + 1) + ' in the order things happen' }), h('span', { 'class': 'bcar', text: openC ? '▾' : '▸' }), h('span', { 'class': 'bttl', text: sc.title || 'Scene ' + (f.si + 1) }), h('span', { 'class': 'btime', text: hasT(sc) ? fmtT(sc.t) : 'no time', title: hasT(sc) ? 'When this scene happens: ' + fmtT(sc.t) + ' (scenes are ordered by this number)' : 'No time set yet: it sits between its neighbours in reading order' })]));
    card.appendChild(h('div', { 'class': 'bcw', text: 'Chapter ' + (f.ci + 1) + (m.title ? ' · ' + m.title : '') }));
    var bsub = sceneSub(sc); if (bsub) card.appendChild(bsub); { var bedge = statusEdge(sc); if (bedge) card.style.borderLeftColor = bedge; }
    if (openC) boardCardOpen(card, sc, f.mid);
    card.addEventListener('pointerdown', function (ev) { startBoardFlowDrag(ev, card, f.mid, sc.id); }); keyable(card, function () { toggleBoardCard(f.mid, sc.id); }); flow.appendChild(card);
  });
  if (!fl.length) flow.appendChild(h('div', { 'class': 'bempty', text: BOARD_F.s || BOARD_F.p ? 'No scene matches the filter' : 'No scenes yet' }));
  var wrap = h('div', { 'class': 'bzwrap' }); wrap.appendChild(flow); host.appendChild(wrap);
  // every closed card as tall as the tallest, so the flow is an even grid
  var mh = 0;
  flow.querySelectorAll('.bcard:not(.open)').forEach(function (c) { mh = Math.max(mh, c.offsetHeight); });
  if (mh) flow.style.setProperty('--bh', mh + 'px');
  applyBoardZoom();
}
// a card on the scene board opens or closes
function toggleBoardCard(mid, sid) {
  var bk = mid + ':' + sid;
  if (BOARD_OPEN.has(bk)) BOARD_OPEN.delete(bk);
  else BOARD_OPEN.add(bk);
  buildBoard();
}
// a copy that cannot edit: a click opens or closes the card (one listener per card, however many presses)
function readOnlyCardClick(card, mid, sid) {
  if (card._tog) return;
  card._tog = true;
  card.addEventListener('click', function () { toggleBoardCard(mid, sid); });
}
function startBoardFlowDrag(ev, card, mid, sid) {   // drag a card to another place in the flow: its time becomes the mean of its new neighbours' times
  var host = $('#boardView'), slot = null;
  var locate = function (x, y) {   // the slot among the other cards: after every card that is above the pointer, or on its row and left of it
    var cs = Array.prototype.slice.call(host.querySelectorAll('.bflow .bcard')).filter(function (c) { return c !== card; }), n = 0;
    cs.forEach(function (c) {
      var r = c.getBoundingClientRect();
      if (y > r.bottom || (y >= r.top && x > r.left + r.width / 2)) n++;
    });
    return { n: n, cards: cs };
  };
  cardDrag(ev, card, mid, sid, { vertical: true,
    track: function (e, line) {
      slot = locate(e.clientX, e.clientY); var cs = slot.cards; if (!cs.length) { line.hidden = true; return; }
      var r = slot.n < cs.length ? cs[slot.n].getBoundingClientRect() : cs[cs.length - 1].getBoundingClientRect();
      line.style.left = (slot.n < cs.length ? r.left - 7 : r.right + 3) + 'px';
      line.style.top = r.top + 'px';
      line.style.height = r.height + 'px';
      line.style.width = '4px';
      line.hidden = false;
    },
    drop: function () {
      if (!slot || !slot.cards.length) return;
      var ref = function (c) { return c ? { mid: c.getAttribute('data-mid'), sid: c.getAttribute('data-sid') } : null; };
      setSceneTimeAt(mid, sid, ref(slot.n > 0 ? slot.cards[slot.n - 1] : null), ref(slot.n < slot.cards.length ? slot.cards[slot.n] : null));
    } });
}
function cardDrag(ev, card, mid, sid, o) {   // drag a card of the scene board: a tilted copy follows the pointer and the board scrolls at its edges (o.vertical: up and down, else sideways); o.track(e, line) shows where it would land, o.drop() moves it, o.done() tidies up. A press without a drag opens or closes the card.
  if (ev.button !== 0) return;
  var host = $('#boardView'), x0 = ev.clientX, y0 = ev.clientY, moved = false, ghost = null, line = null, rect0 = card.getBoundingClientRect(), dx = x0 - rect0.left, dy = y0 - rect0.top;
  if (!APP) { readOnlyCardClick(card, mid, sid); return; }
  try { card.setPointerCapture(ev.pointerId); } catch (e) {}
  var move = function (e) {
    if (!moved) {
      if (Math.hypot(e.clientX - x0, e.clientY - y0) < 5) return;
      moved = true;
      card.classList.add('dragging');
      document.body.style.cursor = 'grabbing';
      ghost = card.cloneNode(true);
      ghost.classList.remove('dragging');
      ghost.classList.add('bghost');
      var zg = boardZ();
      ghost.style.width = (rect0.width / zg) + 'px';
      ghost.style.transformOrigin = '0 0';
      ghost.style.transform = 'rotate(1.5deg) scale(' + zg + ')';
      document.body.appendChild(ghost);
      line = h('div', { 'class': 'dropline' }); line.hidden = true; document.body.appendChild(line); }
    ghost.style.left = (e.clientX - dx) + 'px'; ghost.style.top = (e.clientY - dy) + 'px';
    var hr = host.getBoundingClientRect();
    if (o.vertical) { if (e.clientY < hr.top + 50) host.scrollTop -= 18; else if (e.clientY > hr.bottom - 50) host.scrollTop += 18; }
    else if (e.clientX < hr.left + 50) host.scrollLeft -= 18; else if (e.clientX > hr.right - 50) host.scrollLeft += 18;
    o.track(e, line);
  };
  var end = function (e, cancel) {
    card.removeEventListener('pointermove', move); card.removeEventListener('pointerup', up); card.removeEventListener('pointercancel', cx);
    try { card.releasePointerCapture(ev.pointerId); } catch (x) {} document.body.style.cursor = ''; if (o.done) o.done();
    if (ghost) ghost.remove(); if (line) line.remove(); card.classList.remove('dragging');
    if (!moved) { if (!cancel) toggleBoardCard(mid, sid); return; }
    if (!cancel) o.drop();
  };
  var up = function (e) { end(e, false); }, cx = function (e) { end(e, true); };
  card.addEventListener('pointermove', move); card.addEventListener('pointerup', up); card.addEventListener('pointercancel', cx);
}
function buildBoard() {
  var host = $('#boardView'); if (!host) return; var keepL = host.scrollLeft, keepT = host.scrollTop; host.replaceChildren();
  var pt = planTab();
  if (!pt) {
    host.appendChild(h('div', { 'class': 'muted', text: 'Chapters have no Plot column, so there are no scenes to show. Add one with Columns… in a chapter’s details panel.' }));
    return;
  }
  if (!NCH) { host.appendChild(h('div', { 'class': 'muted', text: 'Add a chapter first; its scenes will appear here.' })); return; }
  var bbar = h('div', { 'class': 'bbar' }), zl = h('span', { 'class': 'bzl', text: Math.round(boardZ() * 100) + '%' });
  bbar.appendChild(h('span', { 'class': 'hintline', style: 'margin:0', text: S.story ? 'Every scene in the order things happen: the numbers run 1, 2, 3… from left to right, then down, and the number on the right of each card is when it happens. Drag a card to change when it happens. Click a card to read it.' : 'Every scene, chapter by chapter. Drag a card to reorder it, or onto another chapter to move it there. Click a card to read it.' }));
  var ob0 = h('button', { 'class': 'btn small', type: 'button', id: 'bOrder', 'aria-pressed': String(!!S.story), text: S.story ? 'Chronological order' : 'Reading order', title: S.story ? 'Scenes are in the order things happen (the same on the chart and the writing desk). Press for reading order: chapter by chapter.' : 'Scenes are chapter by chapter (the same on the chart and the writing desk). Press for chronological order: the order things happen.' });
  ob0.addEventListener('click', function () { setStory(!S.story); }); bbar.appendChild(ob0);
  var fsS = h('select', { 'aria-label': 'Show only one status', title: 'Show only scenes with one status' }), fsP = h('select', { 'aria-label': 'Show only one storyline', title: 'Show only the scenes on one storyline' });
  fsS.appendChild(h('option', { value: '', text: 'Any status' }));
  fsS.appendChild(h('option', { value: '-', text: 'No status yet' }));
  STATUSES.forEach(function (x) { fsS.appendChild(h('option', { value: x.k, text: x.label })); });
  fsS.value = BOARD_F.s;
  fsP.appendChild(h('option', { value: '', text: 'Any storyline' }));
  D.plotlines.forEach(function (pl) { fsP.appendChild(h('option', { value: pl.id, text: pl.name })); });
  fsP.value = BOARD_F.p;
  if (fsP.value !== BOARD_F.p) {
    BOARD_F.p = '';
    fsP.value = '';
  }
  fsS.addEventListener('change', function () {
    BOARD_F.s = fsS.value;
    buildBoard();
  });
  fsP.addEventListener('change', function () {
    BOARD_F.p = fsP.value;
    buildBoard();
  });
  bbar.appendChild(h('span', { 'class': 'bfilt' }, [fsS, fsP]));
  bbar.appendChild(h('span', { 'class': 'bzoom' }, [zoomBtn('−', 'Zoom the board out (⌘−)', function () { boardZoomBy(1 / 1.15); }), zl, zoomBtn('+', 'Zoom the board in (⌘+)', function () { boardZoomBy(1.15); }), zoomBtn('Fit', 'Fit every chapter in the window (⌘0)', boardFit)]));
  host.appendChild(bbar);
  if (S.story) { buildBoardFlow(host); host.scrollLeft = keepL; host.scrollTop = keepT; return; }
  var cols = h('div', { 'class': 'bcols' });
  CH.forEach(function (m, i) {
    var en = D.details && D.details['episode:' + m.id], list = (en && en.scenes && en.scenes[pt.id]) || (en && en.text && en.text[pt.id] ? [{ id: 's1', title: 'Scene 1', text: en.text[pt.id] }] : []);
    var allList = list, match = function (sc) { return (!BOARD_F.s || (BOARD_F.s === '-' ? !sc.status : sc.status === BOARD_F.s)) && (!BOARD_F.p || (sc.plotlines || []).indexOf(BOARD_F.p) >= 0); };
    list = list.filter(match);
    var col = h('div', { 'class': 'bcol', 'data-mid': m.id }), head = h('div', { 'class': 'bhead' }), words = 0;
    list.forEach(function (sc) { words += sceneWords(sc, 'episode:' + m.id); });
    var bt = h('span', { 'class': 'bt', title: 'Open this chapter (drag the heading to move the whole chapter)', text: chapTitle(i, m) });
    keyable(bt, function () { bt.click(); });
    bt.addEventListener('click', function () {
      openDetail('episode', m.id);
      selectTab(pt.id);
    });
    if (APP && NCH > 1) head.addEventListener('pointerdown', function (ev) { startColDrag(ev, head, col, m.id); });
    head.appendChild(bt);
    head.appendChild(h('span', { 'class': 'bn', text: (list.length !== allList.length ? list.length + ' of ' + allList.length : list.length) + (allList.length === 1 ? ' scene' : ' scenes') }));
    var where = [];
    [ARCI, SUBI].forEach(function (l, r) {
      var g = l.filter(function (x) { return i >= x.a && i <= x.b; })[0];
      if (g) where.push(spanLabel(r, g, l.indexOf(g)));
    });
    if (where.length || words) head.appendChild(h('div', { 'class': 'bw', text: where.concat(words ? [words + ' words'] : []).join(' · ') }));
    if (allList.length) {   // how far along the chapter's scenes are
      var prog = h('div', { 'class': 'bprog', title: 'Status of this chapter’s scenes' });
      STATUSES.concat([{ k: '', label: 'No status', c: 'var(--grid)' }]).forEach(function (st) {
        var n = allList.filter(function (sc) { return (sc.status || '') === st.k; }).length;
        if (n) prog.appendChild(h('span', { style: 'flex:' + n + ';background:' + st.c, title: st.label + ': ' + n }));
      });
      head.appendChild(prog);
    }
    col.appendChild(head);
    var cards = h('div', { 'class': 'bcards', 'data-mid': m.id });
    list.forEach(function (sc) {
      var key = m.id + ':' + sc.id, openC = BOARD_OPEN.has(key), card = h('div', { 'class': 'bcard' + (openC ? ' open' : ''), 'data-sid': sc.id, 'data-mid': m.id, title: APP ? 'Drag to move · click to read it' : 'Click to read it' });
      card.appendChild(h('div', { 'class': 'bct' }, [h('span', { 'class': 'bcar', text: openC ? '▾' : '▸' }), document.createTextNode(sc.title || 'Scene')]));
      var bsub = sceneSub(sc); if (bsub) card.appendChild(bsub); { var bedge = statusEdge(sc); if (bedge) card.style.borderLeftColor = bedge; }
      if (openC) boardCardOpen(card, sc, m.id);   // clicked open: the scene's words, and a way to open it in the details panel
      card.addEventListener('pointerdown', function (ev) { startBoardDrag(ev, card, sc.id, m.id); }); keyable(card, function () { toggleBoardCard(m.id, sc.id); }); cards.appendChild(card);
    });
    if (!list.length) cards.appendChild(h('div', { 'class': 'bempty', text: allList.length ? 'No scene matches the filter' : 'No scenes yet' }));
    col.appendChild(cards);
    if (APP) {
      var add = h('button', { 'class': 'btn small badd', type: 'button', text: '＋ Scene' });
      add.addEventListener('click', function () {
        var e2 = dEntry('episode', m.id, true), arr = scenesOf(e2, pt, true);
        if (!roomForScene(arr)) return;
        var nsc = { id: nextId(arr, 's'), title: 'Scene ' + (arr.length + 1), text: '', t: newSceneTime(m.id, arr.length) };
        arr.push(nsc);
        touch({ noRender: true });
        buildBoard();
        openChapterScene(m.id, nsc.id);
      });
      col.appendChild(add);
    }
    cols.appendChild(col);
  });
  var wrap = h('div', { 'class': 'bzwrap' }); wrap.appendChild(cols); host.appendChild(wrap); applyBoardZoom(); host.scrollLeft = keepL; host.scrollTop = keepT;
}
function boardZ() { return clamp(S.boardZ || 1, 0.4, 2); }
function applyBoardZoom() {   // the columns are scaled; the wrapper takes the scaled size so the scrollbars are right
  var host = $('#boardView'), wrap = host && host.querySelector('.bzwrap'), cols = wrap && wrap.firstChild; if (!cols) return; var z = boardZ();
  cols.style.transformOrigin = '0 0';
  cols.style.transform = 'scale(' + z + ')';
  wrap.style.width = Math.ceil(cols.offsetWidth * z) + 'px';
  wrap.style.height = Math.ceil(cols.offsetHeight * z) + 'px';
  var zl = host.querySelector('.bzl'); if (zl) zl.textContent = Math.round(z * 100) + '%';
}
function boardZoomTo(z, cx, cy) {   // zoom the board keeping the spot under (cx, cy) (viewport coordinates) still
  var host = $('#boardView'), z0 = boardZ(), r = host.getBoundingClientRect(), px = cx === undefined ? r.width / 2 : cx - r.left, py = cy === undefined ? r.height / 2 : cy - r.top;
  var ux = (host.scrollLeft + px) / z0, uy = (host.scrollTop + py) / z0; S.boardZ = clamp(z, 0.4, 2); applyBoardZoom();
  host.scrollLeft = ux * boardZ() - px; host.scrollTop = uy * boardZ() - py;
}
function boardZoomBy(f) { boardZoomTo(boardZ() * f); persistPrefs(); }
function boardFit() {
  var host = $('#boardView'), cols = host.querySelector('.bcols');
  if (!cols) return;
  boardZoomTo(clamp((host.clientWidth - 30) / cols.offsetWidth, 0.4, 1.25));
  host.scrollLeft = 0;
  persistPrefs();
}
(function () {   // pinch (and ctrl + scroll) zooms the board around the fingers
  pinchZoom($('#boardView'), { get: boardZ, set: function (z, ev) { boardZoomTo(z, ev.clientX, ev.clientY); }, pow: 2.2, k: 0.035 });
})();
function startColDrag(ev, head, col, mid) {   // drag a chapter's heading along the board to move the whole chapter (the chart follows)
  if (ev.button !== 0) return; var host = $('#boardView'), x0 = ev.clientX, y0 = ev.clientY, moved = false, ghost = null, line = null, ins = CIDX[mid];
  var move = function (e) {
    if (!moved) {
      if (Math.hypot(e.clientX - x0, e.clientY - y0) < 7) return;
      moved = true;
      document.body.style.cursor = 'grabbing';
      try { head.setPointerCapture(ev.pointerId); } catch (x) {}
      var r = col.getBoundingClientRect(), z = boardZ();
      ghost = col.cloneNode(true);
      ghost.classList.add('bghost');
      ghost.style.width = (r.width / z) + 'px';
      ghost.style.transformOrigin = '0 0';
      ghost.style.transform = 'rotate(1deg) scale(' + z + ')';
      ghost.style.left = r.left + 'px';
      ghost.style.top = r.top + 'px';
      ghost.dataset.dx = (x0 - r.left);
      document.body.appendChild(ghost);
      col.style.opacity = '.35'; line = h('div', { 'class': 'dropcol' }); document.body.appendChild(line); }
    ghost.style.left = (e.clientX - (+ghost.dataset.dx || 0)) + 'px'; ghost.style.top = (col.getBoundingClientRect().top + (e.clientY - y0)) + 'px';
    var hr = host.getBoundingClientRect(); if (e.clientX < hr.left + 50) host.scrollLeft -= 18; else if (e.clientX > hr.right - 50) host.scrollLeft += 18;
    var cols = Array.prototype.slice.call(host.querySelectorAll('.bcol')), n = 0;
    cols.forEach(function (c) {
      var r2 = c.getBoundingClientRect();
      if (r2.left + r2.width / 2 < e.clientX) n++;
    });
    ins = n;
    var ref = cols[Math.min(n, cols.length - 1)].getBoundingClientRect(), x = n >= cols.length ? ref.right + 6 : ref.left - 7;
    line.style.left = x + 'px';
    line.style.top = ref.top + 'px';
    line.style.height = ref.height + 'px';
  };
  var end = function (e, cancel) {
    head.removeEventListener('pointermove', move); head.removeEventListener('pointerup', up); head.removeEventListener('pointercancel', cx);
    try { head.releasePointerCapture(ev.pointerId); } catch (x) {} document.body.style.cursor = '';
    if (ghost) ghost.remove();
    if (line) line.remove();
    col.style.opacity = '';
    if (!moved) return;
    var sup = function (c) {
      c.stopPropagation();
      c.preventDefault();
    };
    head.addEventListener('click', sup, { capture: true, once: true });
    setTimeout(function () { head.removeEventListener('click', sup, true); }, 80);
    if (!cancel) moveChapter(mid, ins);
  };
  var up = function (e) { end(e, false); }, cx = function (e) { end(e, true); };
  head.addEventListener('pointermove', move); head.addEventListener('pointerup', up); head.addEventListener('pointercancel', cx);
}
function openChapterScene(mid, sid) {
  var pt = planTab();
  openDetail('episode', mid);
  if (pt) {
    DT.closed.delete(sid);
    DT.flashScene = sid;
    selectTab(pt.id);
  }
}
function moveSceneTo(sid, fromMid, toMid, idx) {   // reorder within a chapter, or move to another one (its linked side notes are copied along)
  // both chapters' words and snapshots first
  var mk = ['episode:' + fromMid, 'episode:' + toMid];
  if (mk.some(unread)) {
    if (mk.some(function (k) { return unread(k) && readFailed(k); })) { toast('A chapter’s text could not be read just now, so the scene was not moved. Try again in a moment.'); return; }
    loadPieces(mk, true).then(function () { moveSceneTo(sid, fromMid, toMid, idx); });
    return;
  }
  var pt = planTab(); if (!pt) return; var src = dEntry('episode', fromMid, true), dst = fromMid === toMid ? src : dEntry('episode', toMid, true);
  var sl = scenesOf(src, pt, true), from = sl.findIndex(function (x) { return x.id === sid; }); if (from < 0) return; var sc = sl[from];
  if (fromMid === toMid) { var to = idx > from ? idx - 1 : idx; if (to === from) return; sl.splice(from, 1); sl.splice(to, 0, sc); }
  else {
    if (!roomForScene(scenesOf(dst, pt, true))) return;
  var linked = {}; String(sl[from].text || '').replace(linkRe(), function (all, phrase, nid) { linked[nid] = 1; return all; });   // its linked side notes are copied along: room for them too
  if (((dst.notes || []).length + Object.keys(linked).length) > MAX_NOTES) { toast('That chapter cannot take this scene’s ' + Object.keys(linked).length + ' linked side notes (at most ' + MAX_NOTES + ' per chapter).'); return; }
    sl.splice(from, 1); var dl = scenesOf(dst, pt, true), oldSid = sc.id; if (dl.some(function (x) { return x.id === sc.id; })) sc.id = nextId(dl, 's');
    // links to this scene follow it
    (D.links || []).forEach(function (l) {
      ['a', 'b'].forEach(function (k) {
        if (l[k].m === fromMid && l[k].s === oldSid) {
          l[k].m = toMid;
          l[k].s = sc.id;
        }
      });
    });
    D.keys.concat(D.wkeys).forEach(function (k) { if (k.s === oldSid && k.m === fromMid) { k.m = toMid; k.s = sc.id; } });   // and so do its own positions
    var map = {}, copied = 0; sc.text = String(sc.text || '').replace(linkRe(), function (all, phrase, nid) {
      var n = src.notes.filter(function (x) { return x.id === nid; })[0]; if (!n) return phrase;
      if (!map[nid]) {
        var nn = { id: nextNoteId(dst), text: n.text };
        if (n.title) nn.title = n.title;
        if (n.comments) nn.comments = n.comments.map(function (c) { return { id: c.id, text: c.text, at: c.at }; });
        dst.notes.push(nn);
        map[nid] = nn.id;
        copied++;
      }
      return '[' + phrase + '](#n:' + map[nid] + ')';
    });
    dl.splice(clamp(idx, 0, dl.length), 0, sc);
    var ti = CIDX[toMid];
    toast('Moved “' + (sc.title || 'Scene') + '” to chapter ' + (ti + 1) + (copied ? ' (' + copied + ' linked side note' + (copied === 1 ? ' was' : 's were') + ' copied with it)' : '') + '. ⌘Z undoes it.');
  }
  touch({ noRender: true }); buildBoard();
}
function startBoardDrag(ev, card, sid, fromMid) {   // drag a card to another place in its chapter, or to another chapter
  var host = $('#boardView'), target = null;
  var locate = function (x, y) {   // which chapter column the pointer is over, and the slot among its cards
    var cols = Array.prototype.slice.call(host.querySelectorAll('.bcol')), col = null;
    cols.forEach(function (c) { var r = c.getBoundingClientRect(); if (x >= r.left && x <= r.right) col = c; }); if (!col) return null;
    var cs = Array.prototype.slice.call(col.querySelectorAll('.bcard')), n = 0;
    cs.forEach(function (c) {
      var r = c.getBoundingClientRect();
      if (r.top + r.height / 2 < y) n++;
    });
    return { col: col, mid: col.getAttribute('data-mid'), idx: n, cards: cs };
  };
  cardDrag(ev, card, fromMid, sid, {
    track: function (e, line) {
      target = locate(e.clientX, e.clientY); host.querySelectorAll('.bcol').forEach(function (c) { c.classList.toggle('over', !!target && c === target.col); });
      if (target) {
        var cs = target.cards, cr = target.col.querySelector('.bcards').getBoundingClientRect(), top;
        if (!cs.length) top = cr.top + 4;
        else if (target.idx >= cs.length) top = cs[cs.length - 1].getBoundingClientRect().bottom + 3;
        else top = cs[target.idx].getBoundingClientRect().top - 5;
        line.style.left = cr.left + 'px'; line.style.width = cr.width + 'px'; line.style.top = top + 'px'; line.hidden = false;
      } else line.hidden = true;
    },
    done: function () { host.querySelectorAll('.bcol').forEach(function (c) { c.classList.remove('over'); }); },
    drop: function () {
      if (!target) return; var ix = target.idx;
      if (BOARD_F.s || BOARD_F.p) {   // with a filter on, the slot counts the cards you can see: translate it into the full list
        var full = scenesOfChapter(target.mid), vis = target.cards;
        ix = ix < vis.length ? Math.max(0, full.findIndex(function (x) { return x.id === vis[ix].getAttribute('data-sid'); })) : full.length;
      }
      moveSceneTo(sid, fromMid, target.mid, ix);
    } });
}
