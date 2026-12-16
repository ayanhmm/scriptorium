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
