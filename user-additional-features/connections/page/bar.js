/* ---------- the connections page add-on: the bar along its top. Everything that can be put on the page is behind one button, ＋ Add. ---------- */
function relAddMenu(anchor) {   // characters by group (or a whole group at once), then belongings, with a box to find one
  var groups = CGROUPS.map(function (g) { return { label: g.label, all: true, list: Array.from(ENT.values()).filter(function (e) { return e.group === g.id && !D.relpos[e.id]; }) }; });
  WGROUPS.concat([{ id: '', label: '' }]).forEach(function (g) { groups.push({ label: g.label ? 'Belongings: ' + g.label : 'Belongings', list: Array.from(WEP.values()).filter(function (w) { return (w.group || '') === g.id && !D.relpos[w.id]; }) }); });
  groups = groups.filter(function (g) { return g.list.length; });
  if (!groups.length) { toast('Every character and belonging is on the page already.'); return; }
  openPop(anchor, 'Add to this page', function (pop) {
    var find = h('input', { type: 'search', 'class': 'radd-find', placeholder: 'Find a character or belonging…', 'aria-label': 'Find a character or belonging' }), box = h('div', { 'class': 'radd cap-list' });
    var fill = function () {
      var q = find.value.trim().toLowerCase(); box.replaceChildren();
      groups.forEach(function (g) {
        var list = g.list.filter(function (e) { return !q || (typeof textMatches === 'function' ? textMatches(q, e.name) : e.name.toLowerCase().indexOf(q) >= 0); }); if (!list.length) return;   // the page's search (é finds e), when it has one
        var head = h('div', { 'class': 'radd-head' }, [h('span', { text: g.label })]);
        if (g.all && !q && list.length > 1) {
          var all = h('button', { type: 'button', 'class': 'radd-all', title: 'Put every character of this group on the page', text: 'Add all ' + list.length });
          all.addEventListener('click', function () { closePop(); list.forEach(function (e) { relAdd(e.id); }); relTidy(); });
          head.appendChild(all);
        }
        box.appendChild(head);
        list.forEach(function (e) { var it = menuItem(e.name, function () { closePop(); relAdd(e.id); touch({ noRender: true }); buildRel(); }); it.setAttribute('data-id', e.id); box.appendChild(it); });
      });
      if (!box.childNodes.length) box.appendChild(h('div', { 'class': 'muted radd-head', text: 'Nothing by that name.' }));
    };
    find.addEventListener('input', fill); fill();
    pop.appendChild(find); pop.appendChild(box); setTimeout(function () { find.focus(); }, 0);
  }, false, true);
}
function relBar() {
  var bar = h('div', { 'class': 'rbar' }), btn = function (words, tip, fn) { var b = h('button', { 'class': 'btn small', type: 'button', title: tip, text: words }); b.addEventListener('click', function () { fn(b); }); return b; };
  var add = btn('＋ Add ▾', 'Add: put a character, a whole group or a belonging on this page', relAddMenu); add.setAttribute('aria-haspopup', 'menu');
  var bel = h('select', { 'aria-label': 'Belongings on this page', title: 'Show the belongings, grey them out so the characters stand out, or hide them' });
  [['show', 'Belongings: shown'], ['grey', 'Belongings: greyed out'], ['hide', 'Belongings: hidden']].forEach(function (o) { bel.appendChild(h('option', { value: o[0], text: o[1] })); });
  bel.value = S.relBel || 'show';
  bel.addEventListener('change', function () { S.relBel = bel.value; persistPrefs(); buildRel(); });
  var un = btn('Undo', 'Undo the last change' + keyNote('undo'), undo), re = btn('Redo', 'Redo' + keyNote('redo'), redo);
  un.disabled = hist.length < 2; re.disabled = !future.length;
  [add, bel, btn('Tidy up', 'Arrange everything on the page: linked cards near each other', relTidy), un, re].forEach(function (x) { bar.appendChild(x); });
  return bar;
}
