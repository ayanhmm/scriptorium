/* ---------- a page's filters and order in its address (item 7, as Pixel Studios' static/js/views and the pages' ?…): a reload, a copied link and Back come
   back to the same filters. Each page lists what it puts there in PAGE_ADDRESS[page] = { spec, get(), set(found), known(name) } (an add-on adds its own view's),
   read with menuAddressRead / written with menuAddressWrite (shell/page-menus.js): ids, never names; what is at its start is left out; an id the story
   doesn't have is left out. Changing a filter replaces the address (no new Back step: scheduleViewUrl). Opening such an address changes only how the
   page shows the story: never the story, and it is not marked unsaved. ---------- */
var PAGE_ADDRESS = {};
function idsOf(list) { return (list || []).map(function (x) { return x.id; }); }
PAGE_ADDRESS.chart = {
  spec: [['filter', 'many', []], ['storylines', 'many', []], ['focus', 'one', ''], ['hide', 'many', []], ['castsort', 'one', 'story']],
  get: function () {
    var shown = function (id, v) { return filterShown('chart', id) ? v : (Array.isArray(v) ? [] : ''); };   // (a filter turned off in Site Settings is not on)
    return { filter: shown('custom', Array.from(S.filterOn)), storylines: shown('storylines', Array.from(S.plotOn)), focus: shown('focus', S.chapFocus || ''), hide: shown('groups', Array.from(S.hidden)), castsort: sortChoice('cast') };
  },
  known: function (n) {
    return n === 'filter' ? idsOf(D.filters) : n === 'storylines' ? idsOf(D.plotlines) : n === 'focus' ? ['@open'].concat(idsOf(D.moments)) : n === 'hide' ? idsOf(D.groups).concat(['_w']) : menuOptions('cast', 'sort').map(function (o) { return o[0]; });
  },
  set: function (f) {
    if (f.filter) { S.filterOn = new Set(f.filter); if (!f.filter.length) S.extra.clear(); }
    if (f.storylines) S.plotOn = new Set(f.storylines);
    if (f.focus !== undefined) S.chapFocus = f.focus;
    if (f.hide) S.hidden = new Set(f.hide);
    if (f.castsort) sortChoice('cast', f.castsort);
  }
};
PAGE_ADDRESS.table = {
  spec: [['show', 'one', 'pos'], ['kinds', 'many', ['char', 'weapon', 'place', 'episode']], ['empty', 'flag', false], ['sort', 'one', 'story']],
  get: function () { return { show: S.tableMode, kinds: filterShown('table', 'kinds') ? Array.from(S.tableKinds) : ['char', 'weapon', 'place', 'episode'], empty: filterShown('table', 'empty') && !!S.tableEmpty, sort: sortChoice('table') }; },
  known: function (n) {
    return n === 'show' ? ['pos'].concat(allColumns().map(function (c) { return 'col:' + c.id; })) : n === 'kinds' ? ['char', 'weapon', 'place', 'episode'] : menuOptions('table', 'sort').map(function (o) { return o[0]; });
  },
  set: function (f) { if (f.show) S.tableMode = f.show; if (f.kinds) S.tableKinds = new Set(f.kinds); if (f.empty !== undefined) S.tableEmpty = f.empty; if (f.sort) sortChoice('table', f.sort); }
};
function menuAddressParams(k) {   // what this page's address says of its filters and order now: [[name, value], …]
  var p = PAGE_ADDRESS[k]; if (!p) return [];
  try { return menuAddressWrite(p.spec, p.get()); } catch (e) { return []; }
}
function applyMenuAddress() {   // the page opened: the filters and order its address names (nothing else is touched, nothing is saved)
  var p = PAGE && PAGE_ADDRESS[PAGE];
  if (p) {
    var u = new URLSearchParams(location.search);
    try { p.set(menuAddressRead(p.spec, function (n) { return u.get(n); }, p.known)); } catch (e) {}
  }
  clearHiddenFilters();
}
function clearHiddenFilters() {   // a filter turned off in Site Settings ▸ Page menus filters nothing: no filter is left on where it can't be seen
  if (!filterShown('chart', 'custom')) { S.filterOn.clear(); S.extra.clear(); }
  if (!filterShown('chart', 'storylines') && ADDONS.storylines) S.plotOn.clear();   // (without the add-on its filter is already left alone)
  if (!filterShown('chart', 'focus')) S.chapFocus = '';
  if (!filterShown('chart', 'groups')) S.hidden.clear();
  if (!filterShown('table', 'kinds')) S.tableKinds = new Set(['char', 'weapon', 'place', 'episode']);
  if (!filterShown('table', 'empty')) S.tableEmpty = false;
  Object.keys(PAGE_ADDRESS).forEach(function (k) { if (PAGE_ADDRESS[k].off) PAGE_ADDRESS[k].off(); });
}
SITE.menus = function () { clearHiddenFilters(); persistPrefs(); derive(); renderAll(); };
