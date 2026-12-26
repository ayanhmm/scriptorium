/* ---------- state ---------- */
var OPEN_CUTS = [];   // limits the story on disk goes past: it cannot be shown whole, so saving stays off
var D; try { D = validateData(EMBEDDED, OPEN_CUTS); } catch (e) { D = EMBEDDED; }
if (OPEN_CUTS.length) setTimeout(function () { toast('This story holds more than Scriptorium keeps (' + OPEN_CUTS[0] + '), so saving is off: the full version on disk is left as it is.'); }, 800);
var S = { rel: false, plotOn: new Set(), extra: new Set(), chapFocus: '', tableMode: 'pos', tableKinds: new Set(['char', 'weapon', 'place', 'episode']), tableEmpty: false, tabPref: {}, filterOn: new Set(), hoverIds: [], hoverKey: '', sel: null, dragEnt: null, blackEnt: new Set(), hidden: new Set(), hiddenEnt: new Set(), names: true, edit: false, armed: null, follow: new Set(), hover: null, hoverEnt: null, table: false };
var UI = { collapsed: { scene: true, edit: false, filters: true, format: true, side: true, cap: true }, fsec: {}, cfold: {}, focus: false };   // side panels start folded; edit and cap as they always were
// FOLDS_V marks the saved choices made since panels and Cast groups start folded. Saved choices without it (older ones) keep
// everything but those folds: the panels and every Cast group start folded once, and from then on what the person does is kept.
// UI.cfold[kind + ':' + group]: false = open (saved as such), true or no entry = folded.
var FOLDS_V = 2;
var G = { colW: 64, slotH: 11, padY: 5, goneH: 28, bottom: 30, leftW: 0, topH: 0, auto: true };   // auto: columns and rows fill the window, until you zoom.
  //   // leftW / topH: 0 = sized automatically; otherwise the width of the place names / height of the chapter names you dragged to
UI.sideW = 262; UI.detailW = 410;
(function loadPrefs() {
  var p = PREFS || {};
  if (Array.isArray(p.hidden)) S.hidden = new Set(p.hidden);
  if (Array.isArray(p.hiddenEnt)) S.hiddenEnt = new Set(p.hiddenEnt);
  if (Array.isArray(p.extra)) S.extra = new Set(p.extra);
  if (typeof p.boardZoom === 'number') S.boardZ = clamp(p.boardZoom, 0.4, 2);
  if (typeof p.relZoom === 'number') S.relZ = clamp(p.relZoom, 0.3, 2.5);
  if (p.relBel === 'grey' || p.relBel === 'hide') S.relBel = p.relBel;
  if (p.wrAll === true) S.wrAll = true;
  if (p.xprefs && typeof p.xprefs === 'object' && !Array.isArray(p.xprefs)) S.xprefs = p.xprefs;   // what each add-on view keeps of how it was left (the map: which map, zoom, layers shown)
  if (typeof p.wrZoom === 'number') S.wrZoom = clamp(p.wrZoom, 0.6, 2.6);
  if (Array.isArray(p.blackEnt)) S.blackEnt = new Set(p.blackEnt);
  if (p.showWeapons === false) S.hidden.add('_w');
  if (Array.isArray(p.filterOn)) S.filterOn = new Set(p.filterOn);
  if (p.tabPref && typeof p.tabPref === 'object') S.tabPref = p.tabPref;
  if (typeof p.tableMode === 'string') S.tableMode = p.tableMode;
  if (typeof p.chapFocus === 'string') S.chapFocus = p.chapFocus;
  if (p.names === false) S.names = false;
  if (p.story === true) S.story = true;
  if (p.split === true) S.split = true;
  if (Array.isArray(p.plotOn)) S.plotOn = new Set(p.plotOn);
  var marked = p.foldsV === FOLDS_V;   // older saved choices: the folds below start as they do on a first visit, once
  if (marked && p.cfold && typeof p.cfold === 'object') Object.keys(p.cfold).forEach(function (k) { if (typeof p.cfold[k] === 'boolean') UI.cfold[k] = p.cfold[k]; });
  if (p.collapsed && typeof p.collapsed === 'object') Object.keys(UI.collapsed).forEach(function (k) {
    if (typeof p.collapsed[k] === 'boolean' && (marked || !(k === 'side' || k === 'format' || k === 'scene'))) UI.collapsed[k] = p.collapsed[k];
  });
  if (typeof p.colW === 'number' && typeof p.slotH === 'number' && !(p.colW === 64 && p.slotH === 11)) G.auto = false;   // (64 and 11: the sizes a chart that was never zoomed used to be saved with)
  if (typeof p.colW === 'number') G.colW = clamp(p.colW, 18, 200);
  if (typeof p.slotH === 'number') G.slotH = clamp(p.slotH, 5, 32);
  if (typeof p.leftW === 'number') G.leftW = p.leftW ? clamp(p.leftW, 90, 520) : 0;
  UI.placesFold = p.placesFold === true;   // the chart's Locations column, folded to initials
  if (typeof p.topH === 'number') G.topH = p.topH ? clamp(p.topH, 40, 320) : 0;
  if (typeof p.sideW === 'number') UI.sideW = clamp(p.sideW, 180, 600);
  if (typeof p.detailW === 'number') UI.detailW = clamp(p.detailW, 280, 1000);
  document.documentElement.style.setProperty('--detailW', UI.detailW + 'px');
  document.documentElement.style.setProperty('--sideW', UI.sideW + 'px');
})();
function keepPrefs(json) { try { localStorage.setItem('scriptorium:prefs:' + SERVER.story, json); } catch (e) {} }   // how this browser shows this story
function persistPrefs() {
  if (!APP) return;
  keepPrefs(JSON.stringify({ hidden: Array.from(S.hidden), hiddenEnt: Array.from(S.hiddenEnt), extra: Array.from(S.extra), boardZoom: S.boardZ || 1, relZoom: S.relZ || 1, relBel: S.relBel || 'show', xprefs: S.xprefs || {}, view: viewKey(), wrAll: !!S.wrAll, wrZoom: S.wrZoom || 1, blackEnt: Array.from(S.blackEnt), filterOn: Array.from(S.filterOn), tabPref: S.tabPref, tableMode: S.tableMode, chapFocus: S.chapFocus, story: !!S.story, split: !!S.split, plotOn: Array.from(S.plotOn), names: S.names, edit: S.edit,
    theme: document.documentElement.getAttribute('data-theme') || '', collapsed: UI.collapsed, placesFold: !!UI.placesFold, cfold: UI.cfold, foldsV: FOLDS_V, colW: G.auto ? 64 : G.colW, slotH: G.auto ? 11 : G.slotH, leftW: G.leftW, topH: G.topH, sideW: UI.sideW, detailW: UI.detailW }));
  if (typeof scheduleViewUrl === 'function') scheduleViewUrl();   // (the filters are in the address too: views/menu-addresses.js)
}

