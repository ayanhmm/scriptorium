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
  bbar.appendChild(h('span', { 'class': 'bzoom' }, [zoomBtn('−', 'Zoom the board out' + keyNote('zoomout'), function () { boardZoomBy(1 / 1.15); }), zl, zoomBtn('+', 'Zoom the board in' + keyNote('zoomin'), function () { boardZoomBy(1.15); }), zoomBtn('Fit', 'Fit every chapter in the window' + keyNote('zoomfit'), boardFit)]));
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
