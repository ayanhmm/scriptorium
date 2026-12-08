/* ---------- each view has its own address in a browser: ?view=chart | scenes | connections | table | writing, so Back and Forward move between views ---------- */
var NAV = true, viewTimer = 0;   // NAV: the page is setting a view from the address (start, Back, Forward), which must not add a history entry
var VIEW_KEYS = { chart: 'chart', scenes: 'scenes', connections: 'rel', table: 'table', writing: 'write' };   // address value -> goView() name
function viewKey() { return WR ? 'writing' : S.rel ? 'connections' : S.board ? 'scenes' : S.table ? 'table' : 'chart'; }
function viewHref(k) { var u = new URL(location.href); u.searchParams.set('view', k); return u.pathname + u.search + u.hash; }
function viewOfAddress() { var v = new URLSearchParams(location.search).get('view'); return v && VIEW_KEYS.hasOwnProperty(v) ? v : 'chart'; }
// one change of view runs several steps: only where it ends up is recorded
function scheduleViewUrl() {
  if (!SERVER || NAV) return;
  clearTimeout(viewTimer);
  viewTimer = setTimeout(syncViewUrl, 0);
}
function syncViewUrl() {
  if (!SERVER || NAV) return;
  var k = viewKey();
  if (k !== new URLSearchParams(location.search).get('view')) {
    try { history.pushState({ tlView: k }, '', viewHref(k)); } catch (e) {}
  }
}
function applyViewAddress() {   // show the view the address names (the page just opened, or Back / Forward was pressed)
  var want = viewOfAddress(); NAV = true;
  try { goView(VIEW_KEYS[want]); } catch (e) {}
  NAV = false;
  // it could not be shown (no scenes to write, say): the address says what is really on screen
  var got = viewKey();
  if (got !== want) {
    try { history.replaceState({ tlView: got }, '', viewHref(got)); } catch (e) {}
  }
}
function goView(v) {   // one of the main views: chart, scenes board, relationships, table, writing
  if (v !== 'write' && WR) leaveWriting();
  if (v === 'chart') { if (S.board) setBoard(false); if (S.rel) setRel(false); if (S.table) setTable(false); }
  else if (v === 'scenes') { if (!S.board) setBoard(true); }
  else if (v === 'rel') { if (!S.rel) setRel(true); }
  else if (v === 'table') { if (!S.table) setTable(true); }
  else if (v === 'write') { if (!WR) enterWriting(); }
  updateViewBtn();
}
function openFileMenu(anchor) {   // in a browser there is no menu bar: the File menu lives here, grouped like the Mac app's (Export, Import, Compile and Autosave open to the side)
  var autos = [[0, 'Off'], [2, 'Every 2 Minutes'], [5, 'Every 5 Minutes'], [10, 'Every 10 Minutes']].map(function (a) {
    return [tick(AUTO.min === a[0]) + a[1], function () { setAutosave(a[0]); }];
  });
  var items = [['Review Unsaved Changes…', openReview],
    ['Autosave', autos],
    ['Rename Story…', renameStory],
    null,
    ['Export', [['Export a Copy…', exportCopy], ['Export a Viewable Application Copy…', exportViewable], ['Export Story Bible or Script…', openBible]]],
    ['Import', [['Import a Copy…', function () { $('#fileIn').click(); }], ['Import Agent Suggestions…', openSuggestions]]],
    ['Compile', [['Compile to Manuscript (Reading Order)…', function () { compileManuscript('read'); }], ['Compile to Manuscript (Chronological Order)…', function () { compileManuscript('chrono'); }]]]];
  openPop(anchor, 'File', function (pop) {
    items.forEach(function (it) {
      if (!it) { pop.appendChild(h('div', { 'class': 'msep', role: 'separator' })); return; }
      if (typeof it[1] === 'function') { pop.appendChild(menuItem(it[0], function () { closePop(); it[1](); })); return; }
      pop.appendChild(subMenuItem(it[0], it[1]));
    });
  }, false, true);
}
function subMenuItem(label, list) {   // a line of a dropdown menu that opens its own list to the side (on hover, click or the right arrow key)
  var shutT = 0, wrap = h('div', { 'class': 'msub' }), b = menuItem(label, function () { open(); }), panel = h('div', { 'class': 'msubp', role: 'menu', 'aria-label': label });
  b.classList.add('hassub');
  b.setAttribute('aria-haspopup', 'menu');
  b.setAttribute('aria-expanded', 'false');
  b.appendChild(h('span', { 'class': 'subarrow', text: '▸', 'aria-hidden': 'true' }));
  list.forEach(function (x) { panel.appendChild(menuItem(x[0], function () { closePop(); x[1](); })); });
  var open = function () {
    Array.prototype.forEach.call(document.querySelectorAll('#colPop .msubp.open'), function (o) {
      if (o !== panel) {
        o.classList.remove('open');
        o.previousSibling.setAttribute('aria-expanded', 'false');
      }
    });
    panel.classList.add('open'); b.setAttribute('aria-expanded', 'true');
    // touching the line, so the pointer can cross into it
    clearTimeout(shutT);
    var r = b.getBoundingClientRect(), w = panel.offsetWidth, hh = panel.offsetHeight, left = r.right - 2;
    if (left + w > innerWidth - 8) left = Math.max(8, r.left - w + 2);   // no room on the right: open to the left
    panel.style.left = left + 'px'; panel.style.top = Math.max(8, Math.min(r.top - 6, innerHeight - hh - 8)) + 'px';
  };
  var shut = function () { clearTimeout(shutT); panel.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); };
  // a moment's grace, for a pointer on its way into the list
  wrap.addEventListener('mouseenter', open);
  wrap.addEventListener('mouseleave', function () {
    clearTimeout(shutT);
    shutT = setTimeout(shut, 220);
  });
  b.addEventListener('keydown', function (ev) {
    if (ev.key === 'ArrowRight' || ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      open();
      var f = panel.querySelector('button');
      if (f) f.focus();
    }
  });
  panel.addEventListener('keydown', function (ev) { if (ev.key === 'ArrowLeft') { ev.preventDefault(); shut(); b.focus(); } });
  wrap.appendChild(b); wrap.appendChild(panel); return wrap;
}
function openToolsMenu(anchor) {   // the same tools as the editing bar, always at hand
  var items = [['＋ Add a chapter', function () { addMoment(); }], ['Chapters…', openMoments], ['Locations…', openPlaces], ['Storylines…', openPlotlines], ['Characters…', openChars], ['Belongings…', openWeapons], ['Groups…', openGroups], ['Columns…', openAllColumns]];
  openPop(anchor, 'Elements', function (pop) {
    items.forEach(function (it) {
      pop.appendChild(menuItem(it[0], function () {
        closePop();
        it[1]();
      }));
    });
  }, false, true);
}
function openViewMenu(anchor) {
  openPop(anchor, 'View', function (pop) {
    [['chart', 'Timeline Chart', ''], ['scenes', 'Scene Board', '⌘J'], ['rel', 'Connections', ''], ['table', 'Table View', '⌘T'], ['write', 'Writing Desk', '⌥⌘W']].forEach(function (v) {
      var on = viewName() === v[1];
      pop.appendChild(menuItem(tick(on) + v[1] + (v[2] ? '    ' + v[2] : ''), function () {
        closePop();
        goView(v[0]);
      }, { cur: on }));
    });
    pop.appendChild(h('div', { 'class': 'msep', role: 'separator' }));   // light or dark: also in the Mac app's View menu; a browser has only this one
    var cur = document.documentElement.getAttribute('data-theme') || 'system';
    pop.appendChild(subMenuItem('Appearance', [['system', 'Match System'], ['light', 'Light'], ['dark', 'Dark']].map(function (t) {
      return [tick(cur === t[0]) + t[1], function () { setTheme(t[0]); }];
    })));
  }, false, true);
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
function pinchZoom(host, o) {   // pinch (Safari's gesture events) and ctrl + scroll zoom an area: o.get() the zoom now, o.set(z, ev) sets it, o.pow and o.k how fast, o.when() whether it is on now
  var base = 1, wt = 0, on = o.when || function () { return true; };
  host.addEventListener('gesturestart', function (ev) { if (!on()) return; ev.preventDefault(); base = o.get(); }, { passive: false });
  host.addEventListener('gesturechange', function (ev) {
    if (!on()) return;
    ev.preventDefault();
    o.set(base * Math.pow(ev.scale, o.pow), ev);
  }, { passive: false });
  host.addEventListener('gestureend', function (ev) { if (!on()) return; ev.preventDefault(); persistPrefs(); }, { passive: false });
  host.addEventListener('wheel', function (ev) {
    if (!on() || !ev.ctrlKey) return;
    ev.preventDefault();
    o.set(o.get() * Math.exp(-ev.deltaY * o.k), ev);
    clearTimeout(wt);
    wt = setTimeout(persistPrefs, 200);
  }, { passive: false });
}
// a − / + button of a zoom control
function zoomBtn(txt, title, fn) {
  var b = h('button', { 'class': 'btn small', type: 'button', title: title, 'aria-label': title, text: txt });
  b.addEventListener('click', fn);
  return b;
}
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
function addPlotline(name) {
  name = (name || '').trim().slice(0, 60);
  if (!name) return null;
  var ex = D.plotlines.filter(function (x) { return x.name.toLowerCase() === name.toLowerCase(); })[0];
  if (ex) return ex;
  var pl = { id: newId('pl'), name: name, color: ARC_COLORS[D.plotlines.length % ARC_COLORS.length] }; D.plotlines.push(pl); touch({ now: true }); return pl;
}
function removePlotline(id) {
  var used = plotlineUses(id);
  var pl = plotOf(id);
  if (!pl || (used && !confirm('Remove the storyline “' + pl.name + '”? It is on ' + used + ' scene' + (used > 1 ? 's' : '') + '; they stay, just without it. (Undo brings it back.)'))) return false;
  D.plotlines = D.plotlines.filter(function (x) { return x.id !== id; });
  eachScene(function (sc) {
    if (sc.plotlines) {
      sc.plotlines = sc.plotlines.filter(function (x) { return x !== id; });
      if (!sc.plotlines.length) delete sc.plotlines;
    }
  });
  touch({ now: true }); return true;
}
function fillPlotlines() {
  var dlg = $('#dlgPlotlines'), sh = dlgShell(dlg, 'Storylines'), body = sh.body;
  body.appendChild(h('p', { 'class': 'muted', text: 'A storyline is a thread that runs through the story (“The main plot”, “A rivalry”…). Put a scene on one or several from the scene’s “＋ Storyline” button; the scenes board shows them as coloured edges and can show just one storyline.' }));
  var tb = h('table', { 'class': 'ed' }); tableHead(tb, ['Colour', 'Name', 'Description (shown when you hover the storyline)', '', 'Scenes', '']);
  var tbody = h('tbody');
  D.plotlines.forEach(function (pl, i) {
    var used = plotlineUses(pl.id);
    var col = h('input', { type: 'color', value: pl.color, 'aria-label': 'Colour of ' + pl.name }), nm = h('input', { type: 'text', value: pl.name, maxlength: 60, 'aria-label': 'Storyline name' });
    col.addEventListener('change', function () { pl.color = col.value.toLowerCase(); touch({ now: true }); });
    nm.addEventListener('change', function () {
      var v = nm.value.trim();
      if (!v) {
        nm.value = pl.name;
        return;
      } pl.name = v.slice(0, 60);
      touch({ now: true });
    });
    var del = removeBtn(function () { if (removePlotline(pl.id)) fillPlotlines(); });
    var dsc = h('input', { type: 'text', value: pl.desc || '', maxlength: 400, placeholder: 'What this storyline is about…', 'aria-label': 'Description of ' + pl.name, style: 'width:100%;min-width:180px' });
    dsc.addEventListener('change', function () {
      var v = dsc.value.trim();
      if (v) pl.desc = v.slice(0, 400);
      else delete pl.desc;
      touch({ now: true });
    });
    tbody.appendChild(h('tr', {}, [h('td', {}, [col]), h('td', {}, [nm]), h('td', {}, [dsc]), h('td', { style: 'white-space:nowrap' }, moveButtons(D.plotlines, i, fillPlotlines)), h('td', { 'class': 'muted', text: used ? String(used) : '' }), h('td', {}, [del])]));
  });
  tb.appendChild(tbody); body.appendChild(tb);
  if (!D.plotlines.length) body.appendChild(h('p', { 'class': 'muted', text: 'No storylines yet.' }));
  var nn = h('input', { type: 'text', placeholder: 'New storyline', maxlength: 60, 'aria-label': 'New storyline' }), nb = h('button', { 'class': 'btn', type: 'button', text: 'Add' });
  addRow(nn, nb, function () { if (addPlotline(nn.value)) fillPlotlines(); });
  body.appendChild(h('div', { 'class': 'addrow' }, [nn, nb])); sh.restore();
}
function openPlotlines() { if (!APP) return; fillPlotlines(); showDlg('#dlgPlotlines'); }
function startSceneDrag(ev, grip, sc, scenes, body) {   // drag a scene by its handle: a line shows where it will land
  if (ev.button !== 0) return; ev.preventDefault();
  var cards = Array.prototype.slice.call(body.querySelectorAll('.ncard.scene')), from = scenes.indexOf(sc), me = cards[from], line = h('div', { 'class': 'dropline' }), ins = from, moved = false, y0 = ev.clientY;
  try { grip.setPointerCapture(ev.pointerId); } catch (e) {}
  document.body.appendChild(line); line.hidden = true;
  var place = function (y) {
    var n = 0; cards.forEach(function (c) { var r = c.getBoundingClientRect(); if (r.top + r.height / 2 < y) n++; }); ins = n;
    var ref = cards[Math.min(n, cards.length - 1)].getBoundingClientRect(), top = n >= cards.length ? ref.bottom + 3 : ref.top - 5;
    line.style.left = ref.left + 'px'; line.style.width = ref.width + 'px'; line.style.top = top + 'px'; line.hidden = false;
  };
  var move = function (e) {
    if (!moved && Math.abs(e.clientY - y0) < 4) return;
    if (!moved) {
      moved = true;
      me.classList.add('dragging');
      document.body.style.cursor = 'grabbing';
    } place(e.clientY);
  };
  var end = function (e, cancel) {
    grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', cancelUp);
    try { grip.releasePointerCapture(ev.pointerId); } catch (x) {} line.remove(); document.body.style.cursor = ''; me.classList.remove('dragging');
    if (cancel || !moved) return; var to = ins > from ? ins - 1 : ins; if (to === from) return;
    scenes.splice(from, 1); scenes.splice(to, 0, sc); DT.flashScene = sc.id; touch(SCENEV ? {} : { noRender: true }); buildDetailBody();
  };
  var up = function (e) { end(e, false); }, cancelUp = function (e) { end(e, true); };
  grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', cancelUp);
}
function allFolds(kind, id) {   // every scene and side note of an entry: they start folded shut (opening one, jumping to it or writing in it opens it)
  var out = new Set(), e = D.details && D.details[kind + ':' + id]; if (!e) return out;
  entryScenes(e, function (sc, t) { out.add(sc.id); });
  (e.notes || []).forEach(function (n) { out.add(n.id); });
  return out;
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
function bodyPlot(body, tb, info) {
  var kind = DT.kind, id = DT.id, en = dEntry(kind, id, APP);
  if (!en) { body.appendChild(h('div', { 'class': 'muted', text: '(no plot written yet)' })); return; }
  var scenes = scenesOf(en, tb, APP), editing = APP && (DT.editPlot || !scenes.length), save = function () { touch({ noRender: true }); }, saveS = function () { touch(SCENEV ? {} : { noRender: true }); };
  var bar = h('div', { 'class': 'bar' });
  if (APP) {
    var tg = h('button', { 'class': 'btn small', type: 'button', text: editing && scenes.length ? 'Done' : 'Edit scenes' });
    if (!scenes.length) tg.hidden = true;
    tg.addEventListener('click', function () { DT.editPlot = !DT.editPlot; buildDetailBody(); }); bar.appendChild(tg);
    var add = h('button', { 'class': 'btn small', type: 'button', text: '＋ Add a scene' });
    add.addEventListener('click', function () {
      if (!roomForScene(scenes)) return;
      var sid = nextId(scenes, 's');
      scenes.push({ id: sid, title: 'Scene ' + (scenes.length + 1), text: '', t: newSceneTime(id, scenes.length) });
      DT.editPlot = true;
      DT.focusScene = sid;
      saveS();
      buildDetailBody();
    });
    bar.appendChild(add);
  }
  if (scenes.length > 1) {
    var allClosed = scenes.every(function (s) { return DT.closed.has(s.id); }), co = h('button', { 'class': 'btn small', type: 'button', text: allClosed ? 'Open all' : 'Close all' });
    co.addEventListener('click', function () {
      if (allClosed) DT.closed.clear();
      else scenes.forEach(function (s) { DT.closed.add(s.id); });
      buildDetailBody();
    });
    bar.appendChild(co);
  }
  body.appendChild(bar);
  if (!scenes.length) body.appendChild(h('div', { 'class': 'muted', text: 'No scenes yet. A plot is a list of scenes, each with its own heading that you can fold away. Press “＋ Add a scene” to start.' }));
  scenes.forEach(function (sc, i) {
    var closed = DT.closed.has(sc.id), card = h('div', { 'class': 'ncard scene' + (WR && WR.sid === sc.id ? ' wr' : ''), 'data-sid': sc.id }), head = h('div', { 'class': 'nh scenehead' });
    var tgl = h('button', { 'class': 'btn small', type: 'button', 'aria-expanded': closed ? 'false' : 'true', 'aria-label': (closed ? 'Open ' : 'Fold ') + (sc.title || 'scene ' + (i + 1)), text: closed ? '▸' : '▾' });
    if (APP && scenes.length > 1) {   // drag this handle to move the scene up or down
      var grip = h('span', { 'class': 'sgrip', role: 'button', 'aria-label': 'Drag to reorder the scene', title: 'Drag to move this scene', text: '⋮⋮' });
      grip.addEventListener('pointerdown', function (ev) { startSceneDrag(ev, grip, sc, scenes, body); }); head.appendChild(grip);
    }
    tgl.addEventListener('click', function () {
      if (DT.closed.has(sc.id)) DT.closed.delete(sc.id);
      else DT.closed.add(sc.id);
      buildDetailBody();
    });
    head.appendChild(tgl);
    if (editing) {
      var ti = h('input', { type: 'text', value: sc.title, maxlength: 120, placeholder: 'Scene ' + (i + 1) + ' heading', 'aria-label': 'Scene heading', style: 'flex:1;min-width:0;font-weight:600' });
      ti.addEventListener('input', function () {
        sc.title = ti.value;
        saveS();
      });
      head.appendChild(ti);
      var up = h('button', { 'class': 'btn small', type: 'button', text: '▲', 'aria-label': 'Move up' }), dn = h('button', { 'class': 'btn small', type: 'button', text: '▼', 'aria-label': 'Move down' }), rm = crossBtn('Remove this scene');
      up.addEventListener('click', function () {
        if (swap(scenes, i, i - 1)) {
          saveS();
          buildDetailBody();
        }
      });
      dn.addEventListener('click', function () {
        if (swap(scenes, i, i + 1)) {
          saveS();
          buildDetailBody();
        }
      });
      rm.addEventListener('click', function () {
        if (sc.text.trim() && !confirm('Remove the scene “' + (sc.title || 'untitled') + '” and its text? (Undo brings it back.)')) return;
        (D.links || []).forEach(function (l) {
          ['a', 'b'].forEach(function (k) { if (l[k].m === id && l[k].s === sc.id) delete l[k].s; });
        });
        scenes.splice(i, 1);
        saveS();
        buildDetailBody();
      });
      head.appendChild(up); head.appendChild(dn); head.appendChild(rm);
    } else {
      var hd = h('strong', { style: 'flex:1;cursor:pointer;color:var(--text-primary);font-size:13.5px', text: sc.title || 'Scene ' + (i + 1) });
      hd.addEventListener('click', function (ev) {
        if (ev.detail >= 2) return;
        tgl.click();
      });
      if (APP) {
        hd.title = 'Double-click to rename or edit the scene';
        hd.addEventListener('dblclick', function () {
          DT.editPlot = true;
          DT.closed.delete(sc.id);
          DT.focusScene = sc.id;
          buildDetailBody();
        });
      } head.appendChild(hd);
    }
    card.addEventListener('mousedown', function () {
      DT.lastScene = sc.id;
      DT.lastSceneMid = id;
    });
    card.addEventListener('focusin', function () {
      DT.lastScene = sc.id;
      DT.lastSceneMid = id;
    });
    card.appendChild(head); { var edge = statusEdge(sc); if (edge) card.style.borderLeftColor = edge; }
    if (!editing) { var sub = sceneSub(sc); if (sub) card.appendChild(sub); }
    if (!closed) { var smeta = sceneMeta(sc, id, scenes, editing); if (smeta) card.appendChild(smeta); }
    if (!closed) {
      if (editing) richEditor(card, en, function () { return sc.text; }, function (v) {
        sc.text = v;
        save();
      }, { placeholder: 'What happens in this scene…', label: 'Scene text', links: true, sid: sc.id, mid: id, small: true, dialog: true });
      else {
        var rb = h('div', { 'class': 'rich' });
        richInto(rb, sc.text || '(empty scene)', en.notes, goNote, markOf(en));
        card.appendChild(rb);
        if (APP) {
          rb.title = 'Double-click to edit this scene';
          rb.addEventListener('dblclick', function (ev) {
        var dnR = ev.target.closest && ev.target.closest('.dn');
        if (dnR) return;   // the speaker of a line can be changed only while editing the scene
        if (ev.target.closest && ev.target.closest('a')) return; DT.editPlot = true; DT.focusEditor = sc.id; buildDetailBody();
      }); } }
    }
    body.appendChild(card);
  });
  if (DT.focusEditor) { var fe = body.querySelector('[data-sid="' + DT.focusEditor + '"] .rte'); DT.focusEditor = null; if (fe) caretEnd(fe); }
  if (DT.focusScene) {
    var fc = body.querySelector('[data-sid="' + DT.focusScene + '"]');
    DT.focusScene = null;
    if (fc) {
      var fi = fc.querySelector('input[type=text]');
      if (fi) {
        fi.focus();
        fi.select();
      }
    }
  }
  if (DT.flashAnchor) {
    var fa = body.querySelector('.flink[data-f="' + DT.flashAnchor + '"]');
    DT.flashAnchor = null;
    if (fa) {
      fa.classList.add('flash');
      fa.scrollIntoView({ block: 'center' });
      setTimeout(function () { fa.classList.remove('flash'); }, 1800);
    }
  }
  if (DT.flashScene) {
    var sc2 = body.querySelector('[data-sid="' + DT.flashScene + '"]');
    DT.flashScene = null;
    if (sc2) {
      sc2.classList.add('flash');
      sc2.scrollIntoView({ block: 'nearest' });
      setTimeout(function () { sc2.classList.remove('flash'); }, 1600);
    }
  }
}
