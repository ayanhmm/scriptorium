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
    if (fromMid !== toMid) moveSceneAges(fromMid, oldSid, { m: toMid, s: sc.id });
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
    toast('Moved “' + (sc.title || 'Scene') + '” to chapter ' + (ti + 1) + (copied ? ' (' + copied + ' linked side note' + (copied === 1 ? ' was' : 's were') + ' copied with it)' : '') + '. ' + undoKey() + ' undoes it.');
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
