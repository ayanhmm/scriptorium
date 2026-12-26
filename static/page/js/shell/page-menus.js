/* ---------- The page menus: Sort, Contents and the filters, as in Pixel Studios (its static/js/ui/menu-options.js and card-contents.js).
   PAGE_MENUS lists every option of every page's three menus, by id: the menus draw from it, Site Settings ▸ Page menus turns each one
   on or off (menuOn), and anything else that wants them (a command palette) reads the same list. Each page:
     { name, addon (the add-on it belongs to, if any), sort: [[id, words], …] (the first is where it starts), contents: [[id, words, rule?], …],
       filters: [[id, words, addon?], …] }
   A Contents part is hidden by one small style sheet (contentsStyle), so a hidden part takes no space and nothing is drawn again:
   the page's list carries data-ct-page="<page>", each part data-ct="<part>". The name of a card always shows.
   What is picked is this browser's (localStorage): the order and the parts hidden, per page. Only how things are shown changes, never
   the stored order of anything in a story. Home, Site Settings and a story's pages include this file. ---------- */
var PAGE_MENUS = {
  home: { name: 'Home', sort: [['changed', 'Last changed'], ['newest', 'Newest'], ['oldest', 'Oldest'], ['az', 'Name A–Z'], ['za', 'Name Z–A']],
    contents: [['cover', 'Cover', '[data-ct="cover"] { display: none !important; }\n[data-ct-page="home"] .card:not(.new) { min-height: 128px; padding-top: 14px; }\n[data-ct-page="home"] .card.new { min-height: 128px; }'], ['chapters', 'Number of chapters'], ['when', 'When it was last changed'], ['buttons', 'Rename, Duplicate and Delete']], filters: [] },
  chart: { name: 'Timeline Chart', filters: [['groups', 'Show or hide groups'], ['custom', 'Custom filters'], ['storylines', 'Storylines', 'storylines'], ['focus', 'Chapter focus']] },
  cast: { name: 'Cast list', sort: [['story', 'Story order'], ['az', 'Name A–Z'], ['za', 'Name Z–A']] },
  table: { name: 'Table View', sort: [['story', 'Story order'], ['az', 'Name A–Z'], ['za', 'Name Z–A']], filters: [['kinds', 'Kinds of item'], ['empty', 'Items where it is empty']] },
  scenes: { name: 'Scene Board', addon: 'scene-board', filters: [['status', 'Status'], ['storyline', 'Storyline']],
    contents: [['place', 'Where it happens'], ['storylines', 'Storylines'], ['status', 'Status colour', '.bcard { border-left-color: var(--baseline) !important; }']] }
};
var MENU_KINDS = [['filters', 'Filters'], ['sort', 'Sort'], ['contents', 'Contents']];
function menuStore(key, value) {   // one JSON value kept in the browser (nothing when it keeps nothing, or it is damaged)
  try {
    if (value === undefined) { var v = JSON.parse(localStorage.getItem('scriptorium:' + key) || 'null'); return v && typeof v === 'object' ? v : null; }
    if (value === null) localStorage.removeItem('scriptorium:' + key); else localStorage.setItem('scriptorium:' + key, JSON.stringify(value));
  } catch (e) {}
  return null;
}
function menuAddonOn(addon) {   // is an add-on on? (a story's page lists the add-ons that page has: a view's own add-on is only on its own page)
  var on = typeof ADDONS === 'object' && ADDONS ? ADDONS : window.__ADDONS;
  return !addon || !on || !!on[addon];
}
// Site Settings ▸ Page menus: is an option shown in its menu? Everything is, until turned off there.
function menuOn(page, kind, id) { var m = menuStore('pagemenus') || {}; return m[page + '.' + kind + '.' + id] !== false; }
function menuOnSet(page, kind, id, on) { var m = menuStore('pagemenus') || {}; if (on) delete m[page + '.' + kind + '.' + id]; else m[page + '.' + kind + '.' + id] = false; menuStore('pagemenus', Object.keys(m).length ? m : null); contentsStyle(); }
function menuReset() { menuStore('pagemenus', null); contentsStyle(); }
function menuOptions(page, kind) { var p = PAGE_MENUS[page]; return ((p && p[kind]) || []).filter(function (o) { return menuOn(page, kind, o[0]) && menuAddonOn(kind === 'filters' ? o[2] : ''); }); }
function filterShown(page, id) { return menuOptions(page, 'filters').some(function (o) { return o[0] === id; }); }
/* ---------- Site Settings ▸ Page menus (SITE_SETTINGS, shell/site-settings.js): a switch for each option, and Restore defaults ---------- */
function menuSettingList() {   // every page whose add-on is on, every option of its menus (an add-on's filter only while it is on): [{ page, kind, id, words, on }]
  var out = [];
  Object.keys(PAGE_MENUS).forEach(function (page) {
    var p = PAGE_MENUS[page]; if (!menuAddonOn(p.addon)) return;
    MENU_KINDS.forEach(function (k) {
      (p[k[0]] || []).forEach(function (o) {
        if (k[0] !== 'filters' || menuAddonOn(o[2])) out.push({ page: page, kind: k[0], id: o[0], words: p.name + ' ▸ ' + k[1] + ' ▸ ' + o[1], on: menuOn(page, k[0], o[0]), menu: k[1] });
      });
    });
  });
  return out;
}
function menuSettingRows(redraw) {   // [[words, switch], …]
  return menuSettingList().map(function (o) {
    var key = o.page + '.' + o.kind + '.' + o.id;
    var b = h('button', { type: 'button', role: 'switch', 'class': 'ss-switch', 'aria-checked': String(o.on), 'aria-label': o.words, title: (o.on ? 'Shown in the ' : 'Hidden from the ') + o.menu + ' menu (click to change)', 'data-menu-opt': key }, [h('span', { 'class': 'ss-knob' })]);
    b.addEventListener('click', function () { menuOnSet(o.page, o.kind, o.id, !o.on); menusChanged(); redraw(); var again = document.querySelector('[data-menu-opt="' + key + '"]'); if (again) again.focus({ preventScroll: true }); });
    return [o.words, b];
  });
}
function menuRestoreButton() {
  var b = h('button', { type: 'button', 'class': 'btn', 'data-menu-restore': '1', text: 'Restore defaults', title: 'Show every option of every page menu again' });
  b.addEventListener('click', function () { menuReset(); menusChanged(); drawSettings(); });
  return h('p', {}, [b]);
}
function menusChanged() {
  contentsStyle(); Array.prototype.forEach.call(document.querySelectorAll('.pm-menu[open]'), function (m) { m.open = false; });   // (one left open would keep offering what is off)
  if (typeof SITE === 'object' && SITE && SITE.menus) SITE.menus();   // the page behind Site Settings follows at once
}
/* ---------- Sort ---------- */
function sortChoice(page, id) {   // the order a page is shown in: the one picked, while it is still offered; else where its list starts
  var all = (PAGE_MENUS[page] || {}).sort || [], start = all.length ? all[0][0] : '';
  if (id !== undefined) { var m = menuStore('sort') || {}; if (id && id !== start) m[page] = id; else delete m[page]; menuStore('sort', Object.keys(m).length ? m : null); return id; }
  var v = (menuStore('sort') || {})[page];
  return menuOptions(page, 'sort').some(function (o) { return o[0] === v; }) ? v : start;
}
function byWords(a, b) { return String(a).localeCompare(String(b), undefined, { sensitivity: 'base', numeric: true }); }
function sortNamed(list, by, nameOf) {   // a copy of the list by name (az, za); any other order: as it is. Equal names keep their places.
  var out = list.map(function (x, i) { return { x: x, i: i }; });
  if (by === 'az' || by === 'za') out.sort(function (p, q) { var c = byWords(nameOf(p.x), nameOf(q.x)); return (by === 'za' ? -c : c) || p.i - q.i; });
  return out.map(function (p) { return p.x; });
}
function knownTime(v) { return typeof v === 'number' && isFinite(v) && v > 0 ? v : null; }
function sortStories(list, by) {   // the stories on Home: { title, modified, created }. A date that isn't known puts the story last (in the order it came), never a made-up date.
  if (by === 'az' || by === 'za') return sortNamed(list, by, function (s) { return s.title || ''; });
  if (by !== 'changed' && by !== 'newest' && by !== 'oldest') return list.slice();
  var field = by === 'changed' ? 'modified' : 'created', down = by !== 'oldest';
  var out = list.map(function (x, i) { return { x: x, i: i, t: knownTime(x[field]) }; });
  out.sort(function (p, q) {
    if (p.t === null || q.t === null) return p.t === q.t ? p.i - q.i : p.t === null ? 1 : -1;
    return (down ? q.t - p.t : p.t - q.t) || p.i - q.i;
  });
  return out.map(function (p) { return p.x; });
}
/* ---------- Contents ---------- */
function contentsHidden(page) {   // the parts hidden on a page (a part whose option is turned off in Site Settings shows, as at the start)
  var off = (menuStore('contents') || {})[page];
  return (Array.isArray(off) ? off : []).filter(function (id) { return menuOptions(page, 'contents').some(function (o) { return o[0] === id; }); });
}
function contentsSet(page, hidden) { var m = menuStore('contents') || {}; if (hidden.length) m[page] = hidden; else delete m[page]; menuStore('contents', Object.keys(m).length ? m : null); contentsStyle(); }
function contentsRules() {
  var out = [];
  Object.keys(PAGE_MENUS).forEach(function (page) {
    var all = PAGE_MENUS[page].contents || [];
    contentsHidden(page).forEach(function (id) {
      var o = all.filter(function (x) { return x[0] === id; })[0], at = '[data-ct-page="' + page + '"] ';
      out.push(o[2] ? at + o[2] : at + '[data-ct="' + id + '"] { display: none !important; }');
    });
  });
  return out.join('\n');
}
function contentsStyle() {
  if (typeof document === 'undefined') return;
  var st = document.getElementById('ct-style');
  if (!st) { st = document.createElement('style'); st.id = 'ct-style'; document.head.appendChild(st); }
  st.textContent = contentsRules();
}
contentsStyle();
/* ---------- the two buttons: Sort (pick one order) and Contents (tick the parts a card shows) ---------- */
function pageMenuButton(kind, page, done) {   // a small menu that drops down under its button; done(): what was picked changed. Null when there is nothing to pick.
  var opts = menuOptions(page, kind); if (kind === 'sort' ? opts.length < 2 : !opts.length) return null;
  var words = kind === 'sort' ? 'Sort' : 'Contents';
  var d = h('details', { 'class': 'pm-menu', 'data-menu': kind, 'data-page': page });
  var sum = h('summary', { title: kind === 'sort' ? 'Sort: the order they are shown in' : 'Contents: what each card shows', 'aria-label': words });
  sum.appendChild(lineIcon(kind === 'sort' ? 'sort' : 'contents', 17)); sum.appendChild(h('span', { 'class': 'pm-word', text: words }));
  var pop = h('div', { 'class': 'pm-pop', role: 'group', 'aria-label': words });
  d.appendChild(sum); d.appendChild(pop);
  var fill = function () {
    pop.replaceChildren();
    if (kind === 'sort') {
      var cur = sortChoice(page);
      opts.forEach(function (o) {
        var on = o[0] === cur, b = h('button', { type: 'button', 'class': 'pm-opt' + (on ? ' on' : ''), role: 'menuitemradio', 'aria-checked': String(on), 'data-id': o[0], title: 'Show them by ' + o[1].toLowerCase() });
        b.appendChild(h('span', { 'class': 'pm-tick', text: on ? '✓' : '' })); b.appendChild(document.createTextNode(o[1]));
        b.addEventListener('click', function () { sortChoice(page, o[0]); d.open = false; fill(); done(o[0]); if (typeof scheduleViewUrl === 'function') scheduleViewUrl(); });
        pop.appendChild(b);
      });
      sum.classList.toggle('on', cur !== PAGE_MENUS[page].sort[0][0]);
      return;
    }
    var off = contentsHidden(page), name = h('label', { 'class': 'pm-opt pm-fixed', title: 'A card always shows its name' }), nb = h('input', { type: 'checkbox' });
    nb.checked = true; nb.disabled = true; name.appendChild(nb); name.appendChild(document.createTextNode(' Name'));
    pop.appendChild(name);
    opts.forEach(function (o) {
      var l = h('label', { 'class': 'pm-opt' }), cb = h('input', { type: 'checkbox', 'data-ct-opt': o[0] });
      cb.checked = off.indexOf(o[0]) < 0;
      cb.addEventListener('change', function () { contentsSet(page, Array.prototype.filter.call(pop.querySelectorAll('[data-ct-opt]'), function (c) { return !c.checked; }).map(function (c) { return c.getAttribute('data-ct-opt'); })); sum.classList.toggle('on', contentsHidden(page).length > 0); done(); });
      l.appendChild(cb); l.appendChild(document.createTextNode(' ' + o[1])); pop.appendChild(l);
    });
    var all = h('button', { type: 'button', 'class': 'pm-all', text: 'Show everything', title: 'Show every part on the cards again' });
    all.addEventListener('click', function () { contentsSet(page, []); fill(); done(); });
    pop.appendChild(all);
    sum.classList.toggle('on', off.length > 0);
  };
  fill();
  d.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && d.open) { ev.stopPropagation(); d.open = false; sum.focus(); } });
  return d;
}
if (typeof document !== 'undefined') document.addEventListener('mousedown', function (ev) {   // a press anywhere else shuts an open one
  Array.prototype.forEach.call(document.querySelectorAll('.pm-menu[open]'), function (m) { if (!m.contains(ev.target)) m.open = false; });
});
/* ---------- in the address: a page's filters and order, by ids, so a reload, a link and Back come to the same place ----------
   spec: [[name in the address, 'one' | 'many' | 'flag', the start value]]. What is at its start is left out; an id that isn't known is left out. */
function menuAddressWrite(spec, state) {
  var out = [];
  spec.forEach(function (s) {
    var v = state[s[0]];
    if (s[1] === 'many') { v = (v || []).slice().sort(); if (v.join(',') !== (s[2] || []).slice().sort().join(',')) out.push([s[0], v.join(',') || '-']); }
    else if (s[1] === 'flag') { if (!!v !== !!s[2]) out.push([s[0], v ? '1' : '0']); }
    else if (v && v !== s[2]) out.push([s[0], String(v)]);
  });
  return out;
}
function menuAddressRead(spec, get, known) {   // get(name): its value in the address or null; known(name): the ids that exist now. Only what the address names is answered.
  var out = {};
  spec.forEach(function (s) {
    var v = get(s[0]); if (v === null || v === undefined) return;
    var ok = known ? known(s[0]) : null;
    if (s[1] === 'many') out[s[0]] = v === '-' ? [] : String(v).split(',').filter(function (x) { return x && (!ok || ok.indexOf(x) >= 0); });
    else if (s[1] === 'flag') { if (v === '1' || v === '0') out[s[0]] = v === '1'; }
    else if (!ok || ok.indexOf(v) >= 0) out[s[0]] = v;
  });
  return out;
}
