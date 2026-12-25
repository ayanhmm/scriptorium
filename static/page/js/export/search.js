/* ---------- search everything ---------- */
function searchDocs() {   // every piece of text in the story, with where it lives
  var docs = [], kw = { episode: 'Chapter', char: 'Character', weapon: 'Belonging', place: 'Location' };
  function add(kind, id, title, where, text, extra, weight) {
    text = String(text || '').trim();
    if (!text) return;
    var d = { kind: kind, id: id, title: title, where: where, text: text, weight: weight || 0 };
    if (extra) Object.keys(extra).forEach(function (k) { d[k] = extra[k]; });
    docs.push(d);
  }
  D.moments.forEach(function (m, i) { add('episode', m.id, chapTitle(i, m), 'name', m.title, null, 100); });
  D.entities.forEach(function (e) {
    add('char', e.id, e.id, 'name', e.id, null, 100);
    (e.aliases || []).forEach(function (a) { add('char', e.id, e.id, 'alias', a.name, null, 90); });
    add('char', e.id, e.id, 'role', e.role, null, 40);
  });
  D.weapons.forEach(function (w) {
    add('weapon', w.id, w.id, 'name', w.id, null, 100);
    (w.aliases || []).forEach(function (a) { add('weapon', w.id, w.id, 'alias', a.name, null, 90); });
    add('weapon', w.id, w.id, 'note', w.note, null, 40);
  });
  D.places.forEach(function (p) {
    add('place', p.id, p.name, 'name', p.name, null, 100);
    (p.aliases || []).forEach(function (a) { add('place', p.id, p.name, 'alias', a.name, null, 90); });
  });
  Object.keys(D.details || {}).forEach(function (key) {
    var kind = key.slice(0, key.indexOf(':')), id = key.slice(kind.length + 1), en = D.details[key], title, tl = function (tid) {
      var x = tabsFor(kind).filter(function (z) { return z.id === tid; })[0];
      return x ? x.label : tid;
    };
    if (kind === 'episode') { var i = CIDX[id]; if (i === undefined) return; title = chapTitle(i, CH[i]); }
    else if (kind === 'char') {
      if (!ENT.has(id)) return;
      title = id;
    } else if (kind === 'weapon') {
      if (!WEP.has(id)) return;
      title = id;
    } else {
      if (PIDX[id] === undefined) return;
      title = D.places[D.places.findIndex(function (p) { return p.id === id; })].name;
    }
    var noteTab = (tabsFor(kind).filter(function (x) { return x.type === 'notes'; })[0] || {}).id;
    Object.keys(en.text || {}).forEach(function (tid) { add(kind, id, title, tl(tid), stripLinks(en.text[tid]), { tab: tid }, 20); });
    entryScenes(en, function (sc, tid) {
      add(kind, id, title, tl(tid) + ' › ' + (sc.title || 'scene'), (sc.title ? sc.title + '\n' : '') + stripLinks(sc.text) + (statusOf(sc.status) ? '\nstatus: ' + statusOf(sc.status).label : '') + (placeOf(sc.place) ? '\nlocation: ' + placeOf(sc.place).name : '') + ((sc.plotlines || []).map(plotOf).filter(Boolean).map(function (p) { return '\nstoryline: ' + p.name; }).join('')), { tab: tid, scene: sc.id }, 25);
    });
    (en.notes || []).forEach(function (n, ni) {
      var nm = noteName(n, ni);
      add(kind, id, title, 'Side note › ' + nm, (n.title ? n.title + '\n' : '') + stripLinks(n.text), { tab: noteTab, note: n.id }, 25);
      (n.comments || []).forEach(function (c) { add(kind, id, title, 'Comment on ' + nm, c.text, { tab: noteTab, note: n.id, comment: true }, 15); });
    });
  });
  var apT = (tabsFor('episode').filter(function (x) { return x.type === 'appearances'; })[0] || {}).id;
  D.moments.forEach(function (m) {   // ages: of a character in a chapter, or in one of its scenes
    var en2 = D.details && D.details['episode:' + m.id]; ((en2 && en2.appears) || []).forEach(function (a) {
      if (a.k !== 'char' || !ENT.has(a.id)) return; var t = ageText(a, function (sid) { return sceneTitleOf(m.id, sid); }); if (!t) return;
      add('episode', m.id, chapLabel(m.id), 'Age', a.id + ' age: ' + t, { tab: apT }, 22);
      add('char', a.id, a.id, 'Age', 'age ' + t + ' · ' + chapLabel(m.id), null, 22);
    });
  });
  (D.relations || []).forEach(function (r) {   // the Relationships page: what links whom
    var kd = function (id) { return ENT.has(id) ? 'char' : (WEP.has(id) ? 'weapon' : null); };
    if (!relHas(r.a) || !relHas(r.b)) return; var txt = r.a + ' ' + (r.label || 'linked to') + ' ' + r.b;
    [r.a, r.b].forEach(function (id) { if (kd(id)) add(kd(id), id, id, 'Relationship', txt, null, 30); });
  });
  var ft = fsTab();
  (D.links || []).forEach(function (l) {
    [['a', l.b, 'Sets up'], ['b', l.a, 'Pays off']].forEach(function (x) {
      var me = l[x[0]];
      if (CIDX[me.m] !== undefined) add('episode', me.m, chapLabel(me.m), 'Callbacks', x[2] + ' ' + endText(x[1]) + (l.note ? ': ' + l.note : ''), { tab: ft && ft.id }, 25);
    });
  });
  return docs.map(function (d, i) { d.low = d.text.toLowerCase(); d.k = kw[d.kind]; return d; });
}
var SEARCH = { open: false, res: [], act: 0, docs: null };
function hlInto(el, text, toks) {   // text with the searched words marked
  var low = text.toLowerCase(), marks = [];
  toks.forEach(function (t) { var i = 0; while ((i = low.indexOf(t, i)) >= 0) { marks.push([i, i + t.length]); i += t.length; } });
  marks.sort(function (a, b) { return a[0] - b[0]; }); var last = 0;
  marks.forEach(function (m) {
    if (m[0] < last) return;
    if (m[0] > last) el.appendChild(document.createTextNode(text.slice(last, m[0])));
    el.appendChild(h('mark', { text: text.slice(m[0], m[1]) }));
    last = m[1];
  });
  if (last < text.length) el.appendChild(document.createTextNode(text.slice(last)));
}
function runSearch(q) {
  var box = $('#searchRes'); box.replaceChildren(); SEARCH.res = []; SEARCH.act = 0;
  var toks = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!toks.length) {
    box.appendChild(withHelp(h('span', { 'class': 'snone', text: 'Type to search.' }), 'It looks through names, premises, scenes, dialogue, side notes and comments. Every word you type has to appear in the same piece of text.\n\n↑ and ↓ choose a result, Enter opens it, Esc closes the search.'));
    return;
  }
  var found = [];
  (SEARCH.docs || []).forEach(function (d) { if (toks.every(function (t) { return d.low.indexOf(t) >= 0; })) found.push(d); });
  found.sort(function (a, b) { return (b.weight + (b.low === toks.join(' ') ? 50 : 0)) - (a.weight + (a.low === toks.join(' ') ? 50 : 0)); });
  SEARCH.res = found.slice(0, 80);
  if (!found.length) { box.appendChild(h('div', { 'class': 'snone', text: 'Nothing found for “' + q + '”.' })); return; }
  SEARCH.res.forEach(function (d, i) {
    var row = h('div', { 'class': 'sres' + (i === 0 ? ' act' : ''), role: 'option', id: 'sres' + i, 'aria-selected': i === 0 ? 'true' : 'false' }), st = h('div', { 'class': 'st' }), ss = h('div', { 'class': 'ss' });
    st.appendChild(document.createTextNode(d.title));
    if (d.where !== 'name') st.appendChild(h('span', { 'class': 'sw', text: d.where === 'alias' ? 'alias' : d.where === 'role' ? 'role' : d.where === 'note' ? 'note' : d.where }));
    var first = Math.min.apply(null, toks.map(function (t) {
      var x = d.low.indexOf(t);
      return x < 0 ? 1e9 : x;
    })), start = Math.max(0, first - 40), snip = d.text.slice(start, start + 150).replace(/\s*\n\s*/g, '  ·  ');
    hlInto(ss, (start > 0 ? '… ' : '') + snip + (start + 150 < d.text.length ? ' …' : ''), toks);
    row.appendChild(h('div', { 'class': 'sk', text: d.k })); row.appendChild(st); row.appendChild(ss);
    row.addEventListener('mousemove', function () { setActSearch(i); }); row.addEventListener('click', function () { openResult(d); }); box.appendChild(row);
  });
  if (found.length > 80) box.appendChild(h('div', { 'class': 'smore', text: found.length - 80 + ' more: add a word to narrow it down.' }));
}
function setActSearch(i) {
  var rows = qa('#searchRes .sres');
  if (!rows.length) return;
  SEARCH.act = clamp(i, 0, rows.length - 1);
  rows.forEach(function (r, k) { r.classList.toggle('act', k === SEARCH.act); r.setAttribute('aria-selected', k === SEARCH.act ? 'true' : 'false'); });
  var a = rows[SEARCH.act]; if (a && $('#searchIn')) $('#searchIn').setAttribute('aria-activedescendant', a.id);   // (a screen reader follows the arrows: review 2026-12-09 mac/web #37)
  if (a && a.scrollIntoView) a.scrollIntoView({ block: 'nearest' });
}
function openSearch() { if (anyUnloaded()) { withWhole(function () { SEARCH.docs = searchDocs(); }).then(showSearch); return; }
  SEARCH.docs = searchDocs(); showSearch();
}
function showSearch() {
  SEARCH.open = true; $('#search').hidden = false; scheduleViewUrl(); var inp = $('#searchIn'); runSearch(inp.value); setTimeout(function () { inp.focus(); inp.select(); }, 0);
}
function closeSearch() { SEARCH.open = false; $('#search').hidden = true; scheduleViewUrl(); }
function openResult(d) {   // go to the hit: its panel, its column, and flash the scene or note it is in
  closeSearch();
  if (WR && goesTo('chart', { open: d.kind + '.' + d.id, tab: d.tab }, { hit: { scene: d.scene, note: d.note, comment: d.comment } })) return;   // (the desk's page has no details panel to show it in)
  if (WR) leaveWriting();
  openDetail(d.kind, d.id); showHit(d);
  if (d.tab) selectTab(d.tab);
}
function showHit(d) {   // the scene or note opens, and flashes when its column is drawn
  if (d.scene) { DT.closed.delete(d.scene); DT.flashScene = d.scene; }
  if (d.note) { DT.closed.delete(d.note); DT.flash = d.note; if (d.comment) { if (!DT.openCmt) DT.openCmt = {}; DT.openCmt[d.note] = true; } }
}
$('#searchIn').addEventListener('input', function () { runSearch(this.value); });
$('#searchIn').addEventListener('keydown', function (ev) {
  if (ev.key === 'ArrowDown') {
    ev.preventDefault();
    setActSearch(SEARCH.act + 1);
  } else if (ev.key === 'ArrowUp') {
    ev.preventDefault();
    setActSearch(SEARCH.act - 1);
  }
  else if (ev.key === 'Enter') {
    ev.preventDefault();
    var d = SEARCH.res[SEARCH.act];
    if (d) openResult(d);
  } else if (ev.key === 'Escape') {
    ev.preventDefault();
    closeSearch();
  }
});
$('#search').addEventListener('mousedown', function (ev) { if (ev.target === this) closeSearch(); });
$('#searchBtn').addEventListener('click', openSearch);
// a read-only copy of the whole page with the story inside: opens by double-clicking, no app or server needed
function exportViewable() {
  if (anyUnloaded()) {
    var a_ = arguments;
    withWhole(function () { exportViewable.apply(null, a_); });
    return;
  } var name = fileBase() + '-viewable-' + stampName() + '.html';
  serverPost('/api/viewable/' + encodeURIComponent(SERVER.story), JSON.stringify(D)).then(function (r) { if (r.ok) return r.text(); return r.text().then(function (t) { throw { status: r.status, answer: t }; }, function () { throw { status: r.status }; }); })
    .then(function (html) { download(name, html, 'text/html'); }, function (e) { showError('The viewable copy could not be made.', { method: 'POST', path: '/api/viewable/' + encodeURIComponent(SERVER.story), status: e && e.status, answer: e && e.answer }); });
}
function exportCopy() {
  if (anyUnloaded()) {
    var a_ = arguments;
    withWhole(function () { exportCopy.apply(null, a_); });
    return;
  } download(fileBase() + '-copy-' + stampName() + '.json', JSON.stringify(D, null, 2), 'application/json');
}
$('#fileIn').addEventListener('change', function (ev) {
  var file = ev.target.files && ev.target.files[0]; ev.target.value = ''; if (!file) return;
  var rd = new FileReader();
  rd.onload = function () {
    var clean;
    var ic = [];
    try { clean = validateData(JSON.parse(rd.result), ic); } catch (e) { alert('That file cannot be used: ' + e.message); return; }
    if (ic.length) { alert('That file holds more than Scriptorium keeps: ' + ic[0] + (ic.length > 1 ? ' (and ' + (ic.length - 1) + ' more)' : '') + '. Nothing was imported, so nothing in it is cut.'); return; }
    if (!confirm('Replace everything with “' + file.name + '”? Undo brings your current version back.')) return;
    importCopy(clean);
  };
  rd.readAsText(file);
});
// the whole story is read first, so the undo step taken now holds every text (a text never read would come back empty). Answers whether it was imported
function importCopy(clean) {
  return loadAll().then(function () {   // (nothing to read: at once)
    if (anyUnloaded()) { showError('Part of the story could not be read, so nothing was imported (Undo could not have brought it back): ' + (unreadWhy() || 'a text did not arrive') + '. If a file is damaged, repair or remove it in the story’s folder, then try again.'); return false; }
    importNow(clean);
    return true;
  });
}
function importNow(clean) {
  clearTimeout(histTimer); pushHistory();
  // the imported copy is all in memory; its first save keeps a whole backup first
  clean.meta.id = EMBEDDED.meta.id || clean.meta.id;
  D = clean;
  BODY_LOADED = {};
  SNAPS_LOADED = {};
  SCACHE = {};
  S.armed = null;
  forceBackup = true;
  derive();
  pushHistory(); renderAll(); renderArmed(); scheduleSave();
}

