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
function openAppearPicker(anchor, mid) {
  openPop(anchor, 'Add to this chapter', function (pop) {
    pop.style.maxHeight = '80vh'; pop.style.overflow = 'auto';
    var q = h('input', { type: 'text', placeholder: 'Find a character, belonging or location…', 'aria-label': 'Find', style: 'width:100%;' + FIELD_CSS }), list = h('div');
    pop.appendChild(q); pop.appendChild(list);
    var paint = function () {
      var term = q.value.trim().toLowerCase(), cur = {}; appearsList(mid).forEach(function (a) { cur[a.k + ':' + a.id] = 1; }); list.replaceChildren();
      var all = {
        char: ORDER.filter(function (e) { return e.kind !== 'weapon'; }).map(function (e) { return e.id; }), weapon: D.weapons.map(function (w) { return w.id; }), place: D.places.map(function (p) { return p.id; })
      };
      APP_KINDS.forEach(function (g) {
        var ids = all[g[0]].filter(function (id) { var inf = appearInfo(g[0], id); return inf && (!term || inf.name.toLowerCase().indexOf(term) >= 0); });
        if (!ids.length) return;
        list.appendChild(h('div', { 'class': 'small', style: 'margin-top:8px;font-weight:600;color:var(--text-primary)', text: g[1] }));
        ids.forEach(function (id) {
          var inf = appearInfo(g[0], id), on = !!cur[g[0] + ':' + id], b = h('button', { 'class': 'btn small', type: 'button', 'aria-pressed': on ? 'true' : 'false', style: 'display:flex;gap:6px;align-items:center;width:100%;text-align:left;margin-top:3px' });
          b.appendChild(h('span', { style: 'width:14px;display:inline-block', text: on ? '✓' : '' }));
          if (inf.icon) b.appendChild(inf.icon);
          b.appendChild(h('span', { text: inf.name }));
          b.addEventListener('click', function () { setAppear(mid, g[0], id, !on); buildDetailBody(); paint(); }); list.appendChild(b);
        });
      });
      if (!list.firstChild) list.appendChild(h('div', { 'class': 'small', style: 'margin-top:8px', text: 'Nothing matches.' }));
    };
    q.addEventListener('input', paint); paint(); setTimeout(function () { q.focus(); }, 0);
  });
}
function openChapterPicker(anchor, k, id) {   // from a character / weapon / place: pick the chapters it appears in
  openPop(anchor, 'Appears in…', function (pop) {
    pop.style.maxHeight = '80vh'; pop.style.overflow = 'auto';
    var list = h('div'), paint = function () {
      list.replaceChildren(); var cur = {}; chaptersOf(k, id).forEach(function (c) { cur[c.id] = 1; });
      CH.forEach(function (m, i) {
        var on = !!cur[m.id], b = h('button', { 'class': 'btn small', type: 'button', 'aria-pressed': on ? 'true' : 'false', style: 'display:block;width:100%;text-align:left;margin-top:3px', text: (on ? '✓ ' : '') + chapName(i) });
        b.addEventListener('click', function () { setAppear(m.id, k, id, !on); buildDetailBody(); paint(); }); list.appendChild(b);
      });
    }; pop.appendChild(list); paint();
  });
}
function appearRow(k, id, a, mid) {
  var inf = appearInfo(k, id), row = h('div', { 'class': 'arow' });
  if (inf.icon) row.appendChild(inf.icon);
  var nb = h('button', { 'class': 'link', type: 'button', title: 'Open ' + inf.name, text: inf.name });
  nb.addEventListener('click', function () { openDetail(k, id); });
  row.appendChild(nb);
  if (a && a.via && a.via.length) row.appendChild(h('span', {
    'class': 'avia', title: 'These other names of ' + inf.name + ' are written in the chapter’s text', text: 'as ' + a.via.map(function (q) { return '“' + q + '”'; }).join(', ')
  }));
  if (a && a.src === 'plot') row.appendChild(h('span', { 'class': 'abadge', title: 'Added because the name is written in this chapter’s text', text: 'from the text' }));
  row.appendChild(h('span', { 'class': 'sp' }));
  var ageBox = null;
  if (k === 'char' && mid && a) {   // the life stage this character is at in the chapter, and (by scene) in each scene
    var en0 = dEntry('episode', mid, true), cur = function () { return en0.appears.filter(function (q) { return q.k === 'char' && q.id === id; })[0] || a; };
    var scs = scenesOfChapter(mid), nS = Object.keys(a.sages || {}).length;
    if (APP) {
      var as = h('select', { 'class': 'sstatus', 'aria-label': 'Age of ' + inf.name + ' in this chapter', title: 'The life stage ' + inf.name + ' is at in this chapter' });
      as.appendChild(h('option', { value: '', text: 'Age: ?' }));
      AGES.forEach(function (x) { as.appendChild(h('option', { value: x.k, text: x.label })); });
      as.value = a.age || '';
      as.addEventListener('change', function () {
        var c = cur();
        if (as.value) c.age = as.value;
        else delete c.age;
        touch({ noRender: true });
      });
      row.appendChild(as);
      if (scs.length) {
        var sb = h('button', { 'class': 'btn small', type: 'button', title: 'Set the age scene by scene (a flashback, a time jump…)', text: 'by scene' + (nS ? ' (' + nS + ')' : '') + ' ▾' });
        ageBox = h('div', { 'class': 'agebox' });
        ageBox.hidden = !nS && !DT.ageOpen[mid + '|' + id];
        sb.addEventListener('click', function () { ageBox.hidden = !ageBox.hidden; DT.ageOpen[mid + '|' + id] = !ageBox.hidden; }); row.appendChild(sb);
        scs.forEach(function (sc) {
          var ss = h('select', { 'class': 'sstatus', 'aria-label': 'Age of ' + inf.name + ' in ' + (sc.title || 'the scene') });
          ss.appendChild(h('option', { value: '', text: 'same as the chapter' }));
          AGES.forEach(function (x) { ss.appendChild(h('option', { value: x.k, text: x.label })); });
          ss.value = (a.sages && a.sages[sc.id]) || '';
          ss.addEventListener('change', function () {
            var c = cur();
            if (ss.value) (c.sages || (c.sages = {}))[sc.id] = ss.value;
            else if (c.sages) {
              delete c.sages[sc.id];
              if (!Object.keys(c.sages).length) delete c.sages;
            } touch({ noRender: true });
          });
          ageBox.appendChild(h('div', { 'class': 'agerow' }, [h('span', { 'class': 'muted', text: sc.title || 'Scene' }), ss]));
        });
      }
    } else {
      var parts = [];
      if (ageOf(a.age)) parts.push(ageOf(a.age).label);
      Object.keys(a.sages || {}).forEach(function (sid) {
        var sc = scs.filter(function (z) { return z.id === sid; })[0];
        if (sc && ageOf(a.sages[sid])) parts.push(ageOf(a.sages[sid]).label + ' in “' + (sc.title || 'Scene') + '”');
      });
      if (parts.length) row.appendChild(h('span', { 'class': 'abadge', text: parts.join(' · ') }));
    }
  }
  if (APP && mid) {
    var x = h('button', { 'class': 'btn small', type: 'button', 'aria-label': 'Remove ' + inf.name, title: 'Remove from this chapter', text: '✕' });
    x.addEventListener('click', function () {
      setAppear(mid, k, id, false);
      buildDetailBody();
    });
    row.appendChild(x);
  }
  if (ageBox) { var wrap = h('div', { 'class': 'arowwrap' }); wrap.appendChild(row); wrap.appendChild(ageBox); return wrap; }
  return row;
}
function bodyAppears(body, tb, info) {
  var kind = DT.kind, id = DT.id;
  if (kind !== 'episode') {   // a character / weapon / place: the chapters it is in
    var cs = chaptersOf(kind, id), bar0 = h('div', { 'class': 'bar' });
    if (APP) {
      var ab0 = h('button', { 'class': 'btn small', type: 'button', text: '＋ Choose chapters…' });
      ab0.addEventListener('click', function () { openChapterPicker(ab0, kind, id); });
      bar0.appendChild(ab0);
    }
    body.appendChild(bar0);
    if (!cs.length) body.appendChild(h('div', { 'class': 'muted', text: 'Not in any chapter yet. Add it here, or from a chapter’s Appearances column.' }));
    cs.forEach(function (c) {
      var r = h('div', { 'class': 'arow' }), b = h('button', { 'class': 'link', type: 'button', text: chapName(c.i) });
      b.addEventListener('click', function () { goChapterAppears(c.id); });
      r.appendChild(b);
      body.appendChild(r);
    });
    return;
  }
  var en = dEntry('episode', id, false), list = appearsList(id), bar = h('div', { 'class': 'bar' });
  if (APP) {
    var ab = h('button', { 'class': 'btn small', type: 'button', text: '＋ Add…' });
    ab.addEventListener('click', function () { openAppearPicker(ab, id); });
    bar.appendChild(ab);
    var mk = h('button', { 'class': 'btn small', type: 'button', title: 'Add every character, belonging and location named in this chapter’s plot and text (one press; nothing is removed)', text: '👥 Mark from the text' });
    mk.addEventListener('click', function () { markNow(id); });
    bar.appendChild(mk);
  }
  body.appendChild(bar);
  if (!list.length) body.appendChild(h('div', { 'class': 'muted', text: 'Nobody and nothing is listed yet. Press ＋ Add… to choose characters, belongings and locations, or write them into the plot and press “Mark from the text”.' }));
  APP_KINDS.forEach(function (g) {
    var items = list.filter(function (a) { return a.k === g[0]; }).sort(function (x, y) {
      var a = appearInfo(x.k, x.id).name.toLowerCase(), b = appearInfo(y.k, y.id).name.toLowerCase();
      return a < b ? -1 : a > b ? 1 : 0;
    });
    if (!items.length) return; body.appendChild(h('div', { 'class': 'agroup', text: g[1] + ' · ' + items.length }));
    items.forEach(function (a) { body.appendChild(appearRow(a.k, a.id, a, id)); });
  });
}
function appearsFooter(body, kind, id) {   // under every character / weapon / place: the chapters it appears in (a dropdown), and for a weapon who carries it
  var cs = chaptersOf(kind, id);
  if (cs.length) dropRow(body, 'Appears in ' + cs.length + ' chapter' + (cs.length === 1 ? '' : 's'), function (box) {
    cs.forEach(function (c) {
      var b = h('button', { 'class': 'chip-link', type: 'button', title: 'Open that chapter’s Appearances', text: chapName(c.i) });
      b.addEventListener('click', function () { goChapterAppears(c.id); });
      box.appendChild(b);
    });
  });
}
function purgeArms() {
  var ok = {};
  D.weapons.forEach(function (w) { ok[w.id] = 1; });
  D.entities.forEach(function (e) {
    if (e.arms) {
      e.arms = e.arms.filter(function (a) { return ok[a.w]; });
      if (!e.arms.length) delete e.arms;
    }
  });
}
function purgeSceneKeys() {   // positions that belong to one scene go with it
  var has = {}, pt = planTab();
  if (!pt) return;
  D.moments.forEach(function (m) {
    var en = D.details && D.details['episode:' + m.id];
    ((en && en.scenes && en.scenes[pt.id]) || []).forEach(function (sc) { has[m.id + '|' + sc.id] = 1; });
  });
  var f = function (k) { return !k.s || has[k.m + '|' + k.s]; };
  if (D.keys.some(function (k) { return !f(k); })) D.keys = D.keys.filter(f);
  if (D.wkeys.some(function (k) { return !f(k); })) D.wkeys = D.wkeys.filter(f);
}
function purgeScenePlaces() {   // a scene whose place was deleted just loses it
  var ok = {}; D.places.forEach(function (p) { ok[p.id] = 1; });
  eachScene(function (sc) { if (sc.place && !ok[sc.place]) delete sc.place; });
}
function purgeAppears() {   // appearances that point at someone / something that was deleted
  var ok = { char: {}, weapon: {}, place: {} };
  D.entities.forEach(function (e) { ok.char[e.id] = 1; });
  D.weapons.forEach(function (w) { ok.weapon[w.id] = 1; });
  D.places.forEach(function (p) { ok.place[p.id] = 1; });
  Object.keys(D.details || {}).forEach(function (k) {
    var en = D.details[k];
    if (en.appears && en.appears.length) en.appears = en.appears.filter(function (a) { return ok[a.k] && ok[a.k][a.id]; });
  });
}
function aliasRec(kind, id) {
  return kind === 'char' ? D.entities.filter(function (x) { return x.id === id; })[0] : kind === 'weapon' ? D.weapons.filter(function (x) { return x.id === id; })[0] : kind === 'place' ? placeOf(id) || undefined : null;
}
function chapOpts(sel, from, allowEnd, cur) {
  sel.replaceChildren(); if (allowEnd) sel.appendChild(h('option', { value: '', text: 'to the end of the story' }));
  D.moments.forEach(function (m, i) { if (from !== null && i < from) return; sel.appendChild(h('option', { value: m.id, text: chapTitle(i, m) })); });
  sel.value = cur || ''; if (sel.value !== (cur || '')) sel.selectedIndex = 0;
}
// stretches of chapters ({m, to}) in the order they start
function bySpan(x, y) {
  var o = function (a) { return CIDX[a.m] === undefined ? 1e9 : CIDX[a.m]; };
  return o(x) - o(y);
}
function spanPicker(a, redo) {   // "from chapter … to …" for a stretch a ({m, to}): a change goes straight into a, then redo()
  var fs = h('select', { 'aria-label': 'From chapter' }), ts = h('select', { 'aria-label': 'To chapter' });
  chapOpts(fs, null, false, a.m); chapOpts(ts, CIDX[a.m], true, a.to);
  fs.addEventListener('change', function () { a.m = fs.value; if (a.to && CIDX[a.to] < CIDX[a.m]) delete a.to; redo(); });
  ts.addEventListener('change', function () { if (ts.value) a.to = ts.value; else delete a.to; redo(); });
  return h('div', { 'class': 'aspan' }, [fs, h('span', { 'class': 'muted', text: 'to' }), ts]);
}
function newSpan() {   // the same for a stretch being added: .el to show, .stretch(o) puts the chosen chapters into o (give o an m key where it belongs in the saved order)
  var fs = h('select', { 'aria-label': 'From chapter' }), ts = h('select', { 'aria-label': 'To chapter' });
  chapOpts(fs, null, false, D.moments[0].id); chapOpts(ts, 0, true, '');
  fs.addEventListener('change', function () { chapOpts(ts, CIDX[fs.value], true, ''); });
  return {
    el: h('div', { 'class': 'aspan' }, [fs, h('span', { 'class': 'muted', text: 'to' }), ts]), stretch: function (o) {
      o.m = fs.value;
      if (ts.value) o.to = ts.value;
      return o;
    }
  };
}
function spanAddForm(body, label, fields, focusEl) {   // "＋ Add … ▾": a button that opens a small form under it
  var btn = h('button', { 'class': 'btn small', type: 'button', style: 'margin-top:12px', 'aria-expanded': 'false', text: '＋ ' + label + ' ▾' }), form = h('div', { 'class': 'aadd', style: 'margin-top:8px' }, fields);
  form.hidden = true; body.appendChild(btn); body.appendChild(form);
  btn.addEventListener('click', function () {
    form.hidden = !form.hidden;
    btn.textContent = '＋ ' + label + (form.hidden ? ' ▾' : ' ▴');
    btn.setAttribute('aria-expanded', String(!form.hidden));
    if (!form.hidden && focusEl) focusEl.focus();
  });
}
function bodyAliases(body, tb, info) {   // other names of a character, weapon or place, each for a stretch of chapters
  var kind = DT.kind, id = DT.id, rec = aliasRec(kind, id); if (!rec) return;
  var al = rec.aliases || [], redo = function () { touch({ now: true }); buildDetailBody(); };
  var note = kind === 'place' ? 'Other names this location goes by, and in which chapters. The chart’s row keeps the main name “' + info.name + '”.'
    : 'Other names for ' + info.name + ', and in which chapters. On the chart, the name shown at a chapter is the alias whose chapters cover it; outside every stretch the main name “' + info.name + '” is shown. If two stretches overlap, the one that starts later wins.';
  body.appendChild(h('div', { 'class': 'hintline', style: 'margin:0 0 8px', text: note }));
  if (!NCH) { body.appendChild(h('div', { 'class': 'muted', text: 'Add chapters first, then a name can apply to a stretch of them.' })); return; }
  var tbl = h('table', { 'class': 'ed alias' }); tableHead(tbl, ['Name', 'Chapters', '']);
  var tbody = h('tbody');
  tbody.appendChild(h('tr', {}, [h('td', {}, [h('strong', { text: info.name })]), h('td', { 'class': 'muted', text: 'main name, at any other time' }), h('td')]));
  al.slice().sort(bySpan).forEach(function (a) {
    if (!APP) {
      tbody.appendChild(h('tr', {}, [h('td', { text: a.name }), h('td', { 'class': 'muted', text: a.m ? aliasSpanText(a) : 'any time (just another name)' }), h('td')]));
      return;
    }
    if (!a.m) {   // no chapters: another name for it, not shown on the chart
      var nm0 = h('input', { type: 'text', value: a.name, maxlength: 60, 'aria-label': 'Alias' });
      nm0.addEventListener('change', function () {
        var v = nm0.value.trim();
        if (!v) {
          nm0.value = a.name;
          return;
        } a.name = v;
        touch({ now: true });
      });
      var set0 = h('button', { 'class': 'btn small', type: 'button', title: 'Show this name on the chart for some chapters', text: 'Set chapters…' });
      set0.addEventListener('click', function () {
        a.m = D.moments[0].id;
        redo();
      });
      var del0 = crossBtn('Remove alias', function () {
        var i0 = rec.aliases.indexOf(a);
        if (i0 >= 0) rec.aliases.splice(i0, 1);
        if (!rec.aliases.length) delete rec.aliases;
        redo();
      });
      tbody.appendChild(h('tr', {}, [h('td', {}, [nm0]), h('td', {}, [h('div', { 'class': 'muted', text: 'any time · not shown on the chart' }), set0]), h('td', {}, [del0])]));
      return;
    }
    var nm = h('input', { type: 'text', value: a.name, maxlength: 60, 'aria-label': 'Alias' });
    nm.addEventListener('change', function () { var v = nm.value.trim(); if (!v) { nm.value = a.name; return; } a.name = v; touch({ now: true }); });
    var del = crossBtn('Remove alias', function () {
      var i = rec.aliases.indexOf(a);
      if (i >= 0) rec.aliases.splice(i, 1);
      if (!rec.aliases.length) delete rec.aliases;
      redo();
    });
    tbody.appendChild(h('tr', {}, [h('td', {}, [nm]), h('td', {}, [spanPicker(a, redo)]), h('td', {}, [del])]));
  });
  tbl.appendChild(tbody); body.appendChild(tbl);
  if (!al.length) body.appendChild(h('div', { 'class': 'muted', style: 'margin-top:6px', text: 'No other names yet.' }));
  if (!APP) return;
  var nn = h('input', { type: 'text', placeholder: 'Other name', maxlength: 60, 'aria-label': 'New alias' }), sp = newSpan(), ab = h('button', { 'class': 'btn small', type: 'button', text: 'Add' });
  addRow(nn, ab, function () {
    var v = nn.value.trim();
    if (!v) {
      nn.focus();
      return;
    } if (!rec.aliases) rec.aliases = [];
    rec.aliases.push(sp.stretch({ m: '', name: v }));
    redo();
  });
  spanAddForm(body, 'Add an alias', [nn, sp.el, ab], nn);
}
function bodyWeapons(body, tb, info) {   // weapons a character carries, each for a stretch of chapters; the free text (abilities) stays underneath
  var kind = DT.kind, id = DT.id, rec = aliasRec(kind, id);
  if (kind !== 'char' || !rec) { bodyText(body, tb, info); return; }
  var arms = rec.arms || [], redo = function () { touch({ now: true }); buildDetailBody(); };
  body.appendChild(h('div', { 'class': 'hintline', style: 'margin:0 0 8px', text: 'The belongings ' + info.name + ' has carried, and in which chapters. Pick from the belongings you have added (Belongings… in Edit mode); a character can carry several at the same time.' }));
  var wopt = function (sel, cur) {
    sel.replaceChildren();
    D.weapons.forEach(function (w) { sel.appendChild(h('option', { value: w.id, text: w.id })); });
    sel.value = cur || (D.weapons[0] && D.weapons[0].id) || '';
  };
  if (!D.weapons.length) body.appendChild(h('div', { 'class': 'muted', text: 'No belongings yet. Add some with Belongings… in the Edit bar, then give them to a character here.' }));
  else if (!NCH) body.appendChild(h('div', { 'class': 'muted', text: 'Add chapters first, then a belonging can be carried for a stretch of them.' }));
  else {
    var tbl = h('table', { 'class': 'ed alias' }); tableHead(tbl, ['Belonging, and the chapters it was carried in', '']);
    var tbody = h('tbody');
    arms.slice().sort(bySpan).forEach(function (a) {
      if (!APP) {
        tbody.appendChild(h('tr', {}, [h('td', {}, [h('div', { text: a.w }), h('div', { 'class': 'muted', text: aliasSpanText(a) })]), h('td')]));
        return;
      }
      var ws = h('select', { 'aria-label': 'Belonging', style: 'width:100%;margin-bottom:4px' }); wopt(ws, a.w);
      ws.addEventListener('change', function () { a.w = ws.value; redo(); });
      var del = crossBtn('Remove', function () {
        var i = rec.arms.indexOf(a);
        if (i >= 0) rec.arms.splice(i, 1);
        if (!rec.arms.length) delete rec.arms;
        redo();
      });
      tbody.appendChild(h('tr', {}, [h('td', {}, [ws, spanPicker(a, redo)]), h('td', {}, [del])]));
    });
    tbl.appendChild(tbody); body.appendChild(tbl);
    if (!arms.length) body.appendChild(h('div', { 'class': 'muted', style: 'margin-top:6px', text: 'No belongings yet.' }));
    if (APP) {
      var ws2 = h('select', { 'aria-label': 'Belonging', style: 'width:100%' }), sp = newSpan(), ab = h('button', { 'class': 'btn small', type: 'button', text: 'Add' });
      wopt(ws2);
      ab.addEventListener('click', function () {
        if (!ws2.value) return;
        if (!rec.arms) rec.arms = [];
        rec.arms.push(sp.stretch({ w: ws2.value, m: '' }));
        redo();
      });
      spanAddForm(body, 'Add a belonging', [ws2, sp.el, ab]);
    }
  }
  body.appendChild(h('div', { 'class': 'agroup', text: 'Abilities and notes' }));
  bodyText(body, tb, info);
}
function bodyOwners(body, tb, info) {   // the characters who carried this weapon, each for a stretch of chapters: the same list as each character's Weapons column
  var kind = DT.kind, id = DT.id;
  if (kind !== 'weapon') { bodyText(body, tb, info); return; }
  var redo = function () { touch({ now: true }); buildDetailBody(); };
  body.appendChild(h('div', { 'class': 'hintline', style: 'margin:0 0 8px', text: 'Who has carried ' + info.name + ', and in which chapters. This is the same list as each character’s Belongings column: change it here or there and both stay in step.' }));
  var rows = []; D.entities.forEach(function (e) { (e.arms || []).forEach(function (a) { if (a.w === id) rows.push({ e: e, a: a }); }); });
  var chars = D.entities.slice().sort(function (x, y) { var a = x.id.toLowerCase(), b = y.id.toLowerCase(); return a < b ? -1 : a > b ? 1 : 0; });
  var copt = function (sel, cur) {
    sel.replaceChildren();
    chars.forEach(function (e) { sel.appendChild(h('option', { value: e.id, text: e.id })); });
    sel.value = cur || (chars[0] && chars[0].id) || '';
  };
  if (!chars.length) body.appendChild(h('div', { 'class': 'muted', text: 'No characters yet.' }));
  else if (!NCH) body.appendChild(h('div', { 'class': 'muted', text: 'Add chapters first, then a character can carry it for a stretch of them.' }));
  else {
    var tbl = h('table', { 'class': 'ed alias' }); tableHead(tbl, ['Owner, and the chapters they carried it in', '']);
    var tbody = h('tbody');
    rows.sort(function (x, y) { return bySpan(x.a, y.a); }).forEach(function (r) {
      var a = r.a;
      if (!APP) {
        tbody.appendChild(h('tr', {}, [h('td', {}, [h('div', { text: r.e.id }), h('div', { 'class': 'muted', text: aliasSpanText(a) })]), h('td')]));
        return;
      }
      var cs = h('select', { 'aria-label': 'Owner', style: 'width:100%;margin-bottom:4px' }); copt(cs, r.e.id);
      cs.addEventListener('change', function () {   // hand it to another character: the entry moves to that character's list
        var i = r.e.arms.indexOf(a); if (i >= 0) r.e.arms.splice(i, 1); if (!r.e.arms.length) delete r.e.arms;
        var ne = D.entities.filter(function (x) { return x.id === cs.value; })[0]; if (ne) { if (!ne.arms) ne.arms = []; ne.arms.push(a); } redo();
      });
      var del = crossBtn('Remove', function () {
        var i = r.e.arms.indexOf(a);
        if (i >= 0) r.e.arms.splice(i, 1);
        if (!r.e.arms.length) delete r.e.arms;
        redo();
      });
      tbody.appendChild(h('tr', {}, [h('td', {}, [cs, spanPicker(a, redo)]), h('td', {}, [del])]));
    });
    tbl.appendChild(tbody); body.appendChild(tbl);
    if (!rows.length) body.appendChild(h('div', { 'class': 'muted', style: 'margin-top:6px', text: 'No owners yet.' }));
    if (APP) {
      var cs2 = h('select', { 'aria-label': 'Owner', style: 'width:100%' }), sp = newSpan(), ab = h('button', { 'class': 'btn small', type: 'button', text: 'Add' });
      copt(cs2);
      ab.addEventListener('click', function () {
        var ne = aliasRec('char', cs2.value);
        if (!ne) return;
        if (!ne.arms) ne.arms = [];
        ne.arms.push(sp.stretch({ w: id, m: '' }));
        redo();
      });
      spanAddForm(body, 'Add an owner', [cs2, sp.el, ab]);
    }
  }
  body.appendChild(h('div', { 'class': 'agroup', text: 'History and notes' }));
  bodyText(body, tb, info);
}
function dropRow(body, label, build) {   // a line that is a button with ▾; pressing it opens the list underneath
  var wrap = h('div', { 'class': 'hintline', style: 'margin-top:14px' }), b = h('button', { 'class': 'btn small', type: 'button', 'aria-expanded': 'false', text: label + ' ▾' }), box = h('div', { style: 'margin-top:6px' });
  box.hidden = true;
  build(box);
  b.addEventListener('click', function () {
    box.hidden = !box.hidden;
    b.textContent = label + (box.hidden ? ' ▾' : ' ▴');
    b.setAttribute('aria-expanded', String(!box.hidden));
  });
  wrap.appendChild(b); wrap.appendChild(box); body.appendChild(wrap);
}
function bodyNotes(body, tb, info) {
  var kind = DT.kind, id = DT.id, en = dEntry(kind, id, APP), notes = en ? en.notes : [];
  if (DT.flash) DT.closed.delete(DT.flash);   // a note you just made or jumped to is open
  if (notes.length > 1) {   // fold or open every note at once
    var allClosed = notes.every(function (n) { return DT.closed.has(n.id); }), co = h('button', { 'class': 'btn small', type: 'button', text: allClosed ? 'Open all' : 'Close all' });
    co.addEventListener('click', function () {
      if (allClosed) notes.forEach(function (n) { DT.closed.delete(n.id); });
      else notes.forEach(function (n) { DT.closed.add(n.id); });
      buildDetailBody();
    });
    body.appendChild(h('div', { 'class': 'bar' }, [co]));
  }
  if (!notes.length) body.appendChild(h('div', { 'class': 'muted', style: 'margin-bottom:8px', text: 'No side notes yet. Add one here, or select words in any text column or scene and link them to a new note.' }));
  notes.forEach(function (n, i) {
    var card = h('div', { 'class': 'ncard', 'data-nid': n.id }), refs = h('div', { 'class': 'refs' });
    var head = h('div', { 'class': 'nh' }), closedN = DT.closed.has(n.id);
    var ntg = h('button', { 'class': 'btn small', type: 'button', 'aria-expanded': closedN ? 'false' : 'true', 'aria-label': (closedN ? 'Open ' : 'Fold ') + noteName(n, i), text: closedN ? '▸' : '▾' });
    ntg.addEventListener('click', function () {
      if (DT.closed.has(n.id)) DT.closed.delete(n.id);
      else DT.closed.add(n.id);
      buildDetailBody();
    });
    head.appendChild(ntg);
    if (APP) {
      var nt = h('input', { type: 'text', 'class': 'ntitle', value: n.title || '', maxlength: 120, placeholder: 'Side note ' + (i + 1) + ' — give it a name', 'aria-label': 'Name of side note ' + (i + 1) });
      nt.addEventListener('input', function () {
        var v = nt.value.trim();
        if (v) n.title = v.slice(0, 120);
        else delete n.title;
        touch({ noRender: true });
      });
      head.appendChild(nt);
    }
    else head.appendChild(h('strong', { 'class': 'ntitle', text: noteName(n, i) }));
    head.appendChild(h('span', { 'class': 'sp' }));
    if (APP) { var rm = removeBtn(function () { removeNote(en, n); }); head.appendChild(rm); }
    card.appendChild(head);
    if (closedN) {   // folded: just the heading and the first words
      var pv = stripLinks(n.text || '').replace(/\s+/g, ' ').trim();
      card.appendChild(h('div', { 'class': 'muted', style: 'font-size:12px;cursor:pointer', title: 'Open this note', text: pv ? (pv.length > 110 ? pv.slice(0, 110) + '…' : pv) : '(empty note)' }));
      card.lastChild.addEventListener('click', function () { DT.closed.delete(n.id); buildDetailBody(); }); body.appendChild(card); return;
    }
    if (APP) richEditor(card, en, function () { return n.text; }, function (v) {
      n.text = v;
      touch({ noRender: true });
    }, { placeholder: 'The side note…', label: 'Side note ' + (i + 1), links: false, small: true });
    else { var rv = h('div', { 'class': 'rich' }); markupInto(rv, n.text || '(empty note)', { plain: true }); card.appendChild(rv); }
    var rs = refsOf(en, n.id), tabLabel = function (tid) { var x = tabsFor(kind).filter(function (z) { return z.id === tid; })[0]; return x ? x.label : tid; };
    if (rs.length) {   // where this note is linked from: a dropdown
      var rt = h('button', { 'class': 'btn small', type: 'button', 'aria-expanded': 'false' }), rwrap = h('div', { 'class': 'ncm' }); refs.hidden = true;
      var rlab = function () { rt.textContent = '🔗 Linked from (' + rs.length + ')' + (refs.hidden ? ' ▾' : ' ▴'); }; rlab();
      rs.forEach(function (r) {
        var b = h('button', { type: 'button', title: 'Show it in the text (' + tabLabel(r.tab) + ')', text: '“' + r.phrase + '” · ' + tabLabel(r.tab) });
        b.addEventListener('click', function () { jumpToRef(r); });
        refs.appendChild(b);
      });
      rt.addEventListener('click', function () { refs.hidden = !refs.hidden; rt.setAttribute('aria-expanded', String(!refs.hidden)); rlab(); });
      rwrap.appendChild(rt); rwrap.appendChild(refs); card.appendChild(rwrap);
    }
    noteComments(card, n);
    body.appendChild(card);
  });
  if (APP) {
    var add = h('button', { 'class': 'btn', type: 'button', text: '＋ Add a side note' });
    add.addEventListener('click', function () {
      var e2 = dEntry(kind, id, true), nid = nextNoteId(e2);
      if (!roomForNote(e2)) return;
      e2.notes.push({ id: nid, text: '' });
      touch({ noRender: true });
      DT.flash = nid;
      buildDetailBody();
    });
    body.appendChild(add);
  }
  if (DT.flash) {
    var card2 = body.querySelector('[data-nid="' + DT.flash + '"]');
    DT.flash = null;
    if (card2) {
      card2.classList.add('flash');
      card2.scrollIntoView({ block: 'nearest' });
      var ta2 = card2.querySelector('.rte');
      if (ta2 && APP) ta2.focus();
      setTimeout(function () { card2.classList.remove('flash'); }, 1600);
    }
  }
}
function noteComments(card, n) {   // comments on a side note: a dropdown with the list and a box to add one
  var count = (n.comments || []).length, open = DT.openCmt && DT.openCmt[n.id], wrap = h('div', { 'class': 'ncm' });
  var tg = h('button', { 'class': 'btn small', type: 'button', 'aria-expanded': open ? 'true' : 'false' }), box = h('div', { 'class': 'ncmbox' });
  box.hidden = !open;
  var label = function () { var c = (n.comments || []).length; tg.textContent = '💬 Comments' + (c ? ' (' + c + ')' : '') + (box.hidden ? ' ▾' : ' ▴'); };
  var paint = function () {
    box.replaceChildren();
    (n.comments || []).forEach(function (c) {
      var ctEl = h('div', { 'class': 'ct', text: c.text }), row = h('div', { 'class': 'ncomment' }, [ctEl, h('div', { 'class': 'muted cmeta', text: (c.at ? c.at.replace('T', ' ').slice(0, 16) : '') })]);
      if (APP) { ctEl.title = 'Double-click to edit'; ctEl.addEventListener('dblclick', function () {
        var ta = h('textarea', { rows: '2', maxlength: 2000, 'aria-label': 'Edit comment' });
        ta.value = c.text;
        row.replaceChild(ta, ctEl);
        ta.focus();
        ta.select();
        var done = false;
        var fin = function (save) {
          if (done) return;
          done = true;
          var v = ta.value.trim();
          if (save && v) {
            c.text = v.slice(0, 2000);
            touch({ noRender: true });
          } paint();
        };
        ta.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' && !ev.shiftKey) {
            ev.preventDefault();
            fin(true);
          } else if (ev.key === 'Escape') fin(false);
        });
        ta.addEventListener('blur', function () { fin(true); });
      }); }
      if (APP) {
        var x = h('button', { 'class': 'btn small', type: 'button', 'aria-label': 'Remove comment', text: '✕' });
        x.addEventListener('click', function () {
          n.comments = n.comments.filter(function (q) { return q !== c; });
          if (!n.comments.length) delete n.comments;
          touch({ noRender: true });
          paint();
          label();
        });
        row.appendChild(x);
      }
      box.appendChild(row);
    });
    if (!(n.comments || []).length) box.appendChild(h('div', { 'class': 'muted', style: 'font-size:12px', text: 'No comments yet.' }));
    if (APP) {
      var inp = h('input', { type: 'text', placeholder: 'Add a comment…', maxlength: 2000, 'aria-label': 'New comment' }), add = h('button', { 'class': 'btn small', type: 'button', text: 'Add' });
      var go = function () {
        var v = inp.value.trim();
        if (!v) {
          inp.focus();
          return;
        } if (!n.comments) n.comments = [];
        n.comments.push({ id: nextId(n.comments, 'c'), text: v.slice(0, 2000), at: localISO() });
        touch({ noRender: true });
        paint();
        label();
        var i2 = box.querySelector('input');
        if (i2) i2.focus();
      };
      add.addEventListener('click', go); inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') go(); });
      box.appendChild(h('div', { 'class': 'ncadd' }, [inp, add]));
    }
  };
  tg.addEventListener('click', function () {
    box.hidden = !box.hidden;
    if (!DT.openCmt) DT.openCmt = {};
    DT.openCmt[n.id] = !box.hidden;
    tg.setAttribute('aria-expanded', String(!box.hidden));
    label();
  });
  paint(); label(); wrap.appendChild(tg); wrap.appendChild(box); card.appendChild(wrap);
}
function removeNote(en, n) {
  var used = refsOf(en, n.id).length;
  if (!confirm('Remove this side note' + (used ? ' (the ' + used + ' link' + (used > 1 ? 's' : '') + ' to it become plain text)' : '') + '? (Undo brings it back.)')) return;
  en.notes = en.notes.filter(function (x) { return x !== n; });
  var re = new RegExp('\\[([^\\[\\]\\n]{1,600})\\]\\(#n:' + n.id + '\\)', 'g');
  Object.keys(en.text).forEach(function (tid) { en.text[tid] = en.text[tid].replace(re, '$1'); });
  entryScenes(en, function (sc, tid) { sc.text = sc.text.replace(re, '$1'); });
  touch({ noRender: true }); buildDetailBody();
}
var pendingImg = {};
window.__tlImage = function (token, ok, v) {
  var cb = pendingImg[token];
  delete pendingImg[token];
  if (!cb) return;
  if (!ok) {
    toast('Could not add the picture: ' + v);
    return;
  } cb(v);
};
function sendImage(ext, b64, cb) {
  var token = rand(10);
  pendingImg[token] = cb;
  if (!toApp({ type: 'image', token: token, ext: ext, data: b64 })) {
    delete pendingImg[token];
    toast('The app could not be reached.');
  }
}
function processImage(file, cb) {
  var rd = new FileReader();
  rd.onload = function () {
    var im = new Image();
    im.onload = function () {
      var sc = Math.min(1, 1400 / Math.max(im.width, im.height)), cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(im.width * sc));
      cv.height = Math.max(1, Math.round(im.height * sc));
      cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      var png = file.type === 'image/png', url = cv.toDataURL(png ? 'image/png' : 'image/jpeg', 0.88);
      if (png && url.length > 6000000) { png = false; url = cv.toDataURL('image/jpeg', 0.85); }
      sendImage(png ? 'png' : 'jpg', url.split(',')[1], cb);
    };
    im.onerror = function () { toast('That file is not a picture the app can read.'); };
    im.src = rd.result;
  };
  rd.readAsDataURL(file);
}
function addImageFiles(files) {
  var list = Array.from(files).filter(function (f) { return /^image\//.test(f.type); }), kind = DT.kind, id = DT.id;
  if (!list.length) { toast('Choose picture files (png, jpg, gif or webp).'); return; }
  list.forEach(function (f) {
    processImage(f, function (name) {
      var e2 = dEntry(kind, id, true); if (e2.images.length >= 60) { toast('That is the most pictures one item can hold (60).'); return; }
      e2.images.push({ f: name, cap: '' }); touch({ noRender: true }); if (DT.kind === kind && DT.id === id) buildDetailBody();
    });
  });
}
var PICS_GOT = {}, PICS_FOR = '';   // which pictures of the open item the person has fetched (nothing is read from the folder until Fetch image is pressed)
function lightbox(src) {
  var back = document.activeElement, lb = h('div', { id: 'lightbox', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Picture (Escape or a click closes it)', tabindex: '-1' }, [h('img', { src: src, alt: 'The picture, full size' })]);
  lb.addEventListener('click', function () { lb.remove(); if (back && back.focus) back.focus(); });
  document.body.appendChild(lb); lb.focus();   // (focus goes into it, and back to where it was: review 2026-12-09 mac/web #37)
}
document.addEventListener('keydown', function (ev) {
  if (ev.key === 'Escape') {
    var lb = $('#lightbox');
    if (lb) {
      lb.remove();
      ev.stopPropagation();
    }
  }
}, true);
function bodyImages(body, tb, info) {
  var kind = DT.kind, id = DT.id, en = dEntry(kind, id, false), imgs = en ? en.images : [];
  // pictures fetched for another item are forgotten: each starts as captions with a Fetch image button
  if (PICS_FOR !== kind + ':' + id) {
    PICS_FOR = kind + ':' + id;
    PICS_GOT = {};
    if (SERVER && SERVER.web && window.WS && window.WS.releasePictures) window.WS.releasePictures(SERVER.story);
  }
  if (!APP) body.appendChild(h('div', { 'class': 'muted', text: imgs.length ? 'Pictures are shown in the ' + APP_NAME + ' app.' : 'No pictures yet.' }));
  if (APP) {
    var fi = h('input', { type: 'file', accept: 'image/*', multiple: 'multiple', hidden: 'hidden' }), add = h('button', { 'class': 'btn', type: 'button', text: '＋ Add a picture…' });
    add.addEventListener('click', function () { fi.click(); }); fi.addEventListener('change', function () { addImageFiles(fi.files); fi.value = ''; });
    body.appendChild(h('div', { 'class': 'bar' }, [add, fi]));
  }
  var grid = h('div', { 'class': 'thumbs' });
  imgs.forEach(function (im, i) {
    var th = h('div', { 'class': 'thumb' }), slot = h('div', { 'class': 'pslot' }), name = im.cap || 'Picture ' + (i + 1), lab = h('div', { 'class': 'plab', text: name });
    function showPicture() {   // only now is the picture read from the folder (or Drive)
      var img = h('img', { src: imgUrl(im.f), 'data-f': im.f, alt: im.cap || 'Picture ' + (i + 1), title: 'Click to enlarge' });
      img.addEventListener('click', function () { lightbox(imgUrl(im.f)); });
      slot.replaceChildren(img); if (capDiv) capDiv.hidden = false;
    }
    var capDiv = null;
    var get = h('button', { 'class': 'btn', type: 'button', text: 'Fetch image', title: 'Fetch this picture from the folder', 'aria-label': 'Fetch the picture: ' + name });
    get.addEventListener('click', function () { PICS_GOT[im.f] = true; showPicture(); });
    slot.appendChild(h('div', { 'class': 'pget' }, [lab, get]));
    th.appendChild(slot);
    if (APP) {
      var x = h('button', { 'class': 'x', type: 'button', 'aria-label': 'Remove this picture', title: 'Remove this picture (the file stays in user-data/images)', text: '✕' });
      x.addEventListener('click', function () {
        var e2 = dEntry(kind, id, true);
        e2.images = e2.images.filter(function (z) { return z !== im; });
        touch({ noRender: true });
        buildDetailBody();
      });
      var cap = h('input', { type: 'text', value: im.cap || '', maxlength: 200, placeholder: 'Caption', 'aria-label': 'Caption' });
      cap.addEventListener('input', function () {
        im.cap = cap.value;
        lab.textContent = im.cap || 'Picture ' + (i + 1);
        touch({ noRender: true });
      });
      th.appendChild(x); th.appendChild(cap);
    } else if (im.cap) { capDiv = h('div', { 'class': 'muted', style: 'font-size:12px', text: im.cap, hidden: 'hidden' }); th.appendChild(capDiv); }
    if (PICS_GOT[im.f]) showPicture();   // already fetched for this item: keep it shown when the panel redraws
    grid.appendChild(th);
  });
  body.appendChild(grid);
  if (APP) {
    var dz = h('div', { 'class': 'dropzone', text: imgs.length ? 'Drop more pictures here' : 'Drop pictures here, or use “Add a picture…”' });
    dz.addEventListener('dragover', function (ev) {
      if (ev.dataTransfer && Array.from(ev.dataTransfer.types || []).indexOf('Files') >= 0) {
        ev.preventDefault();
        dz.classList.add('over');
      }
    });
    dz.addEventListener('dragleave', function () { dz.classList.remove('over'); });
    dz.addEventListener('drop', function (ev) {
      ev.preventDefault();
      dz.classList.remove('over');
      if (ev.dataTransfer && ev.dataTransfer.files) addImageFiles(ev.dataTransfer.files);
    });
    body.appendChild(dz);
  }
}
var TAB_TYPE_WORDS = { text: 'Text', plot: 'Scenes (plot)', notes: 'Side notes', images: 'Pictures', appearances: 'Appearances (who and what is in it)', weapons: 'Belongings carried (by chapter)', owners: 'Owners (who carried it, by chapter)', foreshadow: 'Callbacks (setups and payoffs)', aliases: 'Aliases (other names, by chapter)' };
function openTabsDialog(kind) { fillTabs(kind); showDlg('#dlgTabs'); }
function afterTabsChange(kind) {
  touch({ noRender: true });
  if (DT.kind === kind) {
    var tabs = D.tabs[kind];
    if (!tabs.some(function (x) { return x.id === DT.tab; })) DT.tab = tabs[0].id;
    buildDetailTabs();
    buildDetailBody();
  }
}
function tabsSection(kind, body, refresh) {   // the columns of one kind (tabs of its details panel) in `body`
  var words = { episode: 'chapters', char: 'characters', weapon: 'belongings', place: 'locations' }, tabs = D.tabs[kind];
  body.appendChild(h('p', { 'class': 'muted', text: 'These are the tabs of the details panel for ' + words[kind] + '. Rename them, put them in a different order, remove the ones you do not need, or add your own.' }));
  var tb = h('table', { 'class': 'ed' }); tableHead(tb, ['Column', 'Kind', 'Also used for', '', '']);
  var tbody = h('tbody'), cat = allColumns();
  tabs.forEach(function (tab, i) {
    // a column has one name everywhere
    var nm = h('input', { type: 'text', value: tab.label, maxlength: 40, 'aria-label': 'Column name' });
    nm.addEventListener('change', function () {
      var v = nm.value.trim();
      if (v) {
        DKINDS.forEach(function (k) {
          D.tabs[k].forEach(function (x) { if (x.id === tab.id) x.label = v; });
        });
        afterTabsChange(kind);
        refresh();
      } else nm.value = tab.label;
    });
    var mv = [h('button', { 'class': 'btn small', type: 'button', text: '▲', 'aria-label': 'Move up' }), h('button', { 'class': 'btn small', type: 'button', text: '▼', 'aria-label': 'Move down' })];
    mv[0].addEventListener('click', function () {
      if (swap(tabs, i, i - 1)) {
        afterTabsChange(kind);
        refresh();
      }
    });
    mv[1].addEventListener('click', function () {
      if (swap(tabs, i, i + 1)) {
        afterTabsChange(kind);
        refresh();
      }
    });
    var del = removeBtn();
    del.addEventListener('click', function () {
      if (tabs.length < 2) { alert('Keep at least one column.'); return; }
      var used = Object.keys(D.details || {}).filter(function (k) { return k.indexOf(kind + ':') === 0 && (D.details[k].text[tab.id] || (D.details[k].scenes && D.details[k].scenes[tab.id])); }).length;
      if (!confirm('Remove the column “' + tab.label + '”' + (used ? ' and what you wrote in it for ' + used + ' item' + (used > 1 ? 's' : '') : '') + '? (Undo brings it back.)')) return;
      Object.keys(D.details || {}).forEach(function (k) {
        if (k.indexOf(kind + ':') === 0) {
          delete D.details[k].text[tab.id];
          if (D.details[k].scenes) delete D.details[k].scenes[tab.id];
        }
      });
      tabs.splice(i, 1); afterTabsChange(kind); refresh();
    });
    var info = cat.filter(function (c) { return c.id === tab.id; })[0], others = info ? info.kinds.filter(function (k) { return k !== kind; }).map(function (k) { return KIND_WORDS[k]; }).join(', ') : '';
    tbody.appendChild(h('tr', {}, [h('td', {}, [nm]), h('td', { 'class': 'muted', text: TAB_TYPE_WORDS[tab.type] || 'Text' }), h('td', { 'class': 'muted', style: 'font-size:12px', text: others || '(only here)' }), h('td', { style: 'white-space:nowrap' }, mv), h('td', {}, [del])]));
  });
  tb.appendChild(tbody); body.appendChild(tb);
  var addb = h('button', { 'class': 'btn', type: 'button', text: '＋ Add a column…' });
  addb.addEventListener('click', function () {
    openAddColumn(kind, addb, function () {
      afterTabsChange(kind);
      refresh();
    });
  });
  body.appendChild(h('div', { 'class': 'addrow' }, [addb]));
  body.appendChild(h('p', { 'class': 'muted', style: 'font-size:12px;margin-top:8px', text: 'A column has the same name everywhere it is used, so renaming it here renames it for every kind. Removing it only removes it from ' + words[kind] + '.' }));
  var rs = h('button', { 'class': 'btn small', type: 'button', style: 'margin-top:12px', text: 'Back to the default columns' });
  rs.addEventListener('click', function () {
    if (!confirm('Put the default columns back? Text written in columns that are not in the default set stays saved but is hidden.')) return;
    D.tabs[kind] = DEFAULT_TABS[kind].map(function (x) { return Object.assign({}, x); });
    afterTabsChange(kind);
    refresh();
  });
  body.appendChild(rs);
}
function fillTabs(kind) {
  var words = { episode: 'chapters', char: 'characters', weapon: 'belongings', place: 'locations' }, dlg = $('#dlgTabs'), sh = dlgShell(dlg, 'Columns for ' + words[kind]);
  tabsSection(kind, sh.body, function () { fillTabs(kind); }); sh.restore();
}
var CL_OPEN = {};   // which sections of the all-kinds Columns dialog are open
function fillAllTabs() {   // Elements ▸ Columns…: every kind's columns, one dropdown section each (like Groups)
  var dlg = $('#dlgTabs'), sh = dlgShell(dlg, 'Columns'), body = sh.body;
  body.appendChild(h('p', { 'class': 'muted', text: 'The columns (tabs) of the details panel, for each kind of thing. Open a section to rename its columns, reorder them, add or remove them.' }));
  [['episode', 'Chapters'], ['char', 'Characters'], ['weapon', 'Belongings'], ['place', 'Locations']].forEach(function (k) {
    var det = h('details', { 'class': 'gsec' }, [h('summary', { text: k[1] + ' · ' + D.tabs[k[0]].length + ' columns' })]);
    if (CL_OPEN[k[0]]) det.open = true;
    det.addEventListener('toggle', function () { CL_OPEN[k[0]] = det.open; });
    body.appendChild(det); tabsSection(k[0], det, fillAllTabs);
  });
  sh.restore();
}
function openAllColumns() { fillAllTabs(); showDlg('#dlgTabs'); }

