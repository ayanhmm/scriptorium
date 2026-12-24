/* ---------- appearances: who and what appears in a chapter ---------- */
var APP_KINDS = [['char', 'Characters'], ['weapon', 'Belongings'], ['place', 'Locations']];
function appearInfo(k, id) {   // name and little icon of a character, weapon or place; null if it no longer exists
  if (k === 'char') { var e = ENT.get(id); return e ? { name: e.name, icon: iconFor(e, 14) } : null; }
  if (k === 'weapon') { var w = WEP.get(id); return w ? { name: w.name, icon: iconFor(w, 14) } : null; }
  var pi = PIDX[id]; if (pi === undefined) return null; var p = PLACES[pi], pg = p.group && GBY[p.group] ? GBY[p.group] : null;
  return { name: p.name, icon: pg ? keyIcon(pg.icon, gcolor(pg), 14) : null };
}
function nameIndex(only) {   // every name the text can mention: characters (and their other names), weapons, places (only: limit to a set of 'kind:id')
  var map = {}, names = [];
  function add(nm, k, id, isAlias) {
    nm = (nm || '').trim();
    var lk = nm.toLowerCase();
    if (nm.length < 2 || map[lk] || (only && !only[k + ':' + id])) return;
    map[lk] = { k: k, id: id, alias: !!isAlias, label: nm };
    names.push(nm);
  }
  D.entities.forEach(function (e) { add(e.id, 'char', e.id); (e.aliases || []).forEach(function (a) { add(a.name, 'char', e.id, true); }); });
  D.weapons.forEach(function (w) {
    add(w.id, 'weapon', w.id);
    (w.aliases || []).forEach(function (a) { add(a.name, 'weapon', w.id, true); });
  });
  D.places.forEach(function (p) {
    add(p.name, 'place', p.id);
    (p.aliases || []).forEach(function (a) { add(a.name, 'place', p.id, true); });
  });
  if (!names.length) return null;
  names.sort(function (a, b) { return b.length - a.length; });
  return {
    map: map, re: new RegExp('(^|[^\\p{L}\\p{N}_])(' + names.map(function (n) { return n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')(?![\\p{L}\\p{N}_])', 'giu')
  };
}
function markOf(en) {   // reading a chapter's text: the names of what is listed in its Appearances are drawn marked
  if (DT.kind !== 'episode' || !en || !en.appears || !en.appears.length) return null;
  var only = {}; en.appears.forEach(function (a) { only[a.k + ':' + a.id] = 1; }); return nameIndex(only);
}
function markNow(mid) {   // one press: whatever characters, weapons and places the chapter's text names are added to its Appearances (nothing is ever removed)
  var en = dEntry('episode', mid, true), ix = nameIndex(), found = {}, added = [];
  if (ix) textsOf(en).forEach(function (it) {
    var re = new RegExp(ix.re.source, 'giu'), m, t = stripLinks(it.text);
    while ((m = re.exec(t))) {
      var hit = ix.map[m[2].toLowerCase()];
      if (hit) {
        var fk = hit.k + ':' + hit.id, fo = found[fk] || (found[fk] = { k: hit.k, id: hit.id, via: {} });
        if (hit.alias) fo.via[hit.label] = 1;
      }
    }
  });
  Object.keys(found).forEach(function (key) {
    var f = found[key], cur = en.appears.filter(function (a) { return a.k === f.k && a.id === f.id; })[0];
    if (!cur) { cur = { k: f.k, id: f.id, src: 'plot' }; en.appears.push(cur); var inf = appearInfo(f.k, f.id); if (inf) added.push(inf.name); }
    var v = Object.keys(f.via).slice(0, 8); if (v.length) cur.via = v;
  });
  touch({ noRender: true }); buildDetailBody();
  toast(Object.keys(found).length ? (added.length ? 'Added to Appearances: ' + added.slice(0, 6).join(', ') + (added.length > 6 ? ' and ' + (added.length - 6) + ' more' : '') + '.' : 'Everything named in the text is already in Appearances.') : 'No character, belonging or location is named in this chapter’s text yet.');
}
function setAppear(mid, k, id, on) {
  var en = dEntry('episode', mid, true), i = en.appears.findIndex(function (a) { return a.k === k && a.id === id; });
  if (on && i < 0) en.appears.push({ k: k, id: id }); else if (!on && i >= 0) en.appears.splice(i, 1);
  touch({ noRender: true });
}
function moveSceneAges(mid, sid, to) {   // the ages people were given in one scene go with it to its new chapter (to: {m, s}), or away with it (null)
  var en = dEntry('episode', mid, false);
  ((en && en.appears) || []).forEach(function (a) {
    var age = a.sages && a.sages[sid];
    if (!age) return;
    delete a.sages[sid];
    if (!Object.keys(a.sages).length) delete a.sages;
    if (!to) return;
    var there = dEntry('episode', to.m, true).appears, b = there.filter(function (x) { return x.k === a.k && x.id === a.id; })[0];
    if (!b) there.push(b = { k: a.k, id: a.id });
    (b.sages || (b.sages = {}))[to.s] = age;
  });
}
function appearsList(mid) {
  var en = D.details && D.details['episode:' + mid];
  return en && en.appears ? en.appears.filter(function (a) { return appearInfo(a.k, a.id); }) : [];
}
function chaptersOf(k, id) {
  var out = [];
  CH.forEach(function (m, i) {
    if (appearsList(m.id).some(function (a) { return a.k === k && a.id === id; })) out.push({ id: m.id, i: i });
  });
  return out;
}
// every scene of one entry: fn(scene, tab id)
function entryScenes(e, fn) {
  Object.keys(e.scenes || {}).forEach(function (tid) {
    (e.scenes[tid] || []).forEach(function (sc) { fn(sc, tid); });
  });
}
// every scene in memory, of every entry
function eachScene(fn) {
  Object.keys(D.details || {}).forEach(function (k) {
    var en = D.details[k];
    entryScenes(en, function (sc, t) { fn(sc, en, t, k); });
  });
}
// how many scenes are on a storyline
function plotlineUses(id) {
  var n = 0;
  eachScene(function (sc) { if ((sc.plotlines || []).indexOf(id) >= 0) n++; });
  return n;
}
// the red Remove button of a list row
function removeBtn(fn) {
  var b = h('button', { 'class': 'btn small danger', type: 'button', text: 'Remove' });
  if (fn) b.addEventListener('click', fn);
  return b;
}
// its small ✕ form
function crossBtn(label, fn) {
  var b = h('button', { 'class': 'btn small danger', type: 'button', 'aria-label': label, text: '✕' });
  if (fn) b.addEventListener('click', fn);
  return b;
}
// a type-a-name-and-add row: the button adds, so does Enter
function addRow(input, btn, fn) {
  btn.addEventListener('click', fn);
  input.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') btn.click(); });
}
// a table's header row from its column titles
function tableHead(tbl, cols) {
  var tr = h('tr');
  cols.forEach(function (c) { tr.appendChild(h('th', { text: c })); });
  tbl.appendChild(h('thead', {}, [tr]));
}
function chapTitle(i, m) { return (i + 1) + '. ' + (m.title || 'Chapter ' + (i + 1)); }   // "3. The harbour": a chapter's number and title (m: the chapter, from whichever list is being shown)
function chapName(i) { return chapTitle(i, CH[i]); }
function appearsText(kind, id) {   // the plain text of an Appearances column, for the table view
  if (kind === 'episode') return APP_KINDS.map(function (g) {
    var nm = appearsList(id).filter(function (a) { return a.k === g[0]; }).map(function (a) { return appearInfo(a.k, a.id).name + (a.via && a.via.length ? ' (as ' + a.via.join(', ') + ')' : ''); });
    return nm.length ? g[1] + ': ' + nm.join(', ') : '';
  }).filter(Boolean).join('\n');
  return chaptersOf(kind, id).map(function (c) { return chapName(c.i); }).join(', ');
}
function goChapterAppears(mid) {
  openDetail('episode', mid); var t = tabsFor('episode').filter(function (x) { return x.type === 'appearances'; })[0]; if (t) selectTab(t.id);
}
