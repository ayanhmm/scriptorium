/* ---------- the scene board add-on: dragging cards and whole chapters ---------- */
var BOARD_DRAG = null;   // the drag going on. The board is never redrawn under it: buildBoard waits until it ends (a text that finished loading, Undo or a merge used to throw the held card away, and its copy stayed stuck on the screen)
function boardHold(ev, o) {   // from a press to letting go, wherever the pointer is by then. o.far: how far it moves before it is a drag; o.start(), o.move(e), o.end(moved, cancelled); o.vertical: which edges scroll the board
  var host = $('#boardView'), last = ev, moved = false, frame = 0, me = BOARD_DRAG = { redraw: false };
  var edge = function () {   // held near an edge, the board goes on scrolling, the faster the nearer
    frame = requestAnimationFrame(edge); if (!moved) return;
    var r = host.getBoundingClientRect(), at = o.vertical ? last.clientY : last.clientX, a = o.vertical ? r.top : r.left, b = o.vertical ? r.bottom : r.right, k = o.vertical ? 'scrollTop' : 'scrollLeft', was = host[k];
    if (at < a + 60) host[k] -= Math.min(24, (a + 60 - at) / 3 + 3); else if (at > b - 60) host[k] += Math.min(24, (at - b + 60) / 3 + 3);
    if (host[k] !== was) o.move(last);
  };
  var move = function (e) {
    if (e.pointerId !== ev.pointerId) return;
    if (e.buttons === 0 && e.pointerType === 'mouse') { end(e, true); return; }   // let go where the page could not hear it (over another window): nothing moves
    last = e;
    if (!moved) { if (Math.hypot(e.clientX - ev.clientX, e.clientY - ev.clientY) < o.far) return; moved = true; document.body.style.cursor = 'grabbing'; o.start(); }
    o.move(e);
  };
  var end = function (e, cancelled) {
    if (BOARD_DRAG !== me) return;
    BOARD_DRAG = null; cancelAnimationFrame(frame); document.body.style.cursor = '';
    window.removeEventListener('pointermove', move, true); window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', stop, true); window.removeEventListener('keydown', key, true); window.removeEventListener('blur', stop);
    o.end(moved, cancelled);
    if (me.redraw && S.board) buildBoard();
  };
  var up = function (e) { if (e.pointerId === ev.pointerId) end(e, false); }, stop = function (e) { end(e, true); }, key = function (e) { if (e.key === 'Escape' && moved) { e.preventDefault(); e.stopPropagation(); end(e, true); } };
  window.addEventListener('pointermove', move, true); window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', stop, true); window.addEventListener('keydown', key, true); window.addEventListener('blur', stop);
  frame = requestAnimationFrame(edge);
}
function boardGhost(el, tilt) {   // the tilted copy that follows the pointer
  var r = el.getBoundingClientRect(), z = boardZ(), g = el.cloneNode(true);
  g.classList.remove('dragging'); g.classList.add('bghost');
  g.style.width = (r.width / z) + 'px'; g.style.transformOrigin = '0 0'; g.style.transform = 'rotate(' + tilt + 'deg) scale(' + z + ')';
  g.style.left = r.left + 'px'; g.style.top = r.top + 'px';
  document.body.appendChild(g); return g;
}
function cardDrag(ev, card, mid, sid, o) {   // o.track(e, line) shows where the card would land, o.drop() moves it, o.done() tidies up. A press without a drag opens or closes the card.
  if (ev.button !== 0 || BOARD_DRAG) return;
  if (!APP) { readOnlyCardClick(card, mid, sid); return; }
  var ghost = null, line = null, r0 = card.getBoundingClientRect(), dx = ev.clientX - r0.left, dy = ev.clientY - r0.top;
  boardHold(ev, { far: 5, vertical: o.vertical,
    start: function () { ghost = boardGhost(card, 1.5); card.classList.add('dragging'); line = h('div', { 'class': 'dropline' }); line.hidden = true; document.body.appendChild(line); },
    move: function (e) { ghost.style.left = (e.clientX - dx) + 'px'; ghost.style.top = (e.clientY - dy) + 'px'; o.track(e, line); },
    end: function (moved, cancelled) {
      if (o.done) o.done(); if (ghost) ghost.remove(); if (line) line.remove(); card.classList.remove('dragging');
      if (cancelled) return;
      if (moved) o.drop(); else toggleBoardCard(mid, sid);
    } });
}
function startColDrag(ev, head, col, mid) {   // drag a chapter's heading along the board to move the whole chapter (the chart follows)
  if (ev.button !== 0 || BOARD_DRAG) return;
  var host = $('#boardView'), ghost = null, line = null, ins = CIDX[mid], r0 = col.getBoundingClientRect(), dx = ev.clientX - r0.left;
  boardHold(ev, { far: 7,
    start: function () { ghost = boardGhost(col, 1); col.style.opacity = '.35'; line = h('div', { 'class': 'dropcol' }); document.body.appendChild(line); },
    move: function (e) {
      ghost.style.left = (e.clientX - dx) + 'px'; ghost.style.top = (r0.top + (e.clientY - ev.clientY)) + 'px';
      var cols = Array.prototype.slice.call(host.querySelectorAll('.bcol'));
      ins = cols.filter(function (c) { var r = c.getBoundingClientRect(); return r.left + r.width / 2 < e.clientX; }).length;
      var ref = cols[Math.min(ins, cols.length - 1)].getBoundingClientRect();
      line.style.left = (ins >= cols.length ? ref.right + 6 : ref.left - 7) + 'px'; line.style.top = ref.top + 'px'; line.style.height = ref.height + 'px';
    },
    end: function (moved, cancelled) {
      if (ghost) ghost.remove(); if (line) line.remove(); col.style.opacity = '';
      if (!moved) return;
      var sup = function (c) { c.stopPropagation(); c.preventDefault(); };   // the click that follows a drag opens nothing
      head.addEventListener('click', sup, { capture: true, once: true }); setTimeout(function () { head.removeEventListener('click', sup, true); }, 80);
      if (!cancelled) moveChapter(mid, ins);
    } });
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
