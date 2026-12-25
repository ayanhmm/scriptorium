/* ---------- Site Settings ▸ Storage: Back up everything (every story in one zip, made on this computer and then downloaded) and Read a backup back
   (the zip is sent, checked whole, and previewed: each story kept beside the one here, put in its place, or skipped). The server: /api/backup/… (wholebackup/).
   Only with a server: a read-only copy has none, so these rows are not there. The state lives in BACKUP, so a redraw of the pane keeps it. ---------- */
var BACKUP = { leaveOld: false, settings: false, busy: '', said: '', preview: null, choices: {}, readSettings: false, done: null };
var BACKUP_UNSAVED = 'Edits not saved yet on pages that are open are not in the backup. Save them first.';
function backupCall(path, body, type) {   // POST to /api/backup/…: answers the JSON, or throws its error
  return fetchKept('/api/backup/' + path, { method: 'POST', credentials: 'same-origin', headers: { 'X-TL': '1', 'Content-Type': type || 'text/plain;charset=utf-8' }, body: body })
    .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.ok) throw new Error(j.error || 'That could not be done. Is Scriptorium still running?'); return j; }); });
}
function backupSize(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
function backupDate(iso) { return /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(iso || '') ? iso.slice(0, 10) + ' ' + iso.slice(11, 16) : 'Date not known'; }
function backupTick(words, title, key, redraw) {   // a tick box with its words, kept in BACKUP[key]
  var box = h('input', { type: 'checkbox', title: title });
  box.checked = !!BACKUP[key];
  box.addEventListener('change', function () { BACKUP[key] = box.checked; });
  return h('label', { 'class': 'bk-tick', title: title }, [box, h('span', { text: words })]);
}
function backupButton(words, title, act) {
  var b = h('button', { type: 'button', 'class': 'bk-btn', title: title, text: words });
  b.disabled = !!BACKUP.busy;
  b.addEventListener('click', act);
  return b;
}
function backupMake(redraw) {
  BACKUP.busy = 'Backing up every story…'; BACKUP.said = ''; redraw('backupall');
  backupCall('make', JSON.stringify({ oldVersions: !BACKUP.leaveOld, settings: BACKUP.settings })).then(function (j) {
    var a = h('a', { href: '/api/backup/file?name=' + encodeURIComponent(j.name), download: j.name });
    document.body.appendChild(a); a.click(); a.remove();
    var left = (j.skipped || []).map(function (s) { return s.title || s.folder; });
    BACKUP.said = 'Backed up ' + j.stories + (j.stories === 1 ? ' story' : ' stories') + ' (' + backupSize(j.size) + '): ' + j.name + '.' + (left.length ? ' Not in it, as it was being saved: ' + left.join(', ') + '. Back up again in a moment.' : '');
  }, function (e) { BACKUP.said = e.message; }).then(function () { BACKUP.busy = ''; redraw('backupall'); });
}
function backupPanel(redraw) {
  return h('div', { 'class': 'bk-panel' }, [
    h('p', { 'class': 'bk-warn', text: BACKUP_UNSAVED }),
    h('div', { 'class': 'bk-ticks' }, [backupTick('Leave out old versions', 'A smaller backup: without each story\'s earlier versions and backups', 'leaveOld'), backupTick('Settings too', 'This computer\'s settings for Scriptorium (never the port)', 'settings')]),
    h('div', { 'class': 'bk-acts' }, [backupButton('Back up everything', 'Every story in one zip file, downloaded by this browser', function () { backupMake(redraw); })]),
    h('p', { 'class': 'bk-said', role: 'status', text: BACKUP.busy && !BACKUP.preview ? BACKUP.busy : BACKUP.said })
  ]);
}
function backupChoose(redraw) {   // the file picker, then the zip is sent and its preview shown
  var f = h('input', { type: 'file', accept: '.zip,application/zip', 'class': 'bk-file', 'aria-label': 'Choose a backup' });
  f.addEventListener('change', function () {
    var file = f.files && f.files[0];
    if (!file) return;
    BACKUP.busy = 'Checking ' + file.name + '…'; BACKUP.preview = null; BACKUP.done = null; BACKUP.readSaid = ''; redraw('readbackup');
    backupCall('inspect', file, 'application/zip').then(function (j) {
      BACKUP.preview = j; BACKUP.choices = {}; BACKUP.readSettings = false;
      j.stories.forEach(function (s) { BACKUP.choices[s.folder] = s.damaged ? 'skip' : 'keep'; });
    }, function (e) { BACKUP.readSaid = e.message; }).then(function () { BACKUP.busy = ''; redraw('readbackup'); });
  });
  document.body.appendChild(f); f.click(); setTimeout(function () { f.remove(); }, 0);
}
function backupStoryRow(s) {   // one story of the preview: its title, its date, whether it is here already, and what to do with it
  var what = s.damaged ? 'Damaged: ' + s.damaged : s.exists ? 'Already here' : 'Not here yet';
  var pick = h('select', { 'aria-label': 'What to do with ' + s.title, title: 'What to do with this story' }, (s.exists ? [['keep', 'Keep both'], ['replace', 'Replace'], ['skip', 'Skip']] : [['keep', 'Add'], ['skip', 'Skip']]).map(function (o) { return h('option', { value: o[0], text: o[1] }); }));
  pick.value = BACKUP.choices[s.folder] || 'keep'; pick.disabled = !!s.damaged;
  pick.addEventListener('change', function () { BACKUP.choices[s.folder] = pick.value; });
  return h('div', { 'class': 'bk-story', 'data-folder': s.folder }, [h('span', { 'class': 'bk-name' }, [h('b', { text: s.title }), h('span', { 'class': 'ss-said', text: backupDate(s.saved) + ' · ' + what })]), pick]);
}
function backupRead(redraw) {
  var p = BACKUP.preview;
  BACKUP.busy = 'Reading the backup back…'; redraw('readbackup');
  backupCall('read', JSON.stringify({ token: p.token, choices: BACKUP.choices, settings: BACKUP.readSettings })).then(function (j) {
    var words = { added: 'Added', replaced: 'Replaced', skipped: 'Skipped', damaged: 'Not read: damaged', busy: 'Not replaced: being saved', failed: 'Not read' };
    BACKUP.done = j.stories.map(function (s) { return [s.folder + (s.as && s.as !== s.folder ? ' (as ' + s.as + ')' : ''), (words[s.done] || s.done) + (s.why ? '. ' + s.why : '')]; });
    BACKUP.preview = null;
  }, function (e) { BACKUP.readSaid = e.message; BACKUP.preview = null; }).then(function () { BACKUP.busy = ''; redraw('readbackup'); });
}
function readPanel(redraw) {
  var p = BACKUP.preview, kids = [];
  if (!p) kids.push(h('div', { 'class': 'bk-acts' }, [backupButton('Read a backup back…', 'Choose a backup zip: you see its stories before anything is read back', function () { backupChoose(redraw); })]));
  else {
    kids.push(h('p', { 'class': 'ss-said', text: 'Made ' + backupDate(p.made) + ' · ' + p.stories.length + (p.stories.length === 1 ? ' story' : ' stories') + (p.oldVersions ? ', with old versions' : ', without old versions') }));
    kids.push(h('div', { 'class': 'bk-list' }, p.stories.map(backupStoryRow)));
    if (p.settings) kids.push(h('div', { 'class': 'bk-ticks' }, [backupTick('Its settings too', 'Put back the settings saved in this backup (never the port). They are used from the next start.', 'readSettings')]));
    kids.push(h('div', { 'class': 'bk-acts' }, [backupButton('Read back', 'Read the chosen stories back, each whole or not at all', function () { backupRead(redraw); }), backupButton('Cancel', 'Read nothing back', function () { BACKUP.preview = null; redraw('readbackup'); })]));
  }
  if (BACKUP.done) kids.push(h('div', { 'class': 'bk-list bk-done' }, BACKUP.done.map(function (d) { return h('div', { 'class': 'ss-line' }, [h('span', { text: d[0] }), h('span', { 'class': 'ss-said', text: d[1] })]); })));
  kids.push(h('p', { 'class': 'bk-said', role: 'status', text: BACKUP.busy && (p || BACKUP.busy.indexOf('Check') === 0) ? BACKUP.busy : BACKUP.readSaid || '' }));
  return h('div', { 'class': 'bk-panel' }, kids);
}
SITE_SETTINGS.push({ id: 'backupall', group: 'storage', heading: 'Back up everything', when: function () { return !!SITE.server; },
  tip: 'Every story in one zip file, which this browser downloads. Keep it somewhere else too: another disk, or a cloud folder.\n\nEach story is read while no save is changing it. Left out: locks, temporary files, logs and the secret in your link; with "Leave out old versions", each story\'s earlier versions and backups too.\n\nWhat is in a backup is what was saved: edits not saved yet on open pages are not in it.',
  before: function () { return backupPanel(function () { drawSettings(); }); }, rows: function () { return []; } });
SITE_SETTINGS.push({ id: 'readbackup', group: 'storage', heading: 'Read a backup back', when: function () { return !!SITE.server; },
  tip: 'Choose a zip made by Back up everything. First you see its stories, their dates, and which are already here; nothing is read back yet.\n\nFor a story already here: Keep both (the one from the backup is added under a name of its own), Replace (the one here is kept in its backups first, and goes to the Trash), or Skip.\n\nEach story goes in whole or not at all. A damaged story is named and the others are still read back. A zip that could harm this computer is refused whole.',
  before: function () { return readPanel(function () { drawSettings(); }); }, rows: function () { return []; } });
