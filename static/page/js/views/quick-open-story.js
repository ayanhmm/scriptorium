/* ---------- what a story adds to the ⌘K box (shell/quick-open.js): its views, its File and Elements menus, and its chapters, scenes, characters, belongings and locations ---------- */
function quickCan(cmd) {   // a shortcut with something to do now (the views are listed as pages)
  if (['chart', 'board', 'connections', 'table', 'writing', 'map', 'search'].indexOf(cmd) >= 0) return false;
  if (cmd === 'save') return !!APP && dirty;
  if (cmd === 'undo') return hist.length > 1;
  if (cmd === 'redo') return future.length > 0;
  if (cmd === 'edit') return viewKey() === 'chart';
  if (cmd === 'blackout' || cmd === 'hide') return !!(S.sel && entOf(S.sel));
  return true;
}
function quickStory() {
  var out = [], add = function (key, group, label, icon, go, o) { out.push(Object.assign({ key: key, group: group, label: label, icon: icon, go: go }, o || {})); };
  shownViews().forEach(function (v) { if (v.key !== viewKey() && !(v.key === 'writing' && noDesk())) add('view:' + v.key, 'Pages', v.title, v.icon, function () { goView(v.go); }, { cmd: v.cmd }); });
  if (SERVER) fileMenuItems().forEach(function (it) {
    if (!it) return;
    (typeof it[1] === 'function' ? [it] : it[1]).forEach(function (x) { if (!x[2] || x[2]()) add('file:' + x[0], 'File', x[0], 'file', x[1]); });
  });
  if (APP) toolsMenuItems().forEach(function (x) { if (!x[2] || x[2]()) add('tool:' + x[0], 'Elements', x[0], 'plus', x[1]); });
  add('legend', 'Pages', 'Legend and help', 'help', function () { openHelp(); });
  CH.forEach(function (m, i) { add('episode.' + m.id, 'Chapters', chapTitle(i, m), 'file', function () { openResult({ kind: 'episode', id: m.id }); }); });
  var pt = planTab();
  flatScenes().forEach(function (f) {
    var where = { kind: 'episode', id: f.mid, tab: pt.id, scene: f.sc.id };
    add('scene.' + f.mid + '.' + f.sc.id, 'Scenes', f.sc.title || 'Scene ' + (f.si + 1), 'scenes', function () { if (WR) enterWriting(f.mid, f.sc.id); else openResult(where); }, { note: chapLabel(f.mid) });
  });
  var names = function (x) { return (x.aliases || []).map(function (a) { return a.name; }).filter(function (n) { return n && n !== x.id && n !== x.name; }).join(', '); };   // (what else it is called)
  D.entities.forEach(function (e) { add('char.' + e.id, 'Characters', e.id, 'person', function () { openResult({ kind: 'char', id: e.id }); }, { note: names(e) }); });
  D.weapons.forEach(function (w) { add('weapon.' + w.id, 'Belongings', w.id, 'thing', function () { openResult({ kind: 'weapon', id: w.id }); }, { note: names(w) }); });
  D.places.forEach(function (p) { add('place.' + p.id, 'Locations', p.name, 'map', function () { openResult({ kind: 'place', id: p.id }); }, { note: names(p) }); });
  return out;
}
Object.assign(SITE, { alone: !!toolAlone(), story: SERVER ? SERVER.story : '', quick: quickStory, can: quickCan,
  away: function (to) { confirmLeave(function () { location.href = to; }); },
  find: function (words) { $('#searchIn').value = words; openSearch(); } });
