/* ---------- the writing desk add-on: one scene (or the entire script), everything else out of the way (web-java/user-additional-features/writing-desk/; the server puts this into the page's script) ---------- */
function wrUpdate() {
  var bar = $('#writeBar');
  if (!WR || !bar) return;
  var sc = scenesOfChapter(WR.mid).filter(function (x) { return x.id === WR.sid; })[0];
  if (!sc) return;
  var wel = $('#wrWords');
  if (!wel) return;
  var n = wordCount(sc.text), txt = n + ' word' + (n === 1 ? '' : 's');
  if (WR.all) {   // the whole script's words are counted again only after an edit or a text arriving, not twice a second (review 2026-12-09 mac/web #35)
    var key = editSeq + ':' + Object.keys(BODY_LOADED).filter(function (k) { return BODY_LOADED[k]; }).length;
    if (WR_TOTAL.key !== key) { var tot = 0; flatScenes().forEach(function (f) { tot += wordCount(f.sc.text); }); WR_TOTAL = { key: key, n: tot }; }
    txt += ' here · ' + WR_TOTAL.n + ' in the script';
  } wel.textContent = txt;
}
function openWrJump(anchor) {   // every chapter as a section that opens to show its scenes (all closed at first); choosing a scene goes there
  openPop(anchor, 'Jump to', function (pop) {
    pop.classList.add('wrjump');
    CH.forEach(function (m, ci) {
      var l = scenesOfChapter(m.id), here = WR && WR.mid === m.id;
      var head = h('button', { 'class': 'mi wjh' + (here ? ' cur' : ''), type: 'button', 'aria-expanded': 'false', 'data-m': m.id }, [h('span', { 'class': 'wjarrow', text: '▸', 'aria-hidden': 'true' }), h('span', { 'class': 'wjt', text: chapTitle(ci, m) }), h('span', { 'class': 'wjn', text: l.length ? String(l.length) : '' })]);
      var list = h('div', { 'class': 'wjl', role: 'group', hidden: 'hidden' });
      if (!l.length) list.appendChild(h('div', { 'class': 'mi wje muted', text: '(no scenes yet)' }));
      l.forEach(function (sc, si) {
        var on = here && WR.sid === sc.id;
        var b = menuItem(tick(on) + (sc.title || 'Scene ' + (si + 1)), function () {
          closePop();
          if (!WR) return;
          blurActive();
          enterWriting(m.id, sc.id);
        }, { cur: on });
        b.setAttribute('data-v', m.id + '|' + sc.id); list.appendChild(b);
      });
      head.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
      head.addEventListener('click', function () {
        var open = list.hidden;
        list.hidden = !open;
        head.setAttribute('aria-expanded', String(open));
        head.querySelector('.wjarrow').textContent = open ? '▾' : '▸';
      });
      pop.appendChild(head); pop.appendChild(list);
    });
  }, false, true);
}
function buildSceneBar() {   // writing mode: the scene's settings (status, place, storylines, chronological order, snapshots, links) in a panel of their own
  var bar = $('#sceneBar'); if (!bar) return; bar.replaceChildren(); if (!WR) return;
  var l = scenesOfChapter(WR.mid), sc = l.filter(function (x) { return x.id === WR.sid; })[0]; if (!sc) return;
  var ci = CIDX[WR.mid], row = sceneMeta(sc, WR.mid, l, true, function () { buildSceneBar(); wrRefreshSub(); });
  var where = h('div', { 'class': 'smeta', style: 'margin-bottom:14px' });
  [[ARCI, 0, 'Arc'], [SUBI, 1, 'Sub-arc']].forEach(function (lr) {
    var g = lr[0].filter(function (x) { return ci >= x.a && ci <= x.b; })[0]; if (!g) return;
    var f = h('div', { 'class': 'sfield' }), v = h('div', { 'class': 'sfv', style: 'display:block' });
    f.appendChild(h('div', { 'class': 'sflab', text: lr[2] }));
    v.appendChild(h('div', { style: 'font-weight:600', text: spanLabel(lr[1], g, lr[0].indexOf(g)) + '  ·  chapters ' + (g.a + 1) + (g.b > g.a ? '–' + (g.b + 1) : '') }));
    if (g.desc) v.appendChild(h('div', { 'class': 'muted', style: 'font-size:12px;margin-top:3px;white-space:pre-wrap', text: g.desc }));
    f.appendChild(v);
    where.appendChild(f);
  });
  var wf = h('div', { 'class': 'sfield' }), wv = h('div', { 'class': 'sfv', style: 'display:block' });
  wf.appendChild(h('div', { 'class': 'sflab', text: 'Words' }));
  wv.appendChild(h('span', { id: 'wrWords' }));
  wf.appendChild(wv);
  where.insertBefore(wf, where.firstChild);
  bar.appendChild(where);
  if (row) bar.appendChild(row);
  wrUpdate();
}
var WSIDE = null, WHIST = [], WFWD = [], wrFree = false;   // writing mode's right-hand tab: { tab: 'notes' | 'fs' | 'appears' | 'entity', arg, arg0 }; WHIST: where Back goes; wrFree: the writing mode itself may switch the main panel
function openWrSide(tab, arg, noPush) {
  if (!WR) return;
  var cur = WSIDE;
  if (!noPush) WFWD = [];
  if (cur && !noPush && !(cur.tab === tab && JSON.stringify(cur.arg0 || null) === JSON.stringify(arg || null))) WHIST.push({ tab: cur.tab, arg: cur.arg0 });
  WSIDE = { tab: tab, arg: arg || null, arg0: arg || null }; buildWrSide();
  var sb = $('#wrSideBody'); var fl = sb && sb.querySelector('.flash'); if (fl && fl.scrollIntoView) fl.scrollIntoView({ block: 'nearest' });
}
function wrBack() { var p = WHIST.pop(); if (!p) return; if (WSIDE) WFWD.push({ tab: WSIDE.tab, arg: WSIDE.arg0 }); openWrSide(p.tab, p.arg, true); }
function wrForward() { var n = WFWD.pop(); if (!n) return; if (WSIDE) WHIST.push({ tab: WSIDE.tab, arg: WSIDE.arg0 }); openWrSide(n.tab, n.arg, true); }
function wrOpenOther(kind, id) {   // something that would open elsewhere (a character, a chapter…) opens in the side tab instead
  if (kind === 'episode' && id === WR.mid) return; openWrSide('entity', { k: kind, id: id });
}
function buildWrSide() {
  var sd = $('#wrSide'); if (!sd) return; if (!WR || !WSIDE) { sd.hidden = true; return; }
  sd.hidden = false;
  var tabsEl = $('#wrSideTabs'), body = $('#wrSideBody'), info = dInfo();
  tabsEl.replaceChildren();
  body.replaceChildren();
  $('#wrSideBack').disabled = !WHIST.length;
  $('#wrSideFwd').disabled = !WFWD.length;
  if (!info) return;
  var kinds = [['notes', 'notes', 'Side notes'], ['fs', 'foreshadow', 'Callbacks'], ['appears', 'appearances', 'Appearances']];
  kinds.forEach(function (k) {
    var tb = tabsFor('episode').filter(function (x) { return x.type === k[1]; })[0];
    if (!tb) return;
    var b = h('button', { type: 'button', role: 'tab', 'class': WSIDE.tab === k[0] ? 'on' : '', text: tb.label || k[2] });
    b.addEventListener('click', function () { openWrSide(k[0]); });
    tabsEl.appendChild(b);
  });
  if (WSIDE.tab === 'entity') { var eb = h('button', { type: 'button', role: 'tab', 'class': 'on', text: 'Info' }); tabsEl.appendChild(eb); }
  $('#wrSideTitle').textContent = 'Notes and links · ' + (CH[CIDX[WR.mid]].title || 'Chapter');
  if (WSIDE.tab === 'entity') { wrEntity(body, WSIDE.arg0); return; }
  var type = WSIDE.tab === 'notes' ? 'notes' : WSIDE.tab === 'fs' ? 'foreshadow' : 'appearances', tb = tabsFor('episode').filter(function (x) { return x.type === type; })[0];
  if (!tb) { body.appendChild(h('div', { 'class': 'muted', text: 'This panel has no such column (Columns… in the chapter details).' })); return; }
  if (WSIDE.tab === 'notes') {
    DT.flash = WSIDE.arg || null;
    bodyNotes(body, tb, info);
  } else if (WSIDE.tab === 'fs') {
    DT.flashLink = WSIDE.arg || null;
    bodyForeshadow(body, tb, info);
  } else bodyAppears(body, tb, info);
  WSIDE.arg = null;
}
function wrEntity(body, ent) {   // a name clicked in the text: what the story says about it, with a way to open its full details
  if (!ent) return;
  var inf = ent.k === 'episode' ? (CIDX[ent.id] !== undefined ? { name: chapName(CIDX[ent.id]), icon: null } : null) : appearInfo(ent.k, ent.id);
  if (!inf) {
    body.appendChild(h('div', { 'class': 'muted', text: 'That no longer exists.' }));
    return;
  }
  var top = h('div', { style: 'display:flex;gap:8px;align-items:center;margin-bottom:8px' });
  if (inf.icon) top.appendChild(inf.icon);
  top.appendChild(h('strong', { style: 'font-size:16px', text: inf.name }));
  body.appendChild(top);
  var rec = ent.k === 'char' || ent.k === 'weapon' ? aliasRec(ent.k, ent.id) : null, sub = ent.k === 'char' && ENT.get(ent.id) ? [GBY[ENT.get(ent.id).group] ? GBY[ENT.get(ent.id).group].label : '', rec && rec.role || ''].filter(Boolean).join(' · ') : (ent.k === 'weapon' ? 'Belonging' + (WEP.get(ent.id) && WEP.get(ent.id).group && GBY[WEP.get(ent.id).group] ? ' · ' + GBY[WEP.get(ent.id).group].label : '') : (ent.k === 'place' ? 'Location' : ''));
  if (sub) body.appendChild(h('div', { 'class': 'muted', style: 'margin:-4px 0 8px;font-size:12px', text: sub }));
  if (rec && (rec.aliases || []).length) body.appendChild(h('div', {
    'class': 'muted', style: 'margin-bottom:8px;font-size:12px', text: 'Also called: ' + rec.aliases.map(function (a) { return a.name; }).join(', ')
  }));
  var en = D.details && D.details[ent.k + ':' + ent.id], pt = tabsFor(ent.k).filter(function (x) { return x.id === 'premise'; })[0], txt = pt && en && en.text ? en.text[pt.id] : '';
  if (txt && txt.trim()) {
    var rv = h('div', { 'class': 'rich' });
    markupInto(rv, txt, { plain: true });
    body.appendChild(rv);
  } else body.appendChild(h('div', { 'class': 'muted', text: unread(ent.k + ':' + ent.id) ? 'Premise not read yet: open it to read it.' : 'No premise written yet.' }));
  var ch = ent.k === 'episode' ? [] : chaptersOf(ent.k, ent.id);
  if (ch.length) body.appendChild(h('div', {
    'class': 'muted', style: 'margin-top:10px;font-size:12px', text: 'Appears in: ' + ch.map(function (c) { return chapName(c.i); }).join(' · ')
  }));
}
function enterWriting(mid, sid, force) {
  if (S.wrAll && anyUnloaded()) {
    if (failedUnread().length) { toast('Part of the story could not be read, so the entire script cannot be shown. Try again in a moment, or turn off Show entire script.'); return; }
    loadAll().then(function () { enterWriting(mid, sid, force); });
    return;
  }
  var wk = 'episode:' + (mid || (DT.kind === 'episode' ? DT.id : ''));
  if (mid && unread(wk)) {
    if (readFailed(wk)) return;
    loadPieces([wk], true).then(function () { enterWriting(mid, sid, force); });
    return;
  }
  if (!APP) return; var pt = planTab(); if (!pt) { toast('Chapters have no Plot column, so there are no scenes to write.'); return; }
  if (!mid) {   // the chapter that is open (the scene you last worked in there, else its first); with nothing open, the first scene of the story
    mid = DT.kind === 'episode' ? DT.id : null;
    if (mid && !sid && DT.lastScene && DT.lastSceneMid === mid && scenesOfChapter(mid).some(function (x) { return x.id === DT.lastScene; })) sid = DT.lastScene;
    if (!mid || (!sid && !scenesOfChapter(mid).length)) { var f = flatScenes()[0]; if (f) { mid = f.mid; sid = f.sc.id; } }
  }
  if (!mid) { toast('Add a scene to a chapter first.'); return; }
  var l = scenesOfChapter(mid); if (!sid) sid = l[0] && l[0].id; if (!sid) { toast('This chapter has no scenes yet. Add one in its Plot tab first.'); return; }
  // the whole script is already on the page: just go to that scene
  if (WR && WR.all && S.wrAll && !force) {
    var cd = $('#dBody').querySelector('[data-sid="' + sid + '"][data-mid="' + mid + '"]');
    if (cd) {
      wrFocus(mid, sid, true);
      return;
    }
  }
  if (S.rel) setRel(false); if (S.board) setBoard(false); if (S.table) setTable(false); closePop();
  if (!(WR && WR.all && S.wrAll)) WRE = null;
  WR = { mid: mid, sid: sid, all: !!S.wrAll };
  document.body.classList.add('writing');
  wrFree = true;
  openDetail('episode', mid);
  selectTab(pt.id);
  wrFree = false;
  DT.editPlot = true;
  DT.closed.delete(sid);
  DT.focusEditor = sid;
  buildDetailBody();
  applyWrZoom(); wrLabels(); $('#wrOrder').value = S.story ? 'chrono' : 'read'; $('#wrAll').checked = !!S.wrAll;
  buildSceneBar(); updateViewBtn(); clearInterval(wrTimer); wrTimer = setInterval(wrUpdate, 500); wrUpdate();
}
function wrLabels() {   // the chapter and scene named at the top of the writing bar
  var l = scenesOfChapter(WR.mid), ci = CIDX[WR.mid], sc = l.filter(function (x) { return x.id === WR.sid; })[0];
  $('#wrChap').textContent = chapTitle(ci, CH[ci]); $('#wrScene').textContent = (sc && sc.title) || 'Scene ' + (l.indexOf(sc) + 1);
}
function wrFocus(mid, sid, scroll) {   // whole-script mode: the scene being written changes without rebuilding the page, so the caret stays where it is
  if (!WR) return; if (scroll && WRE && WRE !== mid + '|' + sid) setScriptEdit(null);
  var moved = WR.mid !== mid || WR.sid !== sid; WR.mid = mid; WR.sid = sid; DT.kind = 'episode'; DT.id = mid; DT.lastScene = sid; DT.lastSceneMid = mid;
  var body = $('#dBody'); body.querySelectorAll('.ncard.wr.cur').forEach(function (c) { c.classList.remove('cur'); });
  var card = body.querySelector('[data-sid="' + sid + '"][data-mid="' + mid + '"]'); if (card) card.classList.add('cur');
  wrLabels(); wrUpdate();
  if (moved) { buildSceneBar(); if (WSIDE) buildWrSide(); }
  if (scroll && card) { wrUnfold(mid, sid); wrScrollTo(card); var fe = card.querySelector('.rte'); if (fe) caretEnd(fe); }
}
function wrZ() { return S.wrZoom || 1; }
function applyWrZoom() { $('#dBody').style.setProperty('--wrz', String(wrZ())); var l = $('#wrZoomLbl'); if (l) l.textContent = Math.round(wrZ() * 100) + '%'; }
function wrZoomTo(z, cy) {   // text size of the writing desk (pinch, ⌘+ ⌘−, or the buttons), keeping the line under the fingers in place
  var body = $('#dBody'), z0 = wrZ(), r = body.getBoundingClientRect(), py = cy === undefined ? r.height / 2 : cy - r.top, uy = (body.scrollTop + py) / z0;
  S.wrZoom = clamp(z, 0.6, 2.6); applyWrZoom(); body.scrollTop = uy * wrZ() - py;
}
function wrZoomBy(f) { wrZoomTo(wrZ() * f); persistPrefs(); }
function leaveWriting() {
  if (!WR) return;
  WRE = null;
  clearInterval(wrTimer);
  var w = WR;
  WR = null;
  WSIDE = null;
  WHIST = [];
  WFWD = [];
  buildWrSide();
  document.body.classList.remove('writing');
  buildSceneBar();
  updateViewBtn();
  blurActive();
  DT.flashScene = w.sid;
  buildDetailBody();
  derive();
  renderAll();
}
function writingStep(dir) {   // the next / previous scene, in reading order or in chronological order
  var fl = orderedScenes();
  var i = fl.findIndex(function (f) { return f.mid === WR.mid && f.sc.id === WR.sid; }), t = fl[i + dir];
  if (!t) {
    toast(dir > 0 ? 'That is the last scene' + (S.story ? ' in chronological order.' : '.') : 'That is the first scene' + (S.story ? ' in chronological order.' : '.'));
    return;
  }
  blurActive(); enterWriting(t.mid, t.sc.id);
}
var WRC = { c: new Set(), s: new Set(), init: false };   // whole script: the chapters (by id) and scenes ('mid|sid') that are folded shut; init: everything starts folded the first time
function wrScrollTo(card) {
  var cb = card.parentElement, tg = cb && cb.classList.contains('wrChapBody') && cb.firstElementChild === card ? cb.previousElementSibling : card;
  tg.scrollIntoView({ block: 'start' });
}
function wrRefreshSub() {   // whole script: the location and storylines shown under a scene's heading follow the Scene settings
  if (!WR || !WR.all) return; var card = $('#dBody').querySelector('[data-mid="' + WR.mid + '"][data-sid="' + WR.sid + '"]'); if (!card) return;
  var old = card.querySelector('.ssub');
  if (old) old.remove();
  var sc = scenesOfChapter(WR.mid).filter(function (x) { return x.id === WR.sid; })[0], nb = sc && sceneSub(sc), hd = card.querySelector('.scenehead');
  if (nb && hd) hd.after(nb);
}
function wrApplyFolds() {
  var body = $('#dBody');
  body.querySelectorAll('.wrChap').forEach(function (c) {
    var cl = WRC.c.has(c.getAttribute('data-mid'));
    c.classList.toggle('closed', cl);
    var b = c.querySelector('.wrChapHead .wrTog');
    if (b) {
      b.textContent = cl ? '▸' : '▾';
      b.setAttribute('aria-expanded', cl ? 'false' : 'true');
    }
  });
  body.querySelectorAll('.ncard.wr').forEach(function (c) {
    var k = c.getAttribute('data-mid') + '|' + c.getAttribute('data-sid'), f = WRC.s.has(k);
    c.classList.toggle('folded', f);
    var b = c.querySelector('.scenehead .wrTog');
    if (b) {
      b.textContent = f ? '▸' : '▾';
      b.setAttribute('aria-expanded', f ? 'false' : 'true');
    }
  });
}
function wrUnfold(mid, sid) { var ch = WRC.c.delete(mid), sh = WRC.s.delete(mid + '|' + sid); if (ch || sh) wrApplyFolds(); }
var WRE = null;   // whole-script mode: the scene being edited as 'mid|sid'; null = everything is in reading mode (the default)
function scriptFlat() {
  return orderedScenes().filter(function (f) { return scenesOfChapter(f.mid).indexOf(f.sc) >= 0; });
}
function scriptCard(f) {   // one scene of the whole script: read-only text with its heading, or (for the one being edited) a writing box
  var sc = f.sc, mid = f.mid, key = mid + '|' + sc.id, editing = WRE === key, en = dEntry('episode', mid, true), saveS = function () { touch(SCENEV ? {} : { noRender: true }); }, save = function () { touch({ noRender: true }); };
  var card = h('div', { 'class': 'ncard scene wr' + (WR.sid === sc.id && WR.mid === mid ? ' cur' : '') + (editing ? ' editing' : ''), 'data-sid': sc.id, 'data-mid': mid }), head = h('div', { 'class': 'nh scenehead' }), folded = WRC.s.has(key);
  if (folded) card.classList.add('folded');
  var tg = h('button', { 'class': 'btn small wrTog', type: 'button', 'aria-expanded': folded ? 'false' : 'true', 'aria-label': 'Fold or open this scene', text: folded ? '▸' : '▾' });
  var toggleScene = function () { if (WRC.s.has(key)) WRC.s.delete(key); else { if (WRE === key) setScriptEdit(null); WRC.s.add(key); } wrApplyFolds(); };
  tg.addEventListener('click', toggleScene); head.appendChild(tg);
  if (editing) {
    var ti = h('input', { type: 'text', value: sc.title, maxlength: 120, placeholder: 'Scene ' + (f.si + 1) + ' heading', 'aria-label': 'Scene heading', style: 'flex:1;min-width:0;font-weight:600' });
    ti.addEventListener('input', function () { sc.title = ti.value; saveS(); if (WR.sid === sc.id && WR.mid === mid) wrLabels(); }); head.appendChild(ti);
  } else {
    var wt2 = h('strong', { 'class': 'wrTitle', text: sc.title || 'Scene ' + (f.si + 1), title: 'Click to fold or open this scene' });
    wt2.addEventListener('click', toggleScene);
    head.appendChild(wt2);
  }
  var eb = h('button', { 'class': 'btn small wrEd', type: 'button', text: editing ? 'Done' : '✎ Edit', title: editing ? 'Back to reading this scene' : 'Edit this scene (or double-click its text)' });
  eb.addEventListener('click', function () { setScriptEdit(editing ? null : key); }); head.appendChild(eb); card.appendChild(head);
  { var sb = sceneSub(sc); if (sb) card.appendChild(sb); }
  var enter = function () { if (WR && (WR.mid !== mid || WR.sid !== sc.id)) wrFocus(mid, sc.id, false); };
  card.addEventListener('mousedown', enter); card.addEventListener('focusin', enter);
  if (editing) richEditor(card, en, function () { return sc.text; }, function (v) {
    sc.text = v;
    save();
  }, { placeholder: 'What happens in this scene…', label: 'Scene text', links: true, sid: sc.id, mid: mid, small: true, dialog: true });
  else {
    var rb = h('div', { 'class': 'rich' }); richInto(rb, sc.text || '(empty scene)', en.notes, goNote, markOf(en)); card.appendChild(rb);
    rb.title = 'Double-click to edit this scene';
    rb.addEventListener('dblclick', function (ev) {
      if (ev.target.closest && (ev.target.closest('a') || ev.target.closest('.dn'))) return;
      setScriptEdit(key, true);
    });
  }
  return card;
}
function setScriptEdit(key, atEnd) {   // switch which scene is being edited, swapping only the cards that change so the page keeps its place
  if (!WR || !WR.all || WRE === key) return; var prev = WRE, body = $('#dBody'), top = body.scrollTop;
  if (RTE_ACTIVE && RTE_ACTIVE.commit) RTE_ACTIVE.commit();
  WRE = key; if (key) { var kp = key.split('|'); WRC.s.delete(key); WRC.c.delete(kp[0]); }
  [prev, key].forEach(function (k) {
    if (!k) return;
    var pr = k.split('|'), old = body.querySelector('[data-mid="' + pr[0] + '"][data-sid="' + pr[1] + '"]'), f = scriptFlat().filter(function (x) { return x.mid === pr[0] && x.sc.id === pr[1]; })[0];
    if (!old || !f) return;
    var nc = scriptCard(f); old.replaceWith(nc);
  });
  EDITORS = EDITORS.filter(function (x) { if (document.body.contains(x.ed)) return true; x.dispose(); return false; });
  wrApplyFolds(); body.scrollTop = top;
  if (key) {
    var pk = key.split('|');
    wrFocus(pk[0], pk[1], false);
    var c = body.querySelector('[data-mid="' + pk[0] + '"][data-sid="' + pk[1] + '"] .rte');
    if (c) caretEnd(c);
  }
}
function bodyScriptAll(body, tb) {   // the writing desk with "Show entire script" on: every scene of the story on one page, in reading mode until you edit one
  var fl = scriptFlat();
  if (!fl.length) {
    body.appendChild(h('div', { 'class': 'muted', text: 'There are no scenes yet. Add one in a chapter’s Plot tab.' }));
    return;
  }
  var bar = h('div', { 'class': 'wrAllBar' }), ca = h('button', { 'class': 'btn small', type: 'button', text: 'Close all', title: 'Fold every chapter and scene shut' }), oa = h('button', { 'class': 'btn small', type: 'button', text: 'Open all', title: 'Open every chapter and scene' });
  ca.addEventListener('click', function () {
    if (WRE) setScriptEdit(null);
    fl.forEach(function (f) {
      WRC.c.add(f.mid);
      WRC.s.add(f.mid + '|' + f.sc.id);
    });
    wrApplyFolds();
  });
  oa.addEventListener('click', function () { WRC.c.clear(); WRC.s.clear(); wrApplyFolds(); });
  bar.appendChild(ca); bar.appendChild(oa); body.appendChild(bar);
  var lastM = null, grp = null, gb = null;
  fl.forEach(function (f) {
    if (f.mid !== lastM) {
      lastM = f.mid; grp = h('div', { 'class': 'wrChap', 'data-mid': f.mid }); gb = h('div', { 'class': 'wrChapBody' });
      var hd = h('div', { 'class': 'wrChapHead', title: 'Click to fold or open this chapter' }), ct = h('button', { 'class': 'btn small wrTog', type: 'button', 'aria-label': 'Fold or open this chapter', text: '▾' });
      hd.appendChild(ct); hd.appendChild(h('span', { text: chapTitle(f.ci, CH[f.ci]) }));
      hd.addEventListener('click', function () {
        var m = f.mid;
        if (WRC.c.has(m)) WRC.c.delete(m);
        else {
          if (WRE && WRE.split('|')[0] === m) setScriptEdit(null);
          WRC.c.add(m);
        } wrApplyFolds();
      });
      grp.appendChild(hd); grp.appendChild(gb); body.appendChild(grp);
    }
    gb.appendChild(scriptCard(f));
  });
  var curKey = WR.mid + '|' + WR.sid;
  // the first time: every chapter and scene folded shut
  if (!WRC.init) {
    WRC.init = true;
    WRC.cur = curKey;
    fl.forEach(function (f) {
      WRC.c.add(f.mid);
      WRC.s.add(f.mid + '|' + f.sc.id);
    });
    wrApplyFolds();
  }
  // moving to another scene (jump, ◀ ▶) opens it; a rebuild keeps the folds as they were
  else {
    if (WRC.cur !== curKey) {
      WRC.cur = curKey;
      WRC.c.delete(WR.mid);
      WRC.s.delete(curKey);
    } wrApplyFolds();
  }
  var cur = body.querySelector('[data-sid="' + WR.sid + '"][data-mid="' + WR.mid + '"]');
  if (cur) { wrScrollTo(cur); if (WRE && DT.focusEditor) { var fe = cur.querySelector('.rte'); if (fe) caretEnd(fe); } }
  DT.focusEditor = null;
}

// the writing desk's own buttons and keys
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
