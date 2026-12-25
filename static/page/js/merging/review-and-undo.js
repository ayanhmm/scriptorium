/* ---------- reviewing unsaved changes, History, undo and redo (the agent suggestions inbox is the AI agents add-on: user-additional-features/ai-agents/) ---------- */
function openReview() {
  if (!APP) return; var old = $('#dlgReview'); if (old) { old.close(); old.remove(); }
  var ch; try { ch = unsavedChanges(); } catch (e) { toast('The changes cannot be shown: ' + e.message); return; }
  var d = tempDialog('dlgReview', 'Unsaved changes');
  var sh = footShell(d, 'Unsaved changes'), body = sh.body, box = sh.box;   // Close is in the footer
  var lead = function (t) { body.appendChild(h('p', { 'class': 'muted revlead', text: t })); };
  if (FRESH) lead('This story has not been saved in its own files yet. The first Save writes all of it.');
  else if (!ch.files.length) lead('Nothing to save. Everything is as it was last saved.');
  else {
    var nT = ch.texts.length;
    lead('Save will write ' + ch.files.length + ' file' + (ch.files.length === 1 ? '' : 's') + (nT ? ', with changes to ' + nT + ' text' + (nT === 1 ? '' : 's') : '') + '.');
    var groups = [['chart', 'On the chart'], ['chap', 'Chapters and arcs'], ['detail', 'Details'], ['rel', 'Relationships'], ['any', 'The story']], shown = ch.texts.length;
    var textEdit = /^(Edited the text of|Edited scene|Wrote the notes of|Changed a side note of)/;
    groups.forEach(function (g) {
      var items = ch.summary.filter(function (c) { return (c.area && c.area.k || 'any') === g[0] && !(shown && textEdit.test(c.desc)); });
      if (!items.length) return;
      body.appendChild(h('h4', { text: g[1] + ' · ' + items.length }));
      body.appendChild(h('ul', { 'class': 'revlist' }, items.map(function (c) { return h('li', { text: c.desc }); })));
    });
    if (ch.texts.length) body.appendChild(h('h4', { text: 'Texts · ' + ch.texts.length }));
    ch.texts.forEach(function (x) {
      var card = h('div', { 'class': 'revtext' }), undoB = h('button', { 'class': 'btn small', type: 'button', text: 'Undo these edits', title: 'Put this text back as it was last saved' });
      undoB.addEventListener('click', function () {
        if (!setLocText(x.key, x.loc, x.A.length ? paraStr(x.A) : (x.loc[0] === 'text' ? null : ''))) { toast('That text is no longer there.'); return; }
        pushHistory(); derive(); renderAll(); if (DT.kind) showDetail(); scheduleSave(); openReview();
      });
      card.appendChild(h('div', { 'class': 'revhead' }, [h('span', { 'class': 'revwhere', text: textWhere(x.key, x.loc) }), undoB]));
      card.appendChild(paraDiffEl(x.A, x.B, function (list) {   // one line put back
        if (!setLocText(x.key, x.loc, paraStr(list))) { toast('That text is no longer there.'); return; }
        pushHistory(); derive(); renderAll(); if (DT.kind) showDetail(); scheduleSave(); openReview();
      })); body.appendChild(card);
    });
  }
  var save = h('button', { 'class': 'btn primary', type: 'button', id: 'reviewSave', text: 'Save' }), cl = h('button', { 'class': 'btn', type: 'button', text: 'Close' });
  save.disabled = !dirty;
  save.classList.toggle('dirty', !!dirty);
  save.style.minWidth = '72px';
  save.addEventListener('click', function () {
    dropDlg(d);
    saveNow();
  });
  cl.addEventListener('click', function () { dropDlg(d); });
  box.appendChild(h('div', { 'class': 'dlg-f' }, [cl, save]));
  d.addEventListener('close', function () { d.remove(); });
  document.body.appendChild(d); d.showModal(); save.focus();
}
function restore(sn) {
  Object.keys(sn.files).forEach(function (p) {
    var k = PATHKEY[p];
    if (!k) return;
    if (p.indexOf('bodies/') === 0 && BODY_LOADED[k] === false) BODY_LOADED[k] = true;
    if (p.indexOf('snaps/') === 0 && SNAPS_LOADED[k] === false) SNAPS_LOADED[k] = true;
    // a step holding an entry whose text (or snapshots) is on disk but was never read, and not in the step: unread again, never taken for empty
    // (Import a Copy forgets what was unread, so this is worked out from the step and the files on disk)
    if (p.indexOf('entries/') === 0) {
      var nm = p.slice(8);
      if (sn.files['bodies/' + nm] === undefined && STAMPS['bodies/' + nm] !== undefined && SAVED['bodies/' + nm] === undefined) BODY_LOADED[k] = false;
      if (sn.files['snaps/' + nm] === undefined && STAMPS['snaps/' + nm] !== undefined && SAVED['snaps/' + nm] === undefined) SNAPS_LOADED[k] = false;
    }
  });
  D = snapDoc(sn); derive();
  if (S.armed && !entOf(S.armed)) S.armed = null;
  renderAll(); renderArmed(); updateUndo(); scheduleSave(); if (DT.kind) showDetail(); if (S.rel && ADDONS.connections) buildRel();
}
/* Undo and redo change the whole story back one step, so they must never do it out of sight: if what would change is not on screen, the first press only takes you to it and says what it is; the next press does it. Every undo / redo says what it did, bottom left. */
var undoPend = null, undoNoteTimer = 0;
function undoNote(text, warn) {
  var n = $('#undoNote');
  if (!n) return;
  n.textContent = text;
  n.classList.toggle('warn', !!warn);
  n.hidden = false;
  clearTimeout(undoNoteTimer);
  undoNoteTimer = setTimeout(function () { n.hidden = true; }, warn ? 9000 : 4500);
}
function histDescribe(a, b, all) {   // all: list every position change on its own (the review), instead of one line with a count (undo)   // what changed going from snapshot a to snapshot b: a list of { desc, area }, where area says which view shows it
  var out = [], add = function (desc, area) { out.push({ desc: desc, area: area }); }, J = JSON.stringify, by = function (l) {
    var o = {};
    (l || []).forEach(function (x) { o[x.id] = x; });
    return o;
  };
  var chT = function (d, id) {
    var m = (d.moments || []).filter(function (x) { return x.id === id; })[0];
    return m ? '“' + (m.title || 'a chapter') + '”' : 'a chapter';
  };
  var plN = function (d, id) {
    var p = (d.places || []).filter(function (x) { return x.id === id; })[0];
    return id === '' ? 'gone' : (p ? p.name : 'a location');
  };
  var plotId = function (d) { var t = ((d.tabs || {}).episode || []).filter(function (x) { return x.type === 'plot'; })[0]; return t ? t.id : 'plot'; };
  var scT = function (d, m, sid) {
    if (!sid) return chT(d, m);
    var en = (d.details || {})['episode:' + m], l = en && en.scenes && en.scenes[plotId(d)] || [], sc = l.filter(function (x) { return x.id === sid; })[0];
    return sc ? '“' + (sc.title || 'a scene') + '”' : 'a scene';
  };
  // chapters
  var am = (a.moments || []).map(function (x) { return x.id; }), bm = (b.moments || []).map(function (x) { return x.id; }), addedM = 0;
  bm.forEach(function (id) { if (am.indexOf(id) < 0) { addedM++; add('Added chapter ' + chT(b, id), { k: 'chap' }); } });
  am.forEach(function (id) { if (bm.indexOf(id) < 0) { addedM++; add('Removed chapter ' + chT(a, id), { k: 'chap' }); } });
  (b.moments || []).forEach(function (m) {
    var o = (a.moments || []).filter(function (x) { return x.id === m.id; })[0];
    if (o && o.title !== m.title) add('Renamed chapter “' + o.title + '” to “' + m.title + '”', { k: 'chap' });
  });
  if (!addedM && am.join() !== bm.join()) add('Moved a chapter', { k: 'chap' });
  // positions
  [['keys', 'e'], ['wkeys', 'w']].forEach(function (pr) {
    var mk = function (l) {
      var o = {};
      (l || []).forEach(function (k) { o[k[pr[1]] + '|' + k.m + '|' + (k.s || '')] = k; });
      return o;
    }, A = mk(a[pr[0]]), B = mk(b[pr[0]]), items = [];
    Object.keys(B).forEach(function (k) {
      var x = B[k], y = A[k], who = x[pr[1]], at = scT(b, x.m, x.s) + (all && x.s ? ' in ' + chT(b, x.m) : ''), tg = x.h !== undefined ? 'held by ' + x.h : plN(b, x.p);
      if (!y) items.push('Placed ' + who + ' (' + tg + ') at ' + at);
      else if (J(x) !== J(y)) items.push('Moved ' + who + ' to ' + tg + ' at ' + at);
    });
    Object.keys(A).forEach(function (k) { if (!B[k]) items.push('Removed ' + A[k][pr[1]] + '’s position at ' + scT(a, A[k].m, A[k].s)); });
    if (all) items.forEach(function (it) { add(it, { k: 'chart' }); });
    else if (items.length) add(items[0] + (items.length > 1 ? ' (and ' + (items.length - 1) + ' more position' + (items.length > 2 ? 's' : '') + ')' : ''), { k: 'chart' });
  });
  // lists of things
  [['entities', 'character'], ['weapons', 'belonging'], ['places', 'place'], ['groups', 'group'], ['filters', 'filter'], ['plotlines', 'storyline']].forEach(function (pr) {
    var A = by(a[pr[0]]), B = by(b[pr[0]]), nm = function (x) { return x.name || x.label || x.id; };
    Object.keys(B).forEach(function (id) {
      if (!A[id]) add('Added ' + pr[1] + ' “' + nm(B[id]) + '”', { k: 'chart' });
      else if (J(A[id]) !== J(B[id])) add('Changed ' + pr[1] + ' “' + nm(B[id]) + '”', { k: 'chart' });
    });
    Object.keys(A).forEach(function (id) { if (!B[id]) add('Removed ' + pr[1] + ' “' + nm(A[id]) + '”', { k: 'chart' }); });
  });
  if (J(a.arcs) !== J(b.arcs) || J(a.subarcs) !== J(b.subarcs)) add('Changed the arcs', { k: 'chap' });
  if (J(a.tabs) !== J(b.tabs)) add('Changed the columns of the details panel', { k: 'any' });
  if (((a.meta || {}).title || '') !== ((b.meta || {}).title || '')) add('Named the story “' + ((b.meta || {}).title || '') + '”', { k: 'any' });
  // callback links, relationships
  var LA = by(a.links), LB = by(b.links);
  Object.keys(LB).forEach(function (id) {
    var l = LB[id];
    if (!LA[id]) add('Added a callback link from ' + chT(b, l.a.m) + ' to ' + chT(b, l.b.m), { k: 'detail', dk: 'episode', id: l.a.m, tt: 'foreshadow' });
    else if (J(LA[id]) !== J(l)) add('Changed a callback link of ' + chT(b, l.a.m), { k: 'detail', dk: 'episode', id: l.a.m, tt: 'foreshadow' });
  });
  Object.keys(LA).forEach(function (id) { if (!LB[id]) add('Removed a callback link from ' + chT(a, LA[id].a.m) + ' to ' + chT(a, LA[id].b.m), { k: 'detail', dk: 'episode', id: LA[id].a.m, tt: 'foreshadow' }); });
  var RA = by(a.relations), RB = by(b.relations);
  Object.keys(RB).forEach(function (id) {
    var r = RB[id];
    if (!RA[id]) add('Linked ' + r.a + ' and ' + r.b + (r.label ? ' (' + r.label + ')' : ''), { k: 'rel' });
    else if (J(RA[id]) !== J(r)) add('Changed the link between ' + r.a + ' and ' + r.b, { k: 'rel' });
  });
  Object.keys(RA).forEach(function (id) { if (!RB[id]) add('Removed the link between ' + RA[id].a + ' and ' + RA[id].b, { k: 'rel' }); });
  var pa = a.relpos || {}, pb = b.relpos || {};
  Object.keys(pb).forEach(function (k) {
    if (!pa[k]) add('Put ' + k + ' on the Relationships page', { k: 'rel' });
    else if (J(pa[k]) !== J(pb[k])) add('Moved ' + k + ' on the Relationships page', { k: 'rel' });
  });
  Object.keys(pa).forEach(function (k) { if (!pb[k]) add('Took ' + k + ' off the Relationships page', { k: 'rel' }); });
  // the details panels: scenes, text, side notes, pictures, appearances
  var da = a.details || {}, db = b.details || {}, keys = {}; Object.keys(da).concat(Object.keys(db)).forEach(function (k) { keys[k] = 1; });
  Object.keys(keys).forEach(function (key) {
    var m = /^(episode|char|weapon|place):([\s\S]+)$/.exec(key); if (!m) return; var dk = m[1], id = m[2], x = da[key], y = db[key];
    var who = dk === 'episode' ? 'chapter ' + chT(y ? b : a, id) : (dk === 'place' ? plN(b, id) : id), ar = function (o) { return Object.assign({ k: 'detail', dk: dk, id: id }, o); };
    if (!x || !y) {
      if (!(dk === 'episode' && (addedM || am.indexOf(id) < 0 || bm.indexOf(id) < 0))) add((y ? 'Wrote' : 'Cleared') + ' the notes of ' + who, ar({}));
      return;
    }
    Object.keys(Object.assign({}, x.text || {}, y.text || {})).forEach(function (t) { if (((x.text || {})[t] || '') !== ((y.text || {})[t] || '')) add('Edited the text of ' + who, ar({ tab: t })); });
    var sT = {}; Object.keys(x.scenes || {}).concat(Object.keys(y.scenes || {})).forEach(function (t) { sT[t] = 1; });
    Object.keys(sT).forEach(function (t) {
      var sa = (x.scenes || {})[t] || [], sb = (y.scenes || {})[t] || [], SA = by(sa), SB = by(sb), sar = function (sid) { return ar({ tab: t, sid: sid, alt: 'board' }); };
      sb.forEach(function (sc) {
        if (!SA[sc.id]) add('Added scene “' + (sc.title || 'Scene') + '” to ' + who, sar(sc.id));
        else {
          var o = SA[sc.id];
          if (J(o) !== J(sc)) {
            var what = o.title !== sc.title ? 'Renamed scene “' + o.title + '” to “' + sc.title + '”' : (o.text !== sc.text ? 'Edited scene “' + (sc.title || 'Scene') + '”' : J(o.snaps) !== J(sc.snaps) ? 'Changed the snapshots of scene “' + (sc.title || 'Scene') + '”' : 'Changed scene “' + (sc.title || 'Scene') + '” (status, location, storylines or time)');
            add(what + ' in ' + who, sar(sc.id));
          }
        }
      });
      sa.forEach(function (sc) { if (!SB[sc.id]) add('Removed scene “' + (sc.title || 'Scene') + '” from ' + who, sar('')); });
      if (!out.some(function (z) { return z.area.id === id && z.area.tab === t && /scene/.test(z.desc); }) && sa.map(function (q) { return q.id; }).join() !== sb.map(function (q) { return q.id; }).join()) add('Reordered the scenes of ' + who, sar(''));
    });
    if (J(x.notes) !== J(y.notes)) add('Changed a side note of ' + who, ar({ tt: 'notes' }));
    if (J(x.images) !== J(y.images)) add('Changed the pictures of ' + who, ar({ tt: 'images' }));
    if (J(x.appears) !== J(y.appears)) add('Changed the Appearances of ' + who, ar({ tt: 'appearances' }));
  });
  if (PAGE) Object.keys(VIEWS_OF).forEach(function (k) {   // the same, from another page than that view's: only that it changed
    var v = VIEWS_OF[k]; if (k !== PAGE && (v.data || []).some(function (f) { return J(a[f] || []) !== J(b[f] || []); })) add('Changed the ' + String(v.name || k).toLowerCase(), { k: 'x', v: k });
  });
  ADDON_VIEWS.forEach(function (v) {   // what changed in a view an add-on brings (the map), said by the add-on, and shown there
    if (!v.describe || !ADDONS[v.addon]) return;
    try { v.describe(a, b).forEach(function (d) { add(d, { k: 'x', v: v.key }); }); } catch (e) {}
  });
  return out;
}
function areaVisible(ar) {
  if (ar.k === 'any') return true;
  if (ar.k === 'rel') return !!S.rel;
  if (ar.k === 'x') return S.xview === ar.v;                          // a view an add-on brings (the map)
  if (ar.k === 'chart') return !S.rel && !S.board && !S.xview;       // chart or table
  if (ar.k === 'chap') return !S.rel && !S.xview;                    // chapters show on the chart, table and board
  if (ar.k === 'detail') {
    if (WR) {
      if (ar.dk !== 'episode' || ar.id !== WR.mid) return false;
      var sidemap = { notes: 'notes', foreshadow: 'fs', appearances: 'appears' };
      if (ar.tt && ar.tt !== 'plot') return !!WSIDE && WSIDE.tab === sidemap[ar.tt];
      var ptab = planTab();
      return !ar.tab || (ptab && ar.tab === ptab.id);
    }
    if (ar.alt === 'board' && S.board) return true;
    var det = $('#detail'); if (!det || det.hidden || DT.kind !== ar.dk || DT.id !== ar.id) return false;
    if (ar.tab) return DT.tab === ar.tab;
    if (ar.tt) { var tb = tabsFor(DT.kind).filter(function (x) { return x.id === DT.tab; })[0]; return !!tb && tb.type === ar.tt; }
    return true;
  }
  return true;
}
function areaReveal(ar, say) {   // take the person to where the change is; say: what to tell there, when it is on another page
  var on = ar.k === 'rel' ? 'connections' : ar.k === 'x' ? ar.v : ar.k === 'chart' || (ar.k === 'chap' && (S.rel || S.xview)) ? 'chart' : '';
  if (on && goesTo(on, null, say)) return;
  if (ar.k === 'rel') { setRel(true); return; }
  if (ar.k === 'x') { setXView(ar.v); return; }
  if (ar.k === 'chart' || ar.k === 'chap') { if (S.xview) setXView(''); if (S.rel) setRel(false); if (S.board && ar.k === 'chart') setBoard(false); return; }
  if (ar.k === 'detail') {
    if (WR) {
      var sm = { notes: 'notes', foreshadow: 'fs', appearances: 'appears' }[ar.tt];
      if (sm && ar.dk === 'episode' && ar.id === WR.mid) openWrSide(sm);
      else toast('That change is not in the scene you are writing. Leave writing mode (Esc) to see it.');
      return;
    }
    openDetail(ar.dk, ar.id);
    var tb = ar.tab ? tabsFor(ar.dk).filter(function (x) { return x.id === ar.tab; })[0] : (ar.tt ? tabsFor(ar.dk).filter(function (x) { return x.type === ar.tt; })[0] : null);
    if (tb) selectTab(tb.id);
    if (ar.sid) { DT.closed.delete(ar.sid); DT.flashScene = ar.sid; buildDetailBody(); }
  }
}
function undoSig(dir) { return dir + hist.length + '/' + future.length + '/' + hist[hist.length - 1].n; }   // the step the next press would take, as this page counts them
function stepHistory(dir) {   // dir: 'undo' or 'redo'
  if (document.querySelector('dialog[open], #colPop')) {   // a window or pop-up holds parts of the story as they are now: undo would leave it editing a copy no longer in use (review 2026-12-09 mac/web #7)
    undoNote('Close the open window first, then ' + (dir === 'undo' ? 'undo' : 'redo') + '.'); return;
  }
  if (dir === 'undo') {
    if (hist.length < 2) {
      undoNote('Nothing to undo.');
      return;
    } clearTimeout(histTimer);
    pushHistory();
    if (hist.length < 2) {
      undoNote('Nothing to undo.');
      return;
    }
  } else if (!future.length) {
    undoNote('Nothing to redo.');
    return;
  }
  var from = snapDoc(dir === 'undo' ? hist[hist.length - 2] : hist[hist.length - 1]), to = snapDoc(dir === 'undo' ? hist[hist.length - 1] : future[future.length - 1]);
  var ch = histDescribe(from, to), desc = ch.length ? ch[0].desc + (ch.length > 1 ? ' (and ' + (ch.length - 1) + ' more change' + (ch.length > 2 ? 's' : '') + ')' : '') : 'a small change', sig = undoSig(dir);
  var hidden = ch.filter(function (c) { return !areaVisible(c.area); })[0];
  if (hidden && !(undoPend === sig)) {   // not on screen: show it first, apply on the next press
    var told = 'That ' + (dir === 'undo' ? 'undo' : 'redo') + ' would change something that was not on screen: “' + hidden.desc + '”. Now showing it. Press ' + (dir === 'undo' ? '⌘Z' : '⇧⌘Z') + ' again to ' + dir + ' it.';
    undoPend = sig; areaReveal(hidden.area, { note: told, undo: dir }); undoNote(told, true);
    return;
  }
  undoPend = null;
  if (dir === 'undo') { future.push(hist.pop()); restore(hist[hist.length - 1]); } else { var s2 = future.pop(); hist.push(s2); restore(s2); }
  undoNote((dir === 'undo' ? '↶ Undid: ' : '↷ Redid: ') + desc);
}
function undo() { stepHistory('undo'); }
function redo() { stepHistory('redo'); }
document.addEventListener('keydown', function (ev) {
  var t = ev.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  if (ev.key === 'Escape' && EXPLODED.size && !typing) { EXPLODED.clear(); render(); return; }
  if (ev.key === 'Escape' && S.armed && !typing) { arm(null); return; }
  if (!APP || typing || !(ev.metaKey || ev.ctrlKey) || ev.key.toLowerCase() !== 'z') return;
  ev.preventDefault(); if (ev.shiftKey) redo(); else undo();
});

