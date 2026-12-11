/* ---------- the scene board add-on: every scene, chapter by chapter (web-java/user-additional-features/scene-board/; the server puts this into the page's script) ---------- */
var BOARD_OPEN = new Set(), BOARD_F = { s: '', p: '' };   // BOARD_F: show only one status / one storyline on the board   // scenes clicked open on the board (this session)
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
