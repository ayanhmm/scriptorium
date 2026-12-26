/* ---------- the left menu in a story: Home, then a button for each view; and what Site Settings and the address need to know about this page ---------- */
var STORY_VIEWS = [   // cmd: its shortcut
  { key: 'chart', go: 'chart', title: 'Timeline Chart', name: 'Chart', icon: 'chart', tint: 1, cmd: 'chart' },
  { key: 'scenes', go: 'scenes', title: 'Scene Board', name: 'Scenes', icon: 'scenes', tint: 2, cmd: 'board', addon: 'scene-board' },
  { key: 'connections', go: 'rel', title: 'Connections', name: 'Connections', icon: 'connections', tint: 4, cmd: 'connections', addon: 'connections' },
  { key: 'table', go: 'table', title: 'Table View', name: 'Table', icon: 'table', tint: 7, cmd: 'table' },
  { key: 'writing', go: 'write', title: 'Writing Desk', name: 'Writing', icon: 'writing', tint: 3, cmd: 'writing', addon: 'writing-desk' }
];
function storyViews() {   // with those of the add-ons (addOnView in switching.js: icon and tint are optional)
  var known = STORY_VIEWS.map(function (v) { return v.key; }), others = PAGE ? Object.keys(VIEWS_OF).filter(function (k) { return known.indexOf(k) < 0; }).map(function (k) { return Object.assign({ key: k }, VIEWS_OF[k]); }) : ADDON_VIEWS;   // (on another page than its own, an add-on's view is only its name and icon)
  return STORY_VIEWS.concat(others.map(function (x) { return { key: x.key, go: x.key, title: x.name, name: x.name, icon: x.icon || 'view', tint: x.tint || 5, cmd: x.key }; }));
}
function toolAlone() { return SERVER && typeof SERVER.tool === 'string' ? SERVER.tool : ''; }   // (item 30) the one view when an add-on runs on its own (its start.sh), else ''
function shownViews() {   // those the left menu offers (one turned off in Feature flags is not in it)
  var alone = toolAlone();
  return storyViews().filter(function (v) { return alone ? v.key === alone : !v.addon || !SERVER || (SERVER.off || []).indexOf(v.addon) < 0; });
}
function buildStoryMenu() {
  var alone = toolAlone();
  var home = APP && !alone ? [{ key: 'home', id: 'homeBtn', name: 'Home', title: 'Home: all your stories', img: '/icon-192.png', icon: 'home', href: '/', go: function () { confirmLeave(function () { location.href = '/'; }); } }] : [];   // (a read-only copy has no stories screen)
  buildSideMenu([home, shownViews().map(function (v) {
    return { key: v.key, view: true, name: v.name, title: v.title, cmd: v.cmd, icon: v.icon, tint: v.tint, href: SERVER ? '/story/' + encodeURIComponent(SERVER.story) + '/' + v.key : '', go: function () { closePop(); goView(v.go); } };
  })]);
}
function guideForView() {   // the part of the guide about the view on screen (docs/guide/)
  return { chart: '02-the-chart', scenes: '07-scenes-board-and-maps', connections: '07-scenes-board-and-maps', map: '07-scenes-board-and-maps', table: '05-finding-your-way', writing: '06-details-panel' }[viewKey()] || '';
}
SITE = { server: !!SERVER, root: SERVER ? SERVER.root : '', writer: SERVER ? SERVER.writer : '', setTheme: setTheme, here: function () { return viewHref(PAGE); }, guidePart: guideForView,
  autosave: function () { return AUTO.min; }, setAutosave: SERVER ? setAutosave : null, again: function () { goPage(location.pathname + location.search); },   // (again: this page anew, with its edits not saved yet)
  leave: function (to) {   // to the guide: the unsaved edits stay with this tab, and that page asks before the tab is closed on them
    closePop(); blurActive();
    try { sessionStorage.setItem('scriptorium:unsaved', dirty ? '1' : ''); } catch (e) {}
    goPage(to);
  } };
$('#settingsBtn').addEventListener('click', function () {
  var items = [['settings', 'Site Settings…', openSettings]];
  if (SERVER) items.push(['transfer', 'Import and export…', openTransfer], ['restore', 'Restore a previous version…', openRestore]);
  items.push(['search', 'Go to anything…', openQuick]);
  if (SERVER) items.push(['help', 'Guide', function () { openGuide(guideForView()); }]);
  items.push(['help', 'Legend and help…', function () { openHelp(); }]);
  if (SERVER) items.push(null, ['tour', 'Take the tour', '/homepage']);
  openRailMenu(this, 'Settings', items);
});
function ofDetails(fn) { return function () { if (DT.kind) fn(DT.kind, DT.id); }; }
Object.assign(POPUPS, {
  search: { el: 'search', open: openSearch }, help: { el: 'dlgHelp', open: function (part) { openHelp(part === 'ai' ? 'ai' : 'legend'); } },
  chapters: { el: 'dlgMoments', open: openMoments }, locations: { el: 'dlgPlaces', open: openPlaces }, characters: { el: 'dlgChars', open: openChars },
  belongings: { el: 'dlgWeap', open: openWeapons }, groups: { el: 'dlgGroups', open: openGroups }, columns: { el: 'dlgTabs', open: openAllColumns },
  storylines: { el: 'dlgPlotlines', open: function () { if (needAddon('storylines')) openPlotlines(); } }, suggestions: { el: 'dlgSug', open: function () { if (needAddon('ai-agents')) openSuggestions(); } },
  names: { el: 'dlgAlias', open: function (id) { if (D.entities.some(function (x) { return x.id === id; })) openAlias(id); } },
  filter: { el: 'dlgFilter', open: function (id) { if ((D.filters || []).some(function (x) { return x.id === id; })) openFilter(id); } },
  export: { el: 'dlgBible', open: openBible }, transfer: { el: 'dlgTransfer', open: openTransfer }, review: { el: 'dlgReview', open: openReview }, history: { el: 'dlgHistory', open: ofDetails(openHistory) }
});
