/* ---------- Settings ▸ Restore a previous version… (a browser on the local server): goes back to one of the story's backups, as a whole.
   The version in use now is kept in the backups first, so it can be come back to from the same list; pictures don't change. The server
   does the restore with the story's save turn held, then the page opens the story again. Nothing may save while it runs, and a
   restore never starts until unsaved changes are really saved (a save that fails, or needs merging first, stops it). ---------- */
var RESTORE = { busy: false, wait: null };   // busy: a restore is under way; wait: the save a restore waits on ("Save and go back")
function restoreWhen(iso) {   // the backup's date, from its name, in this computer's way of writing dates
  var t = new Date(iso);
  return isNaN(t.getTime()) ? iso : t.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}
function restoreLine(b) {
  var n = function (v, one, many) { return Number(v || 0).toLocaleString() + ' ' + (v === 1 ? one : many); };
  return restoreWhen(b.date) + '  ·  ' + n(b.chapters, 'chapter', 'chapters') + ', ' + n(b.characters, 'character', 'characters') + ', ' + n(b.words, 'word', 'words') + (b.beforeRestore ? '  ·  kept before a restore' : '');
}
// a save the restore waits on ended without going through (it failed, or another window's changes must be merged first)
function restoreSaveEnded(msg) {
  var w = RESTORE.wait;
  if (!w) return;
  RESTORE.wait = null;
  afterSaved = afterSaved.filter(function (f) { return f !== w.go; });
  w.fail(msg);
}
function openRestore() {
  if (!SERVER || RESTORE.busy) return;
  var d = tempDialog('dlgRestore', 'Restore a Previous Version'), sh = footShell(d, 'Restore a previous version of “' + (projectTitle() || 'this story') + '”'), body = sh.body;
  var state = h('p', { id: 'restoreState', 'class': 'muted', role: 'status', 'aria-live': 'polite', text: 'Looking for earlier versions…' }), list = h('div', { id: 'restoreList', role: 'radiogroup', 'aria-label': 'Earlier versions' });
  var cancel = h('button', { 'class': 'btn', type: 'button', id: 'restoreCancel', text: 'Cancel' }), go = h('button', { 'class': 'btn primary', type: 'button', id: 'restoreGo', text: 'Restore…', disabled: 'disabled' });
  var foot = h('div', { 'class': 'dlg-f', style: 'display:flex;gap:8px;justify-content:flex-end;padding:10px 16px;border-top:1px solid var(--grid)' }, [cancel, go]);
  var close = function () { if (!RESTORE.busy && !RESTORE.wait) dropDlg(d); }, backups = [], asking = false, said = ['muted', 'Looking for earlier versions…'];
  cancel.addEventListener('click', function () { if (RESTORE.busy || RESTORE.wait) return; if (asking) showList(); else close(); });
  d.addEventListener('cancel', function (ev) { ev.preventDefault(); close(); });
  var picked = function () { var r = list.querySelector('input:checked'); return r ? backups[+r.value] : null; };
  var showList = function () {
    asking = false; state.className = said[0]; state.textContent = said[1];
    body.replaceChildren(withHelp(h('span', { text: 'Pick a version to go back to.' }), 'The version you have now is kept first, so you can come back to it from here.'), state, list);
    go.textContent = dirty ? 'Save and go back' : 'Restore…'; go.disabled = !picked(); cancel.textContent = 'Cancel';
    go.onclick = function () { if (picked()) confirmStep(picked()); };
    var r = list.querySelector('input:checked'); if (r) r.focus();
  };
  var confirmStep = function (b) {
    var others = (PRES.people || []).map(function (p) { return p.name; }).filter(Boolean);
    body.replaceChildren(h('p', { id: 'restoreAsk' }, [h('b', { text: 'Go back to the version from ' + restoreWhen(b.date) + '?' })]),
      h('p', { text: 'The version you have now is kept in the backups first, so you can come back to it from this list. Pictures don’t change.' }),
      h('p', { id: 'restoreOthers', text: others.length ? 'Also open now: ' + others.join(', ') + '. Their windows can’t save over the restored story: they are asked to reload it.' : 'Nobody else has this story open right now.' }),
      dirty ? h('p', { text: 'Your unsaved changes are saved first. If that save doesn’t go through, nothing is restored.' }) : h('span'), state);
    asking = true; state.textContent = ''; cancel.textContent = 'Back';
    go.textContent = dirty ? 'Save and go back' : 'Restore'; go.disabled = false; go.focus();
    go.onclick = function () { if (dirty) saveFirst(b); else restoreNow(b); };
  };
  var failed = function (msg) {   // the page stays as it was, with the reason
    RESTORE.busy = false; go.disabled = false; cancel.disabled = false;
    if (/^Restoring/.test($('#saveState').textContent)) setStatus(dirty ? 'Unsaved changes' : '', dirty ? 'warn' : '');
    state.className = 'err'; state.textContent = msg;
  };
  var saveFirst = function (b) {
    go.disabled = true; cancel.disabled = true; state.className = 'muted'; state.textContent = 'Saving your changes first…';
    var w = { go: function () { RESTORE.wait = null; restoreNow(b); }, fail: function (msg) { failed('Your changes couldn’t be saved, so nothing was restored: ' + msg); } };
    RESTORE.wait = w; afterSaved.push(w.go); saveToApp();
  };
  var restoreNow = function (b) {
    RESTORE.busy = true; go.disabled = true; cancel.disabled = true; state.className = 'muted'; state.textContent = 'Restoring…';
    askStory('/backups/' + encodeURIComponent(b.name) + '/restore', { writer: writerName() }).then(function (r) {
      if (r && r.ok) { state.textContent = 'Restored. Opening it…'; leaveAllowed = true; location.reload(); return; }
      failed(r && r.busy ? (r.busy.by || 'Someone') + ' is saving this story right now, so nothing was restored. Try again in a moment.' : (r && r.error) || 'The story couldn’t be restored.');
    });
  };
  sh.box.appendChild(foot); document.body.appendChild(d); d.showModal(); cancel.focus(); showList();
  askStory('/backups').then(function (r) {
    if (!r || r.error) { said = ['err', 'The earlier versions couldn’t be read: ' + ((r && r.error) || 'the server didn’t answer') + '.']; showList(); return; }
    backups = r.backups || [];
    if (!backups.length) { said = ['muted', 'There are no earlier versions yet. Scriptorium keeps a copy of the story when the first save of each visit begins (the newest 60), and before a restore.']; showList(); return; }
    said = ['muted', backups.length === 1 ? '1 earlier version.' : backups.length + ' earlier versions, newest first.'];
    backups.forEach(function (b, i) {
      var r = h('input', { type: 'radio', name: 'restorePick', value: String(i), 'data-name': b.name }), row = h('label', { 'class': 'restore-row', style: 'display:flex;gap:8px;align-items:center;padding:4px 0' }, [r, h('span', { text: restoreLine(b) })]);
      if (i === 0) r.checked = true;
      r.addEventListener('change', function () { go.disabled = false; });
      r.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); go.click(); } });
      list.appendChild(row);
    });
    showList();
  });
}
