/* ---------- Site Settings ▸ Feature flags: one On / Off switch for each add-on, as in Pixel Studios. Off works as if its folder were not there, except that its places say it was turned off here.
   The server follows a switch at once (/api/feature-flags); the page on screen changes when it is loaded again, which a small bar offers. ---------- */
var FLAGS = { rows: null, failed: '', loading: false };
function flagsCall(change) {   // change: { id, on }, or nothing to read them
  return fetch('/api/feature-flags', { method: change ? 'POST' : 'GET', credentials: 'same-origin', headers: { 'X-TL': '1', 'Content-Type': 'text/plain;charset=utf-8' }, body: change ? JSON.stringify(change) : undefined })
    .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'That could not be done.'); FLAGS.rows = j.addons; FLAGS.failed = ''; }); });
}
function flagsLoad(redraw) {
  if (FLAGS.loading) return;
  FLAGS.loading = true;
  flagsCall().catch(function () { FLAGS.rows = []; FLAGS.failed = 'The switches could not be read. Is Scriptorium still running?'; }).then(function () { FLAGS.loading = false; redraw(); });
}
function flagWhy(r) { return !r.present ? 'Not installed here' : r.locked ? 'Off for good: marked false in the settings file' : ''; }   // why a switch cannot be moved
function flagRow(r, redraw) {
  var why = flagWhy(r), now = !!SITE.addons[r.id], line = why || (r.on === now ? (r.on ? '' : 'Turned off by you') : r.on ? 'On when the page is loaded again' : 'Off when the page is loaded again');
  var b = h('button', { type: 'button', role: 'switch', 'class': 'ss-switch', 'aria-checked': String(!why && r.on), 'aria-label': r.name, 'data-flag': r.id }, [h('span', { 'class': 'ss-knob' })]);
  b.disabled = !!why;
  b.addEventListener('click', function () {
    b.disabled = true;
    flagsCall({ id: r.id, on: !r.on }).then(flagsBar, function (e) { FLAGS.failed = e.message || 'That could not be done.'; }).then(function () {
      redraw(); var again = document.querySelector('#dlgSettings [data-flag="' + r.id + '"]'); if (again) again.focus({ preventScroll: true });
    });
  });
  var name = h('span', { 'class': 'ss-flag' }, [h('span', { 'class': 'help-line' }, [h('b', { text: r.name }), helpButton(r.what, { label: 'About: ' + r.name })])]);
  if (line) name.appendChild(h('span', { 'class': 'ss-fixed', text: line }));
  return [name, b];
}
function flagsBar() {   // offered until every switch is as the page shows it
  var old = document.getElementById('flagsBar'), changed = FLAGS.rows.some(function (r) { return !flagWhy(r) && r.on !== !!SITE.addons[r.id]; });
  if (old) old.remove();
  if (!changed) return;
  var now = h('button', { type: 'button', 'class': 'btn primary', text: 'Reload now' }), later = h('button', { type: 'button', 'class': 'btn', text: 'Later' });
  now.addEventListener('click', function () { location.reload(); });
  var bar = h('div', { id: 'flagsBar', role: 'status' }, [h('span', { text: 'Feature flags changed.' }), now, later]);
  later.addEventListener('click', function () { bar.remove(); });
  ($('#dlgSettings[open]') || document.body).appendChild(bar);
}
SITE_SETTINGS.push({ id: 'flags', group: 'flags', when: function () { return !!SITE.server && !!SITE.addons; }, heading: 'Feature flags',
  tip: 'Turn whole parts of Scriptorium on or off, for every story. A part that is off disappears from the page; its place says it was turned off here.\n\nNothing is lost: what you wrote with it stays in your story, and is there again when you turn it back on.\n\nA change shows when the page is loaded again: the bar that appears offers it. A switch that cannot be moved belongs to a part that is not installed here, or one marked false in src/main/resources/configs/features/feature-flags.json.',
  before: function () { return FLAGS.failed ? h('p', { 'class': 'ss-none', role: 'alert', text: FLAGS.failed }) : FLAGS.rows ? null : h('p', { 'class': 'ss-none', text: 'Loading…' }); },
  rows: function (redraw) { if (!FLAGS.rows) { flagsLoad(redraw); return []; } return FLAGS.rows.map(function (r) { return flagRow(r, redraw); }); } });
