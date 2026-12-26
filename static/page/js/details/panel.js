/* ---------- the details panel: descriptions, plot, side notes, pictures ---------- */
var DT = { ageOpen: {}, kind: null, id: null, tab: null, editPlot: false, flash: null, readTab: null, editTab: null, closed: new Set(), flashScene: null, focusScene: null };
function dKey(kind, id) { return kind + ':' + id; }
function tabsFor(kind) { return (D.tabs && D.tabs[kind]) || DEFAULT_TABS[kind]; }
function dEntry(kind, id, create) {
  if (!D.details) D.details = {};
  var k = dKey(kind, id), en = D.details[k];
  if (!en && create) en = D.details[k] = { text: {}, notes: [], images: [], scenes: {}, appears: [] };
  if (en && !en.scenes) en.scenes = {};
  if (en && !en.appears) en.appears = [];
  return en || null;
}
function moveDetails(kind, a, b) {
  if (kind === 'weapon') D.entities.forEach(function (e) {
    (e.arms || []).forEach(function (x) { if (x.w === a) x.w = b; });
  });
  Object.keys(D.details || {}).forEach(function (k2) { (D.details[k2].appears || []).forEach(function (x) { if (x.k === kind && x.id === a) x.id = b; }); });
  var ka = dKey(kind, a), kb = dKey(kind, b);
  if (D.details && D.details[ka]) {
    D.details[kb] = D.details[ka];
    delete D.details[ka];
  }
  // what is known about its text goes with it: an entry deleted unread under the new name must not lend it "not read yet" (its old file would be read into this one)
  [BODY_LOADED, SNAPS_LOADED, SCACHE, READ_FAIL, LAST_USE].forEach(function (m) { if (ka in m) m[kb] = m[ka]; else delete m[kb]; delete m[ka]; });
  Object.keys(PARAS).forEach(function (x) { if (x.indexOf(kb + '|') === 0) delete PARAS[x]; });
  Object.keys(PARAS).forEach(function (x) { if (x.indexOf(ka + '|') === 0) { PARAS[kb + x.slice(ka.length)] = PARAS[x]; delete PARAS[x]; } });
  if (DT.kind === kind && DT.id === a) DT.id = b; }
function dropDetails(kind, id) { if (D.details) delete D.details[dKey(kind, id)]; if (DT.kind === kind && DT.id === id) closeDetail(); }
function dInfo() {
  var k = DT.kind, id = DT.id; if (!k) return null;
  if (k === 'episode') {
    var i = CIDX[id];
    if (i === undefined) return null;
    return {
      name: CH[i].title || 'Chapter ' + (i + 1), sub: 'Chapter ' + (i + 1) + ' of ' + NCH + [ARCI, SUBI].map(function (l, r) {
        var g = l.filter(function (x) { return i >= x.a && i <= x.b; })[0];
        return g ? ' · ' + spanWord(r).toLowerCase() + ' “' + spanLabel(r, g, l.indexOf(g)) + '”' : '';
      }).join(''), icon: null, rec: D.moments[i]
    };
  }
  if (k === 'char') {
    var e = ENT.get(id);
    if (!e) return null;
    return {
      name: e.name, sub: GBY[e.group].label, icon: iconFor(e, 18), rec: D.entities.filter(function (x) { return x.id === id; })[0]
    };
  }
  if (k === 'weapon') {
    var w = WEP.get(id);
    if (!w) return null;
    return {
      name: w.name, sub: 'Belonging' + (w.group && GBY[w.group] ? ' · ' + GBY[w.group].label : ''), icon: iconFor(w, 18), rec: D.weapons.filter(function (x) { return x.id === id; })[0]
    };
  }
  var pi = PIDX[id]; if (pi === undefined) return null; var p = PLACES[pi], pg = p.group && GBY[p.group] ? GBY[p.group] : null;
  return { name: p.name, sub: 'Location' + (pg ? ' · ' + pg.label : ''), icon: pg ? keyIcon(pg.icon, gcolor(pg), 18) : null, rec: p };
}
var DHIST = [], DFWD = [], DBACK = false;   // where the details panel has been: Back goes there
function dPush() {
  if (DBACK) return;
  DFWD = [];
  if (!DT.kind || DT.id === null) return;
  var tp = DHIST[DHIST.length - 1];
  if (!tp || tp.kind !== DT.kind || tp.id !== DT.id || tp.tab !== DT.tab) DHIST.push({ kind: DT.kind, id: DT.id, tab: DT.tab });
  if (DHIST.length > 60) DHIST.shift();
  updateBack();
}
function updateBack() {
  var b = document.querySelector('#dHead .dback'), f = document.querySelector('#dHead .dfwd');
  if (b) b.disabled = !DHIST.length;
  if (f) f.disabled = !DFWD.length;
}
function dGo(st, from) {   // show a remembered state of the panel (Back / Forward): `from` is where we are leaving, remembered for the other direction
  DBACK = true;
  try {
    if (st.kind !== DT.kind || st.id !== DT.id) openDetail(st.kind, st.id);
    if (DT.kind && tabsFor(DT.kind).some(function (x) { return x.id === st.tab; }) && st.tab !== DT.tab) selectTab(st.tab);
  } finally { DBACK = false; }
  return !!DT.kind;
}
function dBack() {
  var st = DHIST.pop(); if (!st) return; var cur = DT.kind ? { kind: DT.kind, id: DT.id, tab: DT.tab } : null; if (cur) DFWD.push(cur);
  if (!dGo(st) && DHIST.length) { dBack(); return; } updateBack();   // what it was no longer exists: the one before
}
function dForward() {
  var st = DFWD.pop(); if (!st) return; var cur = DT.kind ? { kind: DT.kind, id: DT.id, tab: DT.tab } : null; if (cur) DHIST.push(cur);
  if (!dGo(st) && DFWD.length) { dForward(); return; } updateBack();
}
function openDetail(kind, id) { setTimeout(updateRowsBtn, 0);
  if (WR && !wrFree) { wrOpenOther(kind, id); return; }   // in writing mode nothing opens over the writing area: it opens in the side tab
  if (!(DT.kind === kind && DT.id === id)) dPush();
  DT.kind = kind;
  DT.id = id;
  if (kind === 'char' || kind === 'weapon') openCastGroupOf(id);   // arriving on someone opens the Cast group that holds them
  DT.editPlot = false;
  DT.flash = null;
  DT.readTab = null;
  DT.editTab = null;
  DT.closed = allFolds(kind, id);
  DT.flashScene = null;
  DT.focusScene = null;
  var tabs = tabsFor(kind), pref = S.tabPref[kind]; DT.tab = tabs.some(function (x) { return x.id === pref; }) ? pref : tabs[0].id;
  $('#detail').hidden = false; showDetail();
}
function followFocus() {
  if (S.chapFocus !== '@open') return;
  var k = focusChapter();
  if (k === (S.lastFocus || '')) return;
  S.lastFocus = k;
  derive();
  renderAll();
}
function closeDetail() {
  setTimeout(updateRowsBtn, 0);
  DHIST = [];
  DFWD = [];
  DT.kind = null;
  $('#detail').hidden = true;
  scheduleViewUrl();
  followFocus();
  var pf = $('#pFormat');
  if (pf) pf.hidden = true;
}
function showDetail() {
  scheduleViewUrl();
  if (!dInfo()) { closeDetail(); return; }
  if (APP && !RBAR) { RBAR = richBar(); $('#formatBar').appendChild(RBAR.el); }
  followFocus(); $('#pFormat').hidden = !APP; buildDetailHead(); buildDetailTabs(); buildDetailBody(); }
