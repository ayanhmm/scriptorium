// a browser also remembers it for the stories screen and for stories with no choice of their own
function setTheme(mode) {
  if (mode === 'light' || mode === 'dark') document.documentElement.setAttribute('data-theme', mode);
  else document.documentElement.removeAttribute('data-theme');
  if (SERVER) {
    try { localStorage.setItem('scriptorium:theme', mode === 'light' || mode === 'dark' ? mode : 'system'); } catch (e) {}
  } persistPrefs();
  renderAll();
}
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { renderAll(); }); } catch (e) {}
if (APP && PREFS.theme) document.documentElement.setAttribute('data-theme', PREFS.theme);
// a story never set: the browser's last choice
else if (SERVER && PREFS.theme === undefined) {
  try {
    var gth = localStorage.getItem('scriptorium:theme');
    if (gth === 'light' || gth === 'dark') document.documentElement.setAttribute('data-theme', gth);
  } catch (e) {}
}
if (!APP) { $('#editBtn2').hidden = true; }
$('#saveBtn').hidden = !APP;
$('#saveBtn').addEventListener('click', saveNow);
updateSaveBtn();
setTimeout(runChecks, 1200);
setTimeout(startPresence, 1500);
autosaveLoad();
if (NATIVE) toApp({ type: 'state', autosave: AUTO.min });
$('#presence').addEventListener('click', function () { openPresence(this); });
window.addEventListener('pagehide', function () { if (PRES.timer) presenceTick(true); });
$('#saveState').addEventListener('click', function () { if (this.classList.contains('canReview')) openReview(); });
$('#saveState').addEventListener('keydown', function (ev) { if ((ev.key === 'Enter' || ev.key === ' ') && this.classList.contains('canReview')) { ev.preventDefault(); openReview(); } });
if (SERVER) {   // the browser version: the File menu button, shortcuts that do not clash with the browser's own, and a warning before leaving unsaved work
  $('#fileBtn').hidden = false; $('#fileBtn').addEventListener('click', function () { openFileMenu($('#fileBtn')); });
  var ALT = { KeyE: 'edit', KeyJ: 'board', KeyT: 'table', KeyW: 'writing', KeyB: 'blackout', KeyH: 'hide', KeyF: 'focus' };   // Alt (Option) + letter
  document.addEventListener('keydown', function (ev) {
    if (!ev.altKey || ev.metaKey || ev.ctrlKey || ev.shiftKey || !ALT[ev.code]) return;
    ev.preventDefault();
    window.__tlMenu(ALT[ev.code]);
  });
  // the browser asks before leaving with unsaved changes; nothing is written on its own
  window.addEventListener('beforeunload', function (ev) {
    if (dirty && !leaveAllowed) {
      ev.preventDefault();
      ev.returnValue = '';
    }
  });
  // ⌘S / Ctrl+S saves (instead of the browser's Save Page)
  document.addEventListener('keydown', function (ev) {
    if ((ev.metaKey || ev.ctrlKey) && !ev.altKey && !ev.shiftKey && String(ev.key).toLowerCase() === 's') {
      ev.preventDefault();
      saveNow();
    }
  });
}
function viewZoom(f) {   // zoom in (f > 1), out (f < 1) or back to fit (f = 0), on whatever view is showing
  if (WR) { if (f) wrZoomBy(f > 1 ? 1.1 : 1 / 1.1); else { S.wrZoom = 1; applyWrZoom(); persistPrefs(); } }
  else if (addonView() && addonView().zoom) addonView().zoom(f);
  else if (S.rel && ADDONS.connections) { if (f) relZoomBy(f); else relFit(); }
  else if (S.board && ADDONS['scene-board']) { if (f) boardZoomBy(f); else boardFit(); }
  else { if (f) zoomBy(f); else zoomFit(); }
}
function undoOrRedo(cmd) {   // in a text box: that box's own undo; elsewhere: the story's
  var ae = document.activeElement;
  if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable)) { document.execCommand(cmd); if (RTE_ACTIVE) RTE_ACTIVE.commit(); }
  else if (APP) { if (cmd === 'undo') undo(); else redo(); }
}
var MENU_CMDS = {   // what each menu command does (the Mac app's menu bar, the browser's keys and the page's own menus send these)
  blackout: function () { if (RTE_ACTIVE) RTE_ACTIVE.exec('bold'); else toggleBlackSelected(); },
  hide: function () { toggleHideSelected(); },
  edit: function () {
    if (S.board || S.rel || S.table || WR) toast('Edit works on the timeline chart: switch to it with View ▸ Timeline Chart.');
    else setEdit(!S.edit);
  },
  search: function () { openSearch(); }, rename: function () { renameStory(); },
  board: function () { if (WR) goView('scenes'); else setBoard(!S.board); },   // from the writing desk: leave it first, as the View menu does
  table: function () { if (WR) goView('table'); else setTable(!S.table); },
  writing: function () { if (WR) leaveWriting(); else if (needAddon('writing-desk')) enterWriting(); },
  bible: function () { openBible(); }, save: function () { saveNow(); }, review: function () { openReview(); }, suggestions: function () { if (needAddon('ai-agents')) openSuggestions(); },
  export: function () { exportCopy(); }, exportview: function () { exportViewable(); }, import: function () { $('#fileIn').click(); },
  undo: function () { undoOrRedo('undo'); }, redo: function () { undoOrRedo('redo'); },
  focus: function () { setFocus(!UI.focus); },
  zoomin: function () { viewZoom(1.15); }, zoomout: function () { viewZoom(1 / 1.15); }, zoomfit: function () { viewZoom(0); }
};
window.__tlMenu = function (cmd) {
  if (cmd.indexOf('theme:') === 0) return setTheme(cmd.slice(6));
  if (cmd.indexOf('compile:') === 0) return compileManuscript(cmd.slice(8));
  if (cmd.indexOf('autosave') === 0) return setAutosave(cmd === 'autosave' ? (AUTO.on ? 0 : 5) : autoMinutes(cmd.slice(9)));
  if (MENU_CMDS.hasOwnProperty(cmd)) MENU_CMDS[cmd]();
};
